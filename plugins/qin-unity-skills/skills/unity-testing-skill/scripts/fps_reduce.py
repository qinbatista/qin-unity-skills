"""Screen a Unity frame trace for GC overlap and memory growth after matched cleanup."""
import argparse
import csv
import json
import math
import statistics
from pathlib import Path


MEMORY = ("managed_used_bytes", "managed_reserved_bytes", "unity_allocated_bytes", "live_objects")
EVENTS = ("gc_alloc_bytes", "gc_collections", "gc_pause_ms")


def number(value, key):
    if value is None or not value.strip():
        return None
    if key.endswith("_ms"):
        result = float(value)
        if math.isfinite(result) and result >= 0:
            return result
    elif value.strip().isdecimal():
        return int(value)
    raise ValueError(f"Invalid {key}: {value!r}")


def read_trace(stream):
    reader = csv.DictReader(stream, strict=True)
    fields = reader.fieldnames or []
    if len(fields) != len(set(fields)) or not {"frame", "frame_ms"}.issubset(fields):
        raise ValueError("CSV requires unique headers including frame and frame_ms")
    previous = -1
    for row in reader:
        if None in row or None in row.values():
            raise ValueError(f"Uneven columns on line {reader.line_num}")
        data = {k: number(row.get(k), k) for k in ("frame", "frame_ms", "checkpoint", *EVENTS, *MEMORY)}
        if data["frame"] is None or data["frame"] <= previous or not data["frame_ms"]:
            raise ValueError(f"Expected increasing frame IDs and positive durations on line {reader.line_num}")
        if data["checkpoint"] not in (None, 0, 1):
            raise ValueError("Use checkpoint=1 only at the same warmed cleanup point per cycle")
        previous = data["frame"]
        yield data


def overlap(rows, key):
    observed = [row[key] for row in rows if row[key] is not None]
    return {
        "observed_frames": len(observed),
        "positive_frames": sum(value > 0 for value in observed) if observed else None,
        "median": statistics.median(observed) if observed else None,
        "max": max(observed, default=None),
        "top_frame_ids": [r["frame"] for r in sorted(
            (r for r in rows if r[key]), key=lambda r: -r[key])[:5]],
    }


def retention(checkpoints, key):
    values = [r[key] for r in checkpoints]
    if len(values) < 3 or None in values:
        return {"values": values, "trend": "insufficient"}
    rising = all(b > a for a, b in zip(values, values[1:]))
    return {"values": values, "delta": values[-1] - values[0],
            "trend": "strictly_rising" if rising else "mixed_or_flat"}


def analyze(stream, fps):
    if not math.isfinite(fps) or fps <= 0 or not math.isfinite(1000 / fps):
        raise ValueError("Expected a positive, finite effective FPS budget")
    rows = list(read_trace(stream))
    if not rows:
        raise ValueError("Empty trace")
    times = sorted(r["frame_ms"] for r in rows)
    n = len(rows)
    budget = 1000 / fps
    slow = [r for r in rows if r["frame_ms"] > budget]
    other = [r for r in rows if r["frame_ms"] <= budget]
    checkpoints = [r for r in rows if r["checkpoint"]]
    memory = {k: retention(checkpoints, k) for k in MEMORY}
    checks = []
    if any((r["gc_pause_ms"] or 0) > 0 or (r["gc_collections"] or 0) > 0 for r in slow):
        checks.append("Inspect GC markers on the same Timeline frames. Confirm pause duration and main-thread impact.")
    if any((r["gc_alloc_bytes"] or 0) > 0 for r in slow):
        checks.append("Compare GC.Alloc stacks and prior bursts with on-budget frames. Allocation alone cannot establish a pause.")
    if any(memory[k]["trend"] == "strictly_rising" for k in MEMORY if k != "managed_reserved_bytes"):
        checks.append("Compare matched post-collection snapshots and surviving references. Growth alone cannot prove a leak.")
    if slow and not any(r["gc_pause_ms"] is not None for r in slow):
        checks.append("GC pause time is unknown. Retrieve measured Timeline markers before attributing frame loss.")
    if not slow:
        checks.append("No over-budget interval in this sample. Repeat the reported action on the affected target.")
    elif any(not (r["gc_pause_ms"] or 0) for r in slow):
        checks.append("Check unexplained intervals for incremental GC, scripts, GPU waits, loading and presentation stalls.")
    if len(checkpoints) >= 3 and all(memory[k]["trend"] == "insufficient" for k in MEMORY if k != "managed_reserved_bytes"):
        checks.append("Cleanup samples lack comparable usage or live object counts. Check recorder support.")
    if len(checkpoints) < 3:
        checks.append("Repeat at least three warmed cycles with the same cleanup checkpoint to screen for retention.")
    return {
        "frames": n, "budget_ms": budget,
        "median_ms": statistics.median(times),
        "p95_ms": times[math.ceil(n * .95) - 1], "p99_ms": times[math.ceil(n * .99) - 1],
        "over_budget": len(slow), "over_120_percent": sum(t > 1200 / fps for t in times),
        "worst": [{k: r[k] for k in ("frame", "frame_ms", *EVENTS)}
                  for r in sorted(rows, key=lambda r: -r["frame_ms"])[:5]],
        "gc": {name: {key: overlap(group, key) for key in EVENTS}
               for name, group in (("over_budget", slow), ("within_budget", other))},
        "checkpoint_frames": [r["frame"] for r in checkpoints], "memory": memory,
        "follow_up": checks,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("trace", type=Path, help="CSV with frame and frame_ms plus optional GC and cleanup counters")
    parser.add_argument("--fps", required=True, type=float, help="Verified effective frame budget in FPS")
    args = parser.parse_args()
    try:
        with args.trace.open(encoding="utf-8-sig", newline="") as stream:
            report = analyze(stream, args.fps)
        print(json.dumps(report, indent=2, allow_nan=False))
    except (OSError, ValueError, csv.Error, OverflowError) as exc:
        parser.error(str(exc))


if __name__ == "__main__":
    main()
