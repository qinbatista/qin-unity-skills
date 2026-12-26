"""Check one anonymized, successful player entry. See local-cases.md#plan-game-startup."""
import argparse
import json
import math
from pathlib import Path


def check(trace):
    """Check a successful attempt using elapsed milliseconds from one monotonic clock."""
    if not isinstance(trace, dict):
        raise ValueError("Expected a JSON object")
    marks = trace.get("marks")
    if not isinstance(marks, dict):
        raise ValueError("Missing marks")

    def at(name):
        t = marks.get(name)
        if type(t) not in (int, float) or t < 0 or not math.isfinite(t):
            raise ValueError(f"Missing or invalid time for {name}")
        return t

    def ordered(*names):
        for before, after in zip(names, names[1:]):
            if at(before) > at(after):
                raise ValueError(f"{before} must precede {after}")

    ordered("paint", "campInput", "select", "confirm", "activate", "boundUI", "riverInput")
    ordered("device", "campInput")
    ordered("select", "preload", "dependencies", "activate")
    ordered("confirm", "admit", "activate")
    if trace.get("admissions") != 1 or type(trace["admissions"]) is not int:
        raise ValueError("Expected exactly one accepted departure")
    result = {"camp_ms": at("campInput"), "select_to_river_ms": at("riverInput") - at("select"),
              "confirm_to_play_ms": at("riverInput") - at("confirm")}
    mode = trace.get("account")
    if mode in ("online", "background"):
        ordered("auth", "binding")
        ordered("device", "binding")
        for domain in ("coins", "progress"):
            ordered("binding", domain + "Start", domain + "End")
        shared = min(at("coinsEnd"), at("progressEnd")) - max(at("coinsStart"), at("progressStart"))
        if shared <= 0:
            raise ValueError("Independent restoration did not overlap. Check scheduling and clock resolution.")
        result["restore_overlap_ms"] = shared
        if mode == "online":
            ordered("coinsEnd", "admit")
            ordered("progressEnd", "admit")
    elif mode != "local":
        raise ValueError("Select an approved local route or an authenticated online route")
    content = trace.get("content")
    size = trace.get("downloadBytes")
    if type(size) is not int or size < 0:
        raise ValueError("Record newly transferred river payload bytes")
    if content in ("builtIn", "cache"):
        if size:
            raise ValueError("Unexpected river transfer for a local or cached group")
        if content == "cache":
            ordered("catalog", "cacheHit", "dependencies")
    elif content == "remote":
        ordered("catalog", "download", "verified", "dependencies")
        ordered("preload", "download")
        if not size:
            raise ValueError("Missing remote payload bytes")
    else:
        raise ValueError("Unknown content source")
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("trace", type=Path)
    args = parser.parse_args()
    try:
        print(json.dumps(check(json.loads(args.trace.read_text(encoding="utf-8")))))
    except (OSError, ValueError, OverflowError) as error:
        parser.error(str(error))
