"""Find frames to inspect around a single animation handoff."""

import argparse
import csv
import json
import math
from pathlib import Path

DISPLAY = ("x", "y")
SAMPLE = ("anim_x", "anim_y")
SOURCE = ("source_time", "source_weight")


def read_trace(path):
    with path.open(encoding="utf-8-sig", newline="") as stream:
        table = csv.DictReader(stream)
        names = table.fieldnames or []
        fields = set(names)
        if len(fields) != len(names) or not {"frame", *DISPLAY} <= fields:
            raise ValueError(f"{path}: use unique headers including frame,x,y")
        if "anim_z" in fields and "z" not in fields:
            raise ValueError(f"{path}: anim_z requires z")
        sample = SAMPLE + (("anim_z",) if "z" in fields else ())
        for group in (sample, SOURCE):
            if fields.intersection(group) and not fields.issuperset(group):
                raise ValueError(f"{path}: supply {','.join(group)} together")
        numbers = fields.intersection((*DISPLAY, *sample, *SOURCE, "z", "phase"))
        rows = []
        for row in table:
            try:
                if None in row or None in row.values():
                    raise ValueError("row width differs from header")
                frame = int(row["frame"])
                if rows and frame != rows[-1]["frame"] + 1:
                    raise ValueError("expected consecutive frames")
                parsed = {key: float(row[key]) for key in numbers}
                if not all(map(math.isfinite, parsed.values())):
                    raise ValueError("non-finite sample")
                if not 0 <= parsed.get("source_weight", 0) <= 1:
                    raise ValueError("source_weight must be between 0 and 1")
            except ValueError as exc:
                raise ValueError(f"{path}:{table.line_num}: {exc}") from exc
            rows.append(dict(parsed, frame=frame, event=row.get("event")))
    if len(rows) < 3:
        raise ValueError(f"{path}: supply at least three frames")
    return rows


def difference(a, b):
    return tuple(x - y for x, y in zip(a, b))


def peak(rows, values, offset):
    i, magnitude = max(enumerate(values, offset), key=lambda item: item[1])
    if not math.isfinite(magnitude):
        raise ValueError("motion exceeded numeric range")
    return {"frame": rows[i]["frame"], "magnitude": magnitude}


def motion(rows, points):
    steps = [difference(b, a) for a, b in zip(points, points[1:])]
    return {
        "step": peak(rows, (math.hypot(*s) for s in steps), 1),
        "step_change": peak(rows, (math.dist(a, b) for a, b in zip(steps, steps[1:])), 2),
    }


def summarize(rows):
    axes = DISPLAY + (("z",) if "z" in rows[0] else ())
    displayed = [tuple(row[k] for k in axes) for row in rows]
    result = {"frames": len(rows), "displayed": motion(rows, displayed)}
    if "anim_x" in rows[0]:
        samples = [tuple(row["anim_" + k] for k in axes) for row in rows]
        result["animator"] = motion(rows, samples)
        result["correction"] = motion(rows, [difference(p, a) for p, a in zip(displayed, samples)])
    if "source_time" in rows[0]:
        result["held_source_frames"] = [
            b["frame"] for a, b in zip(rows, rows[1:])
            if min(a["source_weight"], b["source_weight"]) > 0
            and a["source_time"] == b["source_time"]
        ]
    if "phase" in rows[0]:
        advances = (abs(math.remainder(b["phase"] - a["phase"], 1))
                    for a, b in zip(rows, rows[1:]))
        result["phase_step"] = peak(rows, advances, 1)
    return result


def compare(after, before=None):
    rows = read_trace(after)
    report = {"after": summarize(rows)}
    if before:
        original = read_trace(before)
        if rows[0].keys() != original[0].keys():
            raise ValueError("match the measurement channels in both traces")
        if [(r["frame"], r["event"]) for r in rows] != [(r["frame"], r["event"]) for r in original]:
            raise ValueError("match frame IDs and event labels before comparing")
        report["before"] = summarize(original)
    return report


def main():
    parser = argparse.ArgumentParser(
        description=__doc__,
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""Record one landmark per CSV at a fixed rate with consecutive frame IDs.
Use frame,x,y[,z] for the displayed position in a consistent reference frame.
Optional columns:
  anim_x,anim_y[,anim_z]   same point after Animator and before corrections
  source_time,source_weight   outgoing unwrapped time and weight in [0,1]
  phase   secondary loop in cycles, advancing less than half a cycle per frame
  event   matching input label, empty on other frames

Example: check_transition.py after.csv --before before.csv
Each peak marks the last frame of the measured interval. Step change measures
the vector difference of consecutive steps. Inspect peaks and held frames in
the replay, including intentional reversals and holds. No pass threshold is assumed.""")
    parser.add_argument("after", type=Path)
    parser.add_argument("--before", type=Path)
    args = parser.parse_args()
    try:
        print(json.dumps(compare(args.after, args.before), allow_nan=False, indent=2))
    except (ValueError, OSError, csv.Error) as exc:
        parser.error(str(exc))


if __name__ == "__main__":
    main()
