"""Compare two Unity mobile archives without extracting or changing either file."""

import argparse
from collections import Counter
import json
from pathlib import Path
from zipfile import BadZipFile, ZipFile


def measure(path, groups=None):
    with ZipFile(path) as archive:
        bundles = [entry for entry in archive.infolist() if entry.filename.lower().endswith(".bundle")]
        if groups is not None:
            for entry in bundles:
                filename = Path(entry.filename).name
                label = filename
                for delimiter in ("_assets_", "_scenes_"):
                    prefix, found, _ = filename.partition(delimiter)
                    if found and prefix:
                        label = prefix
                        break
                groups[label] += entry.compress_size
        return {
            "archive_bytes": path.stat().st_size,
            "bundle_count": len(bundles),
            "bundle_bytes_in_archive": sum(entry.compress_size for entry in bundles),
            "bundle_bytes_after_extraction": sum(entry.file_size for entry in bundles),
        }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("before", type=Path)
    parser.add_argument("after", type=Path)
    parser.add_argument("--largest-groups", type=int, default=0, metavar="N",
                        help="Show N largest Addressables groups by ZIP-stored bytes. Opaque bundle names are listed individually.")
    args = parser.parse_args()
    if args.largest_groups < 0:
        parser.error("--largest-groups must be zero or greater.")
    suffix = args.before.suffix.lower()
    if suffix not in {".ipa", ".apk", ".aab"} or args.after.suffix.lower() != suffix:
        parser.error("Choose two archives of the same type (.ipa, .apk or .aab).")
    try:
        before_groups = Counter() if args.largest_groups else None
        after_groups = Counter() if args.largest_groups else None
        before = measure(args.before, before_groups)
        after = measure(args.after, after_groups)
    except (OSError, BadZipFile) as error:
        parser.error(str(error))
    report = {
        "before": {"file": str(args.before), **before},
        "after": {"file": str(args.after), **after},
        "after_minus_before": {name: after[name] - before[name] for name in before},
    }
    if args.largest_groups:
        names = sorted(before_groups.keys() | after_groups.keys(),
                       key=lambda name: (-max(before_groups[name], after_groups[name]), name))
        report["largest_groups"] = [
            {"group_or_bundle": name, "before_bytes": before_groups[name], "after_bytes": after_groups[name],
             "after_minus_before_bytes": after_groups[name] - before_groups[name]}
            for name in names[:args.largest_groups]
        ]
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
