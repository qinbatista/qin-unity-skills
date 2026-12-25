"""Package Editor-decoded examples and their first-mip byte counts."""
import hashlib
import json
from pathlib import Path
import shutil
import struct
import sys

from build import BASE, read_modules


def dimensions(path):
    png = path.read_bytes()
    if not png.startswith(b"\x89PNG\r\n\x1a\n"):
        raise ValueError(f"Invalid PNG {path}")
    return struct.unpack(">II", png[16:24])


def publish(capture):
    module = next(m for m in read_modules()[0] if m["id"] == "texture")
    folder = BASE / "formats"
    records = {}
    copies = []
    for key, *_ in module["items"]:
        if key == "blocks":
            continue
        frame = BASE / "projects" / key / "after.png"
        if frame.read_bytes() != (capture / key / "input.png").read_bytes():
            raise ValueError(f"Capture does not match the current frame for {key}")
        w, h = dimensions(frame)
        profiles = {}
        apple = "ASTC_4x4" if key in {"slice", "caps"} else "ASTC_6x6"
        for os, codec in [("web", "DXT5"), ("android", "ETC2_RGBA8"), ("ios", apple)]:
            src = capture / key / codec
            block = 6 if codec == "ASTC_6x6" else 4
            size = src.with_suffix(".bin").stat().st_size
            changed = int(src.with_suffix(".count").read_text())
            expected = ((w + block - 1) // block) * ((h + block - 1) // block) * 16
            if size != expected or not 0 <= changed <= w * h:
                raise ValueError(f"Invalid capture {src}")
            for suffix in (".png", "-error.png"):
                image = src.with_name(codec + suffix)
                if dimensions(image) != (w, h):
                    raise ValueError(f"Mismatched dimensions {image}")
                copies.append((image, folder / key / image.name))
            profiles[os] = dict(codec=codec, bytes=size, changed=changed)
        records[key] = dict(width=w, height=h, source=hashlib.sha256(frame.read_bytes()).hexdigest(),
                            profiles=profiles)
    for src, dst in copies:
        dst.parent.mkdir(exist_ok=True, parents=True)
        shutil.copyfile(src, dst)
    (folder / "records.js").write_text("const assetFormats = " + json.dumps(records, indent=2) + ";\n",
                                       encoding="utf-8")


if __name__ == "__main__":
    publish(Path(sys.argv[1]))
