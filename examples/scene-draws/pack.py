"""Check the five recorded scenes, then write the gallery pictures, the marks and the record."""
import argparse
import hashlib
import json
from pathlib import Path

from PIL import Image, ImageChops

HERE = Path(__file__).resolve().parent
GALLERY = HERE.parents[1] / "unity-performance-skill/assets/CaseLibrary/demos/batch/scene"
# Models drawn before and after, and whether the player sees the same frame.
CASES = {"frustum": (12, 3, True), "occlusion": (10, 2, True), "minimap": (12, 6, True),
         "distance": (16, 5, False), "lod": (6, 1, False)}
PICTURES = [f"{case}-{side}" for case in ("frustum", "occlusion", "distance", "lod") for side in ("before", "after")]


def pack(frames):
    data = json.loads((frames / "record.json").read_text(encoding="utf-8"))
    draws = {}
    for row in data["readings"]:
        if len(row["draws"]) != data["samples"] or len(set(row["draws"])) != 1:
            raise ValueError(f"Unstable reading {row['name']}")
        draws[row["name"]] = row["draws"][0]
    cases = {}
    for case, (before, after, same) in CASES.items():
        counts = [draws[f"{case}-{side}"] - draws[f"{case}-{side}-empty"] for side in ("before", "after")]
        if counts != [before, after]:
            raise ValueError(f"{case} drew {counts}")
        screens = [Image.open(frames / f"{case}-{side}-screen.png").convert("RGB") for side in ("before", "after")]
        delta = ImageChops.difference(*screens).split()
        changed = screens[0].width * screens[0].height - ImageChops.lighter(ImageChops.lighter(*delta[:2]), delta[2]).histogram()[0]
        if bool(changed) == same:
            raise ValueError(f"{case} changed {changed} pixels")
        cases[case] = {"before": before, "after": after, "changedPixels": changed,
                       "frame": {side: draws[f"{case}-{side}"] for side in ("before", "after")},
                       "withoutModels": {side: draws[f"{case}-{side}-empty"] for side in ("before", "after")}}
    marks = {}
    for mark in data["marks"]:
        marks.setdefault(mark["view"], []).append([round(100 * mark["x"], 1), round(100 * mark["y"], 1), int(mark["drawn"])])
    for case, (before, after, _) in CASES.items():
        for side, count in (("before", before), ("after", after)):
            if case != "minimap" and sum(drawn for *_, drawn in marks[f"{case}-{side}"]) != count:
                raise ValueError(f"The {case} {side} picture does not match its count")
    GALLERY.mkdir(exist_ok=True)
    digests = {}
    for name in [f"{case}-before-screen" for case in CASES] + PICTURES + ["minimap-extra"]:
        target = GALLERY / (name.replace("-before-screen", "-screen") + ".webp")
        Image.open(frames / f"{name}.png").convert("RGB").resize((832, 528), Image.LANCZOS).save(target, quality=84, method=6)
        digests[target.name] = hashlib.sha256(target.read_bytes()).hexdigest()
    (GALLERY / "marks.js").write_text("// Written by examples/scene-draws/pack.py. Percent across, percent down, drawn.\n"
                                      "window.sceneMarks = " + json.dumps(marks, separators=(",", ":")) + ";\n", encoding="utf-8")
    record = {key: data[key] for key in ("unity", "device", "api", "pipeline", "width", "height", "warmup", "samples")}
    (HERE / "record.json").write_text(json.dumps({**record, "cases": cases, "pictures": digests}, indent=2) + "\n", encoding="utf-8")
    print({case: (row["before"], row["after"], row["changedPixels"]) for case, row in cases.items()})


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("frames", type=Path, help="The frames folder of the recording run")
    pack(parser.parse_args().frames.resolve(strict=True))
