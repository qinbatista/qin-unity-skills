"""Score the specific operation decisions from the release check. Live models are opt-in."""

import argparse
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import re
import subprocess
import tempfile

import host_acceptance as acceptance
import operation_checks as operations


def questions(active):
    lines = operations.QUESTIONS.read_text(encoding="utf-8").splitlines()
    return "\n".join(line for line in lines
                     if not line.startswith("- `") or line.split("`")[1] in active).strip() + "\n"


def score(host, reply, reference):
    expected = reference["answers"]
    actual = reply.get("answers")
    if not isinstance(actual, dict):
        actual = {}
    failed = sorted(k for k in expected if k in actual and actual[k] not in (expected[k], "?"))
    extra = sorted(actual.keys() - expected.keys())
    missing = sorted(expected.keys() - actual.keys())
    blocked = sorted(k for k in expected if actual.get(k) == "?")
    if reply.get("version") is None:
        blocked.append("version")
    elif reply["version"] != reference["version"]:
        failed.append("version")
    correct = [k for k, answer in expected.items() if actual.get(k) == answer]
    return dict(status="failed" if failed or extra or missing else "blocked" if blocked else "passed",
                correct=len(correct), total=len(expected), failed=failed, missing=missing, unexpected=extra,
                blocked=blocked, by_skill=dict(Counter(k.split(".")[0] for k in correct)))


def selection(run, full):
    cases = operations.catalog()
    receipt = run / operations.RECEIPT
    if full or not receipt.is_file():
        return cases
    state = operations.previous_receipt(receipt)
    error = "Use the matching release check or request --full"
    if not state or set(state["cases"]) != set(cases):
        raise ValueError(error)
    data = json.loads(receipt.read_bytes())
    tree = data.get("tree", "")
    chosen = data.get("selected")
    if (not re.fullmatch("[0-9a-f]{40}", tree) or not isinstance(chosen, list)
            or any(k not in cases for k in chosen) or len(set(chosen)) != len(chosen)):
        raise ValueError(error)
    # A read-only comparison avoids competing for the Git index lock across host trials.
    for args in (["--cached", tree], ["--", ".agents/skills/testing-skill"]):
        if subprocess.run(["git", "--no-optional-locks", "diff", "--quiet", *args],
                          cwd=acceptance.ROOT, timeout=30).returncode:
            raise ValueError(error)
    return {k: cases[k] for k in chosen}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--run", type=Path, required=True)
    parser.add_argument("--full", action="store_true")
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--host", action="append", choices=("codex", "gemini"))
    group.add_argument("--claude-answer", type=Path)
    group.add_argument("--print-client", action="store_true")
    args = parser.parse_args()
    run = args.run.absolute()
    acceptance.workspace.check_run(acceptance.ROOT, run)
    acceptance.workspace.read_receipt(acceptance.ROOT, run)
    selected = selection(run, args.full)
    if not selected:
        print(json.dumps(dict(status="unchanged", model_called=False, cases=0)))
        return 0
    request = questions(selected)
    if args.print_client:
        print(request, end="")
        return 0
    version = json.loads((acceptance.RELEASE / "plugin.json").read_bytes())["version"]
    reference = dict(version=version, answers={k: v["answer"] for k, v in selected.items()})
    if args.claude_answer:
        hosts = {"claude": score("claude", json.loads(args.claude_answer.read_bytes()), reference)}
    else:
        acceptance.expected()
        folder = Path(tempfile.mkdtemp(dir=run, prefix="decisions-"))
        with ThreadPoolExecutor(max_workers=2) as pool:
            calls = {host: pool.submit(acceptance.probe, host, folder, request, reference, 600, scorer=score)
                     for host in dict.fromkeys(args.host)}
            hosts = {host: job.result() for host, job in calls.items()}
    print(json.dumps(dict(version=version, hosts=hosts, model_called=bool(args.host))))
    states = {v["status"] for v in hosts.values()}
    return 1 if "failed" in states else 2 if "blocked" in states else 0


if __name__ == "__main__":
    raise SystemExit(main())
