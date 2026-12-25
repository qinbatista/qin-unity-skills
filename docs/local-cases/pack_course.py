"""Pack only the synthetic Course replay, after reviewing its results.json and raw captures."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import sys
from PIL import Image

PACK = Path(__file__).resolve().parents[2] / "unity-performance-skill"
sys.path.insert(0, str(PACK.parent / "unity-code-skill/scripts"))
from hidden_process import hidden_process_options


def pack(root):
    directory = PACK / "assets/CaseLibrary/demos/batch/course"
    directory.mkdir(exist_ok=True)
    data = json.loads((root / "results.json").read_text(encoding="utf-8"))
    frames = {}
    for pairs in data["cases"].values():
        for row in pairs:
            for name, record in row["samples"].items():
                key = record["rgb"]
                if key not in frames:
                    source = root / "views" / (name + ".png")
                    path = directory / (name + ".webp")
                    subprocess.run(["cwebp", "-quiet", "-z", "9", "-exact", str(source), "-o", str(path)],
                                   check=True, **hidden_process_options())
                    with Image.open(path) as img:
                        if img.size != (800, 450) or hashlib.sha256(img.convert("RGB").tobytes()).hexdigest() != key:
                            raise ValueError(f"Lossy frame: {name}")
                    frames[key] = path.name
                record["image"] = frames[key]
    (directory / "records.json").write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path)
    pack(parser.parse_args().root)
