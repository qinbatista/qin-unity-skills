"""Validate a completed PanTrace Player export before writing the offline evidence."""
import argparse
import csv
import hashlib
import io
import json
import math
import zipfile
from pathlib import Path


HERE = Path(__file__).resolve().parent
ROOT = next(p for p in HERE.parents if (p / 'unity-testing-skill').is_dir())
TARGET = ROOT / 'unity-performance-skill/assets/CaseLibrary/demos/triage/pan.js'
FIELDS = 'run,grains,frame,frame_ms,physics_ms,target,tier,thermal,power,memory,gc_collections,awake'


def receipt(raw):
    if not raw.startswith(FIELDS + '\n') or any(ch not in '0123456789.,-\n' for ch in raw[len(FIELDS):]):
        raise ValueError('Only the numeric Player export may be embedded')
    rows = list(csv.DictReader(io.StringIO(raw)))
    counts = [120, 120] + [300] * 6
    if len(rows) != sum(counts):
        raise ValueError('Incomplete frame sequence')
    last = -1
    for run, (length, grains) in enumerate(zip(counts, [300, 300, 488, 300, 300, 488, 488, 300])):
        for i in range(length):
            row = rows[sum(counts[:run]) + i]
            if None in row or None in row.values():
                raise ValueError('Damaged row')
            frame = int(row['frame'])
            if frame <= last or (i and frame != last + 1):
                raise ValueError('Missing frame')
            last = frame
            if [int(row[k]) for k in ('run','grains','target','tier','power')] != [
                    run, grains, 60 if run else -1, 60 if run else 0, 0]:
                raise ValueError('Workload or power state changed')
            if int(row['thermal']) not in (0, 1) or not 0 <= int(row['awake']) <= grains + 12:
                raise ValueError('Invalid platform or body signal')
            for k in ('frame_ms', 'physics_ms'):
                if not 0 < float(row[k]) < math.inf:
                    raise ValueError('Invalid elapsed time')
            if int(row['gc_collections']) < 0 or int(row['memory']) not in range(4):
                raise ValueError('Invalid counters')
    digest = hashlib.sha256(raw.encode())
    for path in (HERE/'PanTrace.cs', HERE/'PanBuilder.cs',
                 ROOT/'unity-testing-skill/assets/FpsReduce/FrameTriagePolicy.cs'):
        digest.update(path.read_bytes().replace(b'\r\n', b'\n'))
    return '// Unity 6000.7.0f1, iPhone Air, iOS 27.3. Trace and sources SHA-256 ' + digest.hexdigest() + '\nconst panCsv = ' + json.dumps(raw) + ';\n'


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('csv', type=Path)
    parser.add_argument('--publish-matched-air', action='store_true')
    parser.add_argument('--repeats', nargs=2, type=Path, help='Two further launches of this same build')
    args = parser.parse_args()
    payload = receipt(args.csv.read_text(encoding='utf-8'))
    if args.publish_matched_air:
        if not args.repeats:
            parser.error("Attach two distinct repeat exports")
        captures = [path.read_text(encoding='utf-8') for path in (args.csv, *args.repeats)]
        if len(set(receipt(csv) for csv in captures)) != 3:
            parser.error("Stale or duplicate run")
        with zipfile.ZipFile(TARGET.with_name('iPhoneAir.zip'), 'w') as bundle:
            for i, raw in enumerate(captures, 1):
                info = zipfile.ZipInfo(f"launch-{i}.csv")
                info.create_system = 3
                info.external_attr = 0o100644 << 16
                bundle.writestr(info, raw.encode(), compress_type=zipfile.ZIP_DEFLATED)
        TARGET.write_text(payload, encoding='utf-8')
    print(payload.splitlines()[0])
