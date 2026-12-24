"""Combine the pinned UnityCar recordings for frame-locked, offline comparisons."""

import argparse
import json
from pathlib import Path
import subprocess

LAB = Path(__file__).resolve().parents[2] / "unity-performance-skill/assets/CaseLibrary/projects/car"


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
        path = media / (name + ".mp4")
        info = subprocess.check_output([
            "ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
            "stream=width,height,r_frame_rate,nb_frames", "-of", "json", str(path)])
        video, = json.loads(info)["streams"]
        if video != dict(width=1280, height=720, r_frame_rate="16/1", nb_frames="48"):
            raise ValueError(f"Unexpected recording format for {name}: {video}")
        command.extend(["-threads", "2", "-i", str(path)])
        filters.append(f"[{index}:v]setpts=PTS-STARTPTS,scale={width}:-2:flags=lanczos[v{index}]")
    inputs = "".join(f"[v{i}]" for i in range(len(ids)))
    filters.append(f"{inputs}xstack=inputs={len(ids)}:grid={columns}x{rows}:shortest=1[grid]")
    output = target / (sheet["file"] + ".mp4")
    subprocess.run([*command, "-filter_complex_threads", "4", "-filter_complex", ";".join(filters),
                    "-map", "[grid]", "-an", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset",
                    "veryslow", "-crf", "29", "-movflags", "+faststart", "-threads", "6",
                    str(output)], check=True)
    print(output.name, output.stat().st_size, flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("media", type=Path, help="Pinned UnityLightingSystem LightingBench/Results/media")
    parser.add_argument("target", type=Path, help="Empty output folder in the current task run")
    args = parser.parse_args()
    args.target.mkdir(parents=True, exist_ok=True)
    layout = (LAB / "motion.js").read_text(encoding="utf-8").split("const lightingSheets = ")[1]
    for item in json.loads(layout.strip().removesuffix(";")):
        encode(item, args.media, args.target)
