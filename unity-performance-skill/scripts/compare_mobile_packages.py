"""Compare two Unity mobile archives without extracting or changing either file."""

import argparse
import json
from pathlib import Path
from zipfile import BadZipFile, ZipFile


def measure(path):
    with ZipFile(path) as archive:
        bundles = [entry for entry in archive.infolist() if entry.filename.lower().endswith(".bundle")]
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
    args = parser.parse_args()
    suffix = args.before.suffix.lower()
    if suffix not in {".ipa", ".apk", ".aab"} or args.after.suffix.lower() != suffix:
        parser.error("Choose two archives of the same type (.ipa, .apk or .aab).")
    try:
        before = measure(args.before)
        after = measure(args.after)
    except (OSError, BadZipFile) as error:
        parser.error(str(error))
    print(json.dumps({
        "before": {"file": str(args.before), **before},
        "after": {"file": str(args.after), **after},
        "after_minus_before": {name: after[name] - before[name] for name in before},
    }, indent=2))


if __name__ == "__main__":
    main()
