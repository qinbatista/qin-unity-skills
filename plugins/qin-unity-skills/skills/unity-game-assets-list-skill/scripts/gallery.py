"""Render an offline gallery from the adjacent inventory.json using only the standard library."""

import argparse
import json
import re
from collections import defaultdict
from pathlib import Path
from uuid import uuid4
from asset_groups import game_asset_list


def package_attribution(report):
    """Count each compressed member once and apportion mixed members by native payload."""
    assets = report["assets"]
    by_member = defaultdict(list)
    for row in assets:
        by_member[row["member"]].append(row)

    shares = [None] * len(assets)
    measured = {}
    mixed_categories = set()
    unattributed = 0
    for member in report["members"]:
        budget = member["zipBytes"]
        rows = by_member[member["id"]]
        if len(rows) == 1 and "zipBytes" in rows[0]:
            row = rows[0]
            shares[row["id"]] = budget
            measured[row["category"]] = measured.get(row["category"], 0) + budget
            continue

        # Scene locators and reference links have no independent byte allocation.
        weights = [(row, row["serializedBytes"] + row.get("streamBytes", 0))
                   for row in rows if row.get("serializedBytes") is not None]
        total_weight = sum(weight for _, weight in weights)
        if total_weight == 0:
            unattributed += budget
        categories = {row["category"] for row, weight in weights if weight}
        if budget and len(categories) > 1:
            mixed_categories.update(categories)

        remainders = []
        allocated = 0
        for row, weight in weights:
            amount, remainder = divmod(budget * weight, total_weight) if total_weight else (0, 0)
            shares[row["id"]] = amount
            allocated += amount
            if remainder:
                remainders.append((remainder, row["id"]))
        # Largest remainders preserve whole bytes and a stable tie order across refreshes.
        remainders.sort(key=lambda item: (-item[0], item[1]))
        for _, asset_id in remainders[:budget - allocated]:
            shares[asset_id] += 1
        for row, _ in weights:
            key = row["category"]
            measured[key] = measured.get(key, 0) + shares[row["id"]]

    categories = {row["category"] for row in assets}
    totals = {key: {"bytes": measured.get(key), "estimated": key in mixed_categories}
              for key in sorted(categories)}
    return {"shares": shares, "totals": totals, "unattributedBytes": unattributed}


def json_script(value):
    raw = json.dumps(value, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
    return raw.replace("&", "\\u0026").replace("<", "\\u003c").replace(">", "\\u003e")


def write_gallery(report, output, display_title=None):
    if report.get("schema") != "game-assets-list/1":
        raise ValueError("Unsupported inventory schema")
    assets = Path(__file__).resolve().parents[1] / "assets"
    view = package_attribution(report)
    catalog = game_asset_list(report, view)
    view["gameAssets"] = catalog
    view["title"] = display_title or report["title"]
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
