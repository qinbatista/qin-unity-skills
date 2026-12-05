"""Render an offline gallery from the adjacent inventory.json using only the standard library."""

import argparse
import json
import re
from pathlib import Path
from uuid import uuid4
from asset_groups import game_asset_list, scene_payloads
from payload_sizes import PackedSizes


def json_script(value):
    raw = json.dumps(value, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
    return raw.replace("&", "\\u0026").replace("<", "\\u003c").replace(">", "\\u003e")


def write_gallery(report, output, display_title=None):
    if report.get("schema") != "game-assets-list/1":
        raise ValueError("Unsupported inventory schema")
    assets = Path(__file__).resolve().parents[1] / "assets"
    _, scenes = scene_payloads(report["members"], report["assets"])
    sizes = PackedSizes(report, scenes)
    catalog = game_asset_list(report, sizes)
    view = {"packedBytes": sizes.bytes, "gameAssets": catalog, "title": display_title or report["title"]}
    pieces = {
        "/*__GALLERY_CSS__*/": (assets / "gallery.css").read_text(encoding="utf-8"),
        "/*__GALLERY_JS__*/": (assets / "gallery.js").read_text(encoding="utf-8"),
        "__INVENTORY_JSON__": json_script(report),
        "__GALLERY_VIEW__": json_script(view),
    }
    template = (assets / "gallery.html").read_text(encoding="utf-8")
    page = re.sub("|".join(map(re.escape, pieces)), lambda match: pieces[match[0]], template)
    write_text_atomic(output.with_name("game-assets.json"),
                      json.dumps(catalog, ensure_ascii=False, separators=(",", ":"), allow_nan=False) + "\n")
    write_text_atomic(output, page)


def write_text_atomic(output, content):
    pending = output.with_name(f".{output.name}.{uuid4().hex}.tmp")
    try:
        with pending.open("x", encoding="utf-8") as stream:
            stream.write(content)
        if output.exists():
            pending.chmod(output.stat().st_mode & 0o777)
        pending.replace(output)
    finally:
        pending.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("manifest", type=Path, help="A previously generated inventory.json")
    parser.add_argument("--display-title", help="Optional localized game name for this page")
    args = parser.parse_args()
    if args.manifest.name != "inventory.json":
        parser.error("Select the inventory.json in the report directory")
    write_gallery(json.loads(args.manifest.read_bytes()), args.manifest.with_name("index.html"), args.display_title)


if __name__ == "__main__":
    main()
