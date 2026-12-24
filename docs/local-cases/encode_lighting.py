"""Combine the fixed-camera UnityCar captures for frame-locked, offline comparisons.

Use the UnityLightingSystem revision in projects.json. In the isolated receiver
created by LightingBench/prepare.py, replace Bench/Runtime/CarRun.cs with
MovingReceivers.cs before import. In the disposable CarVariants.Keep filter
remove the !Optional("LIGHTMAP_ON") condition only in the SHADOWS_SHADOWMASK
rejection, so dynamic renderers keep both mixed shadow variants. Clean-build
the fixture with CarBake.Bake and BuildCar.Build.

Run its Metal Player per distinct motion.js ID with -background -case ID
-recordTo <media>/ID -logFile <media>/ID/player.log. Use -batchmode except
for once, each and sliced. These need the native render loop for probe updates.
Launch those hidden with macOS open -g -j -n -W <player> --args followed by
the Player flags. Keep the original recordings and timing data untouched.
"""

import argparse
import json
from pathlib import Path
import subprocess

LAB = Path(__file__).resolve().parents[2] / "unity-performance-skill/assets/CaseLibrary/projects/car"
FRAMES = 90
FPS = 30


def validate_capture(folder, name):
    if sorted(p.name for p in folder.glob("*.jpg")) != [f"{i:03d}.jpg" for i in range(FRAMES)]:
        raise ValueError(f"Expected exactly {FRAMES} consecutive frames for {name}")
    log = (folder / "player.log").read_text(encoding="utf-8", errors="replace")
    if (f"CAR COMPLETE {name}" not in log or "Exception:" in log or "Shader error" in log
            or any("variant" in line and "not found" in line for line in log.splitlines())):
        raise ValueError(f"Invalid Player capture for {name}")
    first, last = (json.loads((folder / f"{part}.json").read_text(encoding="utf-8"))
                   for part in ("state", "last"))
    for state in (first, last):
        if state["scale"] != 1 or state["path"] != "Forward" or state["screen"] != "1280x720":
            raise ValueError(f"Unexpected rendering setup for {name}")
        if state["surface"] != (name == "surface"):
            raise ValueError(f"Incorrect GI mode for {name}")
        if name in ("mask", "distance") and not state["maskMaps"]:
            raise ValueError(f"Missing shadow masks for {name}")
    delta = last["probeVersion"] - first["probeVersion"]
    if ((name == "once" and (first["probeVersion"] != 1 or delta != 0))
            or (name == "each" and delta != FRAMES - 1)
            or (name == "sliced" and not 0 < delta < FRAMES - 1)):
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
        command.extend(["-threads", "2", "-framerate", str(FPS), "-i", str(folder / "%03d.jpg")])
        filters.append(f"[{index}:v]scale={width}:-2:flags=lanczos:in_range=full:out_range=tv,"
                       f"format=yuv420p[v{index}]")
    inputs = "".join(f"[v{i}]" for i in range(len(ids)))
    filters.append(f"{inputs}xstack=inputs={len(ids)}:grid={columns}x{rows}:shortest=1[grid]")
    output = target / (sheet["file"] + ".mp4")
    subprocess.run([*command, "-filter_complex_threads", "4", "-filter_complex", ";".join(filters),
                    "-map", "[grid]", "-an", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset",
                    "slow", "-crf", "23", "-movflags", "+faststart", "-threads", "6",
                    str(output)], check=True)
    info = subprocess.check_output([
        "ffprobe", "-v", "error", "-show_entries", "stream=width,height,r_frame_rate,nb_frames",
        "-of", "json", str(output)])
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
