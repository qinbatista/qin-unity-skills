"""Combine the fixed-camera UnityCar captures for frame-locked, offline comparisons.

Use the UnityLightingSystem revision in projects.json. In the isolated receiver
created by LightingBench/prepare.py, replace Bench/Runtime/CarRun.cs with
MovingReceivers.cs and add LessonScene.cs to Bench/Editor. Use a fresh import,
then LessonScene.Prepare and BuildCar.Build. The five scene file names preserve
the upstream build order. MovingReceivers.SceneIndex defines their new roles.

Run the Metal Player for each distinct motion.js ID with -background -case ID
-recordTo <media>/ID -logFile <media>/ID/player.log. Use -batchmode except for
surface, surfaceGlow and realtimeCube. Those require the native render loop.
Launch those hidden with macOS open -g -j -n -W <player> --args followed by
the Player flags. Encode with ffmpeg, ffprobe and cwebp on PATH. Keep the original
recordings and timings separate.
"""

import argparse
import json
from pathlib import Path
import subprocess
import sys

LAB = Path(__file__).resolve().parents[2] / "unity-performance-skill/assets/CaseLibrary/projects/car"
FRAMES = 90
FPS = 30


def run(*args):
    return subprocess.run(args, check=True, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                          timeout=180, creationflags=subprocess.CREATE_NO_WINDOW if sys.platform == "win32" else 0).stdout


def validate_capture(folder, name):
    if sorted(p.name for p in folder.glob("*.jpg")) != [f"{i:03d}.jpg" for i in range(FRAMES)]:
        raise ValueError(f"Expected exactly {FRAMES} consecutive frames for {name}")
    log = (folder / "player.log").read_text(encoding="utf-8", errors="replace")
    if (f"CAR COMPLETE {name}" not in log or "Exception:" in log or "Shader error" in log
            or any("variant" in line and "not found" in line for line in log.splitlines())):
        raise ValueError(f"Invalid Player capture for {name}")
    first, last = (json.loads((folder / f"{part}.json").read_text(encoding="utf-8"))
                   for part in ("state", "last"))
    surface = name in ("surface", "surfaceGlow")
    cube = name.endswith("Cube")
    mixed = cube or name.startswith(("lightmap", "probes"))
    glow = cube or name.endswith("Glow")
    dynamic_gi = cube or name.startswith("probes")
    dynamic_cube = cube and name != "staticCube"
    switches = (f"glow = {glow}, readsGI = {dynamic_gi}, readsCube = {dynamic_cube}, "
                f"staticCube = {cube}, environment = 0, sky = False, ambient = 0")
    if switches not in log or (name == "static" and "bounce = 0" not in log):
        raise ValueError(f"Unexpected receiver or environment settings for {name}")
    light = "Mixed" if mixed else "Baked" if name == "static" else "Realtime"
    probe = "Realtime/EveryFrame/128" if name == "realtimeCube" else "Baked/OnAwake/128" if cube else "off"
    for state in (first, last):
        expected = dict(scale=1, path="Forward", screen="1280x720", key=f"Spot/{light}/Soft",
                        features="SurfaceCacheGIRendererFeature" if surface else "",
                        surface=surface, probe=probe, post=False, shadowAtlas=1024,
                        lights=1, probes=120 if mixed else 0)
        for field, value in expected.items():
            if state[field] != value:
                raise ValueError(f"{name}: {field} was {state[field]!r}, expected {value!r}")
        if (state["maps"] > 0) != (mixed or name == "static"):
            raise ValueError(f"Incorrect lightmap assignment for {name}")
    delta = last["probeVersion"] - first["probeVersion"]
    if delta != (FRAMES - 1 if name == "realtimeCube" else 0):
        raise ValueError(f"Incorrect reflection probe cadence for {name}")


def encode(sheet, media, target):
    ids = sheet["ids"]
    columns = sheet["columns"]
    width = sheet["width"]
    rows, remainder = divmod(len(ids), columns)
    if remainder:
        raise ValueError(sheet["file"])
    command = ["ffmpeg", "-v", "error", "-nostdin", "-n"]
    filters = []
    for index, name in enumerate(ids):
        folder = media / name
        validate_capture(folder, name)
        poster = target / (name + ".webp")
        if not poster.exists():
            run("cwebp", "-quiet", "-q", "78", "-resize", "640", "360", str(folder / "000.jpg"),
                "-o", str(poster))
        command.extend(["-threads", "2", "-framerate", str(FPS), "-i", str(folder / "%03d.jpg")])
        filters.append(f"[{index}:v]scale={width}:-2:flags=lanczos:in_range=full:out_range=tv,"
                       f"format=yuv420p[v{index}]")
    inputs = "".join(f"[v{i}]" for i in range(len(ids)))
    filters.append(f"{inputs}xstack=inputs={len(ids)}:grid={columns}x{rows}:shortest=1[grid]")
    output = target / (sheet["file"] + ".mp4")
    run(*command, "-filter_complex_threads", "4", "-filter_complex", ";".join(filters),
        "-map", "[grid]", "-an", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset",
        "slow", "-crf", "23", "-movflags", "+faststart", "-threads", "6",
        str(output))
    info = run("ffprobe", "-v", "error", "-show_entries", "stream=width,height,r_frame_rate,nb_frames",
        "-of", "json", str(output))
    stream, = json.loads(info)["streams"]
    if stream != dict(width=columns * width, height=rows * width * 9 // 16,
                      r_frame_rate=f"{FPS}/1", nb_frames=str(FRAMES)):
        raise ValueError(f"Unexpected clip format for {output}: {stream}")
    print(output.name, output.stat().st_size, flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("media", type=Path, help="Parent of the per-case MovingReceivers capture directories")
    parser.add_argument("target", type=Path, help="Empty output folder in the current task run")
    args = parser.parse_args()
    args.target.mkdir(parents=True, exist_ok=True)
    layout = (LAB / "motion.js").read_text(encoding="utf-8").split("const lightingSheets = ")[1]
    for item in json.loads(layout.strip().removesuffix(";")):
        encode(item, args.media, args.target)
