"""Bake and play the offline 2D/3D draw-call course in an empty child of a registered Unity run."""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
import statistics
import subprocess
import sys
import xml.etree.ElementTree as ET
import os

from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parents[1]
CODE = ROOT.parent / "unity-code-skill/scripts"
sys.path.insert(0, str(CODE))
from hidden_process import hidden_process_options
from unity_task_workspace import read_receipt

# Keep a paired baseline at each viewpoint. Never subtract counts across camera poses.
PAIRS = {
    "frustum": [("yaw100-loose", "yaw100-native"), ("yaw0-loose", "yaw0-native"),
                ("yaw51-loose", "yaw51-native"), ("yaw51-native", "yaw51-missing"),
                ("side2d8-loose", "side2d8-native"), ("side2d5-loose", "side2d5-native"),
                ("side2d0-loose", "side2d0-native")],
    "occlusion": [("wall-off", "wall-on"), ("open-off", "open-on")],
    "cameras": [("map-on", "map-off"), ("wall-off", "wall-distance"), ("near-default", "near-kept"),
                ("near-default", "near-short"), ("near-default", "near-mask")],
    "lod": [("lod-detail", "lod-proxy"), ("side-detail", "side-proxy")],
    "instances": [(f"posts{n}-single", f"posts{n}-group") for n in (24, 6, 1)],
    "combine": [("fences-separate", "fences-lane"), ("fences-separate", "fences-sections"),
                ("fences-lane", "fences-all")],
    "sorting": [("apart-alternating", "apart-grouped"), ("cross-alternating", "cross-grouped"),
                ("cross-alternating", "cross-preserved")],
    "masks": [(name + "-stencil", name + "-rect") for name in ("strip", "scroll", "corners")],
    "casters": [(name + "-cast", name + "-skip") for name in ("void", "runway", "outside")],
    "blit": [(name + "-on", name + "-skip") for name in ("flash0", "flash75")],
    "tiles": [("tilepair-chunk", "tilepage-chunk"), ("tilepair-individual", "tilepair-chunk"),
              ("tilepage-individual", "tilepage-chunk"), ("tilepair-50px", "tilepage-50px")],
}


def compare(views):
    """Return medians and source digests. The run retains all raw samples and images."""
    report = {}
    for key, pairs in PAIRS.items():
        results = report[key] = []
        for left, right in pairs:
            row = {}
            pixels = []
            for name in (left, right):
                data = json.loads((views / (name + ".json")).read_text(encoding="utf-8"))
                if name != data["name"]:
                    raise ValueError(name)
                pose = {k: data[k] for k in ("view", "projection", "device", "pipeline", "unity")}
                if name == left:
                    reference = pose
                elif pose != reference:
                    raise ValueError(f"Unmatched camera or engine for {right}")
                with Image.open(views / (name + ".png")) as image:
                    if image.size != (800, 450) or max(hi - lo for lo, hi in image.getextrema()) < 16:
                        raise ValueError(f"Unexpected frame for {name}")
                    pixels.append(image.convert("RGB"))
                if any(len(data[k]) != 24 for k in ("draws", "passes", "triangles")):
                    raise ValueError(f"Missing samples for {name}")
                row[name] = dict(draws=statistics.median(data["draws"]),
                                 setPass=statistics.median(data["passes"]),
                                 triangles=statistics.median(data["triangles"]),
                                 rgb=hashlib.sha256(pixels[-1].tobytes()).hexdigest())
            diff = ImageChops.difference(*pixels)
            red, green, blue = diff.split()
            max_diff = ImageChops.lighter(ImageChops.lighter(red, green), blue)
            count = pixels[0].width * pixels[0].height - max_diff.histogram()[0]
            result = dict(before=left, after=right, samples=row, changed=count,
                          peak=max(hi for lo, hi in diff.getextrema()))
            # A few changed pixels can disappear when the paired views are scaled down.
            if 0 < count <= 64:
                result["points"] = [[i % max_diff.width, i // max_diff.width]
                                    for i, delta in enumerate(max_diff.tobytes()) if delta]
            results.append(result)
    return dict(unity=reference["unity"], device=reference["device"], pipeline=reference["pipeline"],
                width=800, height=450, warmup=12, frames=24, cases=report)


def replay(run):
    run = run.resolve(strict=True)
    project = run.parent.parent
    tag = read_receipt(project, run)["asset_tag"]
    output = run / "draw-reduction"
    output.mkdir()
    game = output / "Course"
    fixture = ROOT / "assets/DrawCallLab"
    dst = game / "Assets" / tag
    shutil.copytree(fixture, dst, ignore=shutil.ignore_patterns("template.json"))
    (game / "Packages").mkdir()
    shutil.copyfile(fixture / "template.json", game / "Packages/manifest.json")
    (game / "ProjectSettings").mkdir()
    version = "6000.7.0f1"
    (game / "ProjectSettings/ProjectVersion.txt").write_text(f"m_EditorVersion: {version}\n", encoding="utf-8")
    views = output / "views"
    xml = output / "play.xml"
    environment = dict(os.environ, VIEWS=str(views))
    for mode, args in (("run", ["--log-file", str(output / "bake.log"), "--no-tail", "--", "-executeMethod", "GateSetup.Bake"]),
                       ("test", ["--mode", "PlayMode", "--filter", "GateViews.Course", "--output", str(xml),
                                 "--", "-logFile", str(output / "play.log")])):
        command = [sys.executable, "-B", str(CODE / "unity_task_workspace.py"), "exec", "--project", str(project),
                   "--run", str(run), "--", sys.executable, "-B", str(CODE / "unity_cli_daily.py"),
                   mode, str(game), "--editor-version", version, "--timeout", "375", "--non-interactive",
                   "--no-pager", "--format", "json", *args]
        with (output / f"{mode}.out").open("w", encoding="utf-8") as stream:
            subprocess.run(command, env=environment, cwd=run, check=True, timeout=440, stdout=stream,
                           stderr=subprocess.STDOUT, **hidden_process_options())
    cases = ET.parse(xml).findall(".//test-case")
    if len(cases) != 1 or cases[0].get("result") != "Passed":
        raise ValueError(f"Check PlayMode results in {xml}")
    report = compare(views)
    (output / "results.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(output / "results.json")
    for cases in report["cases"].values():
        for row in cases:
            before, after = row["samples"].values()
            print(row["after"], before["draws"], "->", after["draws"], "changed pixels", row["changed"])
            negative = row["after"] in ("yaw51-missing", "near-short", "near-mask", "cross-grouped",
                                         "corners-rect", "runway-skip", "outside-skip", "flash75-skip")
            if row["after"] not in ("side-proxy", "tilepage-50px") and bool(row["changed"]) != negative:
                raise ValueError(f"Check pixel differences in {row['after']}")
            if min(before["draws"], after["draws"]) <= 0:
                raise ValueError("Missing render counters")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--run", required=True, type=Path, help="Fresh, registered Unity task run")
    replay(parser.parse_args().run)
