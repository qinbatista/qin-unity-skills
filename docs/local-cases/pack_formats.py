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


def publish_block_samples(capture):
    """Package one fixed, opaque reference and actual Unity decodes for the block inspector."""
    source = BASE / "projects/texture/after.png"
    sample = capture / "blocks"
    w, h = dimensions(source)
    if (w, h) != (256, 192) or source.read_bytes() != (sample / "input.png").read_bytes():
        raise ValueError("Unexpected tree reference")
    target = BASE / "samples/blocks"
    records = {}
    for codec, edge, stride in [
        ("ASTC_4x4", 4, 16), ("ASTC_6x6", 6, 16), ("ASTC_8x8", 8, 16), ("ASTC_12x12", 12, 16),
        ("DXT1", 4, 8), ("DXT5", 4, 16), ("ETC2_RGB", 4, 8), ("ETC2_RGBA8", 4, 16),
    ]:
        size = (sample / (codec + ".bin")).stat().st_size
        if size != ((w + edge - 1) // edge) * ((h + edge - 1) // edge) * stride:
            raise ValueError(f"Unexpected block size for {codec}")
        records[codec] = dict(edge=edge, stride=stride, bytes=size)
    target.mkdir(parents=True, exist_ok=True)
    for codec in ["RGBA32", *records]:
        image = sample / (codec + ".png")
        if dimensions(image) != (w, h):
            raise ValueError(f"Invalid block preview {image}")
        shutil.copyfile(image, target / image.name)
    strip = sample / "comparison.png"
    if dimensions(strip) != (792, 192):
        raise ValueError("Expected four matching magnified regions from the block preview")
    shutil.copyfile(strip, target / strip.name)
    (target / "records.js").write_text("const blockSamples = " + json.dumps(records, indent=2) + ";\n",
                                       encoding="utf-8")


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
            changed = int(src.with_suffix(".count").read_text(encoding="utf-8"))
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
    publish_block_samples(capture)
    for src, dst in copies:
        dst.parent.mkdir(exist_ok=True, parents=True)
        shutil.copyfile(src, dst)
    (folder / "records.js").write_text("const assetFormats = " + json.dumps(records, indent=2) + ";\n",
                                       encoding="utf-8")


if __name__ == "__main__":
    publish(Path(sys.argv[1]))
