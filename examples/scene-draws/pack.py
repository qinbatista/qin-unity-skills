"""Check the recorded scenes, then write the gallery pictures, the marks and the record."""
import argparse
import hashlib
import json
from pathlib import Path

from PIL import Image, ImageChops

HERE = Path(__file__).resolve().parent
GALLERY = HERE.parents[1] / "unity-performance-skill/assets/CaseLibrary/demos/batch/scene"
# Draws before and after, and whether the player sees the same frame. Rounding may move a channel by one step of 255.
CASES = {"frustum": (12, 3, True), "occlusion": (10, 2, True), "minimap": (12, 6, True),
         "distance": (16, 5, False), "lod": (6, 1, False),
         "draws": (8, 1, True), "instances": (12, 1, True), "combine": (8, 1, True),
         "tint": (8, 1, True), "sorting": (12, 2, True), "tiles": (4, 1, True),
         "passes": (8, 4, True), "casters": (13, 1, False), "blit": (4, 0, True)}
PICTURES = [f"{case}-{side}" for case in ("frustum", "occlusion", "distance", "lod", "combine") for side in ("before", "after")]
PICTURES += ["minimap-extra", "sorting-first", "passes-core", "passes-ring", "casters-after-screen"]
SMALL = [f"{case}-{i}" for case in ("tiles", "blit") for i in range(1, 5)]
# The marked pictures of each side. Together they show every draw.
VIEWS = {"minimap": (("minimap-screen", "minimap-extra"), ("minimap-screen",)),
         "sorting": (("sorting-before",), ("sorting-first", "sorting-second")),
         "tiles": ([f"tiles-{i}" for i in range(1, 5)], ("tiles-after",)),
         "passes": (("passes-core", "passes-ring"), ("passes-after",)),
         "blit": ([f"blit-{i}" for i in range(1, 5)], ())}


def pack(frames):
    parts = [json.loads((frames / name).read_text(encoding="utf-8")) for name in ("scene.json", "batch.json")]
    data = parts[0]
    draws = {}
    for row in parts[0]["readings"] + parts[1]["readings"]:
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
        delta = ImageChops.lighter(ImageChops.lighter(*delta[:2]), delta[2])
        changed, step = screens[0].width * screens[0].height - delta.histogram()[0], delta.getextrema()[1]
        if (step > 1) == same:
            raise ValueError(f"{case} changed {changed} pixels by up to {step}")
        cases[case] = {"before": before, "after": after, "changedPixels": changed, "largestStep": step,
                       "frame": {side: draws[f"{case}-{side}"] for side in ("before", "after")},
                       "withoutModels": {side: draws[f"{case}-{side}-empty"] for side in ("before", "after")}}
    marks = {}
    for mark in parts[0]["marks"] + parts[1]["marks"]:
        place = [round(100 * mark[key], 1) for key in (("x", "y", "w", "h") if mark["w"] else ("x", "y"))]
        marks.setdefault(mark["view"], []).append(place if mark["w"] else [*place, int(mark["drawn"])])
    for case, counts in CASES.items():
        views = VIEWS.get(case, ((f"{case}-before",), (f"{case}-after",)))
        for side, names, count in zip(("before", "after"), views, counts):
            if sum(len(mark) == 4 or mark[2] for name in names for mark in marks[name]) != count:
                raise ValueError(f"The {case} {side} picture does not match its count")
    GALLERY.mkdir(exist_ok=True)
    digests = {}
    for name in [f"{case}-before-screen" for case in CASES] + PICTURES + SMALL:
        target = GALLERY / (name.replace("-before-screen", "-screen").replace("-after-screen", "-after") + ".webp")
        size = (416, 264) if name in SMALL else (832, 528)
        Image.open(frames / f"{name}.png").convert("RGB").resize(size, Image.LANCZOS).save(target, quality=84, method=6)
        digests[target.name] = hashlib.sha256(target.read_bytes()).hexdigest()
    (GALLERY / "marks.js").write_text("// Written by examples/scene-draws/pack.py. Percent across, percent down, drawn. Four numbers are a frame around one draw.\n"
                                      "window.sceneMarks = " + json.dumps(marks, separators=(",", ":")) + ";\n", encoding="utf-8")
    record = {key: data[key] for key in ("unity", "device", "api", "pipeline", "width", "height", "warmup", "samples")}
    (HERE / "record.json").write_text(json.dumps({**record, "cases": cases, "pictures": digests}, indent=2) + "\n", encoding="utf-8")
    print({case: (row["before"], row["after"], row["changedPixels"]) for case, row in cases.items()})


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("frames", type=Path, help="The frames folder of the recording run")
    pack(parser.parse_args().frames.resolve(strict=True))
