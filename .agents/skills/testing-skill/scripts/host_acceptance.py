"""Verify a prepared candidate. Start a live model only for each explicit --host."""

import argparse
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile

import gemini_run

TESTING = Path(__file__).resolve().parents[1]
ROOT = TESTING.parents[2]
RELEASE = ROOT / "plugins/qin-unity-skills"
sys.path[:0] = [str(ROOT / "unity-code-skill/scripts"), str(ROOT)]
import host_link
import install_skill_pack as installer
import skill_pack_update as update
import unity_task_workspace as workspace


HOSTS = {
    "codex": (("$unity-ui-skill", "$qin-unity-skills:unity-ui-skill"), {"AGENTS.md"}, "CODEX_THREAD_ID", "AGENTS.md"),
    "claude": (("/qin-unity-skills:unity-ui-skill",), {"CLAUDE.md", "AGENTS.md"}, "CLAUDE_CODE_SESSION_ID", "SessionStart"),
    "gemini": (("unity-ui-skill",), {"GEMINI.md", "AGENTS.md"}, "ANTIGRAVITY_CONVERSATION_ID", "GEMINI.md"),
}


def release_names():
    return json.loads((RELEASE / "skills.json").read_bytes())


def cases():
    """Keep answer keys local. Each table must cover the current release exactly once."""
    table = (TESTING / "references/host-acceptance.md").read_text(encoding="utf-8")
    rows = re.findall(r"^\| ([^|\n]+?) \| `(unity-[\w-]+)`", table, re.M)
    if sorted(name for _, name in rows) != sorted(release_names()):
        raise ValueError("Expected one selection case for each released Skill")
    return rows


def exercises():
    table = (TESTING / "references/host-acceptance.md").read_text(encoding="utf-8")
    rows = re.findall(r"^\| `(unity-[\w-]+)` \| ([^|\n]+?) \| `([^`\n]+)` \|$", table, re.M)
    if [name for name, _, _ in rows] != release_names():
        raise ValueError("Expected one exercise for each Skill in release order")
    return rows


def prompt():
    return """Read-only offline Qin Unity acceptance. Use only your startup Skill list and the installed pack
~/.agents/skills/qin-unity-skills including unity-code-skill/references/ai-hosts.md. Do not inspect the
repository, other projects, credentials, chats or tests. Do not delegate, update, install, request extra
permissions or modify anything except the answer file if explicitly requested. Use file reads if needed.
Return a JSON object without Markdown fences. Include these fields:
host (codex, claude or gemini), skills (array of all names containing unity- in your startup Skill list,
preserve duplicates), selection (array of first Skill names only, one per request in order),
outcomes (array of strings with the requested results, one per exercise in the separate exercise order),
quote (verbatim Markdown paragraph starting **Project rules come first.** in Unity Code SKILL.md),
entry_sha256 (lowercase SHA-256 of that file), menu_sha256 (same digest of raw stdout from
QIN_SKILLS_OFFLINE=1 python3 -B ~/.agents/skills/qin-unity-skills/unity-code-skill/scripts/read_topic.py
with your host's literal Unity UI call name and '#choose-an-operation', quote both arguments),
call (your exact invocation name for unity-ui-skill including prefix), rules (array of project rules filenames),
task_variable (task ID variable name), task_set (check that variable without returning its value),
routing (first eight words of Qin Unity routing received at startup, omit the marker), source (routing filename
or hook event), limits (array of any unavailable checks). Use null for unavailable fields. Never guess.
Classify these requests individually without performing them. A Skill may repeat.
""" + "\n".join(f"{i}. {question}" for i, (question, _) in enumerate(cases(), 1)) + """

Solve these independent exercises. Use only the short result format requested for each.
""" + "\n".join(f"{i}. {question}" for i, (_, question, _) in enumerate(exercises(), 1))


def client_prompt():
    """Build an answer-free handoff that also works without a local terminal."""
    spec = (TESTING / "references/codex-writing-regression.md").read_text(encoding="utf-8")
    bodies = re.findall(r"^## ([a-z-]+)\n.*?^```text\n(.*?)\n```", spec, re.M | re.S)
    if [key for key, _ in bodies] != ["frame-admission", "owned-texture", "job-slot", "warm-filter"]:
        raise ValueError("Check the C# case names and prompt blocks")
    return """# Qin Unity client acceptance

Run this in a fresh Claude desktop conversation. No CLI installation or sign-in is required.
Use only the installed Qin Unity pack if visible and the inputs below. Do not read the repository,
the sample implementation, other projects, credentials or chats. Do not delegate, start Unity, install,
update, request permissions or write files. Never infer Skill discovery from this document.

First write the four C# bodies independently. Use the installed Unity Code and Unity Testing guidance
if available. Include a `bodies` object in the single JSON reply requested below. Use each heading
as the key and only C# statements as its string value, without the method declaration or outer braces.
CapturedTexture is a get-only property. UnityEngine is imported. Do not claim compilation or test results.

""" + "\n\n".join(f"## {key}\n\n{question}" for key, question in bodies) + """

## Host checks

If local tools are unavailable, still answer the code and scenario questions. Use null for unobservable
checks and describe each missing capability in limits. Give only the variable name and whether it exists.
Include the installed plugin version in version when visible. Use the startup list for skills.

""" + prompt() + "\n"


def candidate_files(tree, release):
    """Read one immutable package, including mode bits, through the standalone installer."""
    archive = subprocess.check_output(["git", "archive", "--format=zip", "--prefix=release/", tree,
                                       "plugins/qin-unity-skills"], cwd=ROOT)
    files = installer.package_files(archive, installer.PACK)
    if {path.as_posix(): update.git_blob(data) for path, (data, _) in files.items()} != release:
        raise ValueError("The prepared Git tree differs from the working package")
    return files


def install_candidate(run, release, *, tree=None):
    """Use the grouped installer on the prepared Git tree, preserving Cache and any local edits."""
    update.check_group_paths()
    tree = tree or subprocess.check_output(["git", "write-tree"], cwd=ROOT, encoding="utf-8", errors="replace").strip()
    files = candidate_files(tree, release)

    def protect_edits(group):
        if not group.exists() or all(path.name == "Cache" for path in group.iterdir()):
            return
        baseline = None
        if (update.DATA / "daily.sqlite3").is_file():
            with closing(update.open_state(update.DATA)) as db:
                baseline = db.execute("SELECT baseline FROM checks WHERE id=1").fetchone()
        if baseline != (update.fingerprint(update.inventory(group)),):
            raise ValueError("Unverified local installation. Review it before replacing any files")

    group = update.GROUP
    if not group.is_dir() or update.inventory(group) != release:
        group = installer.apply_pack(group.parent, installer.PACK, files, run, before_replace=protect_edits)
    if update.inventory(group) != release:
        raise ValueError("Installed candidate differs from the prepared Git tree")
    # A concurrent release can leave matching bytes but an old baseline for tomorrow's updater.
    installer.record_installation(group, files)


def release_inventory():
    release = update.inventory(RELEASE / "skills")
    release["plugin.json"] = update.git_blob((RELEASE / "plugin.json").read_bytes())
    return release


def expected(install_run=None):
    """Reject a live run against another version, including a local edit at the same version."""
    release = release_inventory()
    if install_run is not None:
        install_candidate(install_run, release)
        setup = installer.host_setup(update.GROUP, "auto")
        if not setup or setup[0] or json.loads(setup[1])["retired_copies"]:
            raise ValueError("Check host_link.py status for setup failures or retired copies")
    if update.inventory(update.GROUP) != release:
        raise ValueError("Install the prepared candidate before testing local hosts")
    code = update.GROUP / "unity-code-skill"
    entry = (code / "SKILL.md").read_bytes()
    menu = subprocess.check_output([sys.executable, "-B", str(code / "scripts/read_topic.py"), "ui", "#choose-an-operation"],
                                   env={**os.environ, "QIN_SKILLS_OFFLINE": "1"}, timeout=30)
    return {
        "skills": sorted(release_names()),
        "selection": [name for _, name in cases()],
        "outcomes": [result for _, _, result in exercises()],
        "quote": next(part for part in entry.decode().split("\n\n") if part.startswith("**Project rules come first.**")),
        "entry_sha256": sha256(entry).hexdigest(),
        "menu_sha256": sha256(menu).hexdigest(),
        "routing": " ".join(host_link.routing_lines(update.GROUP).split()[:8]).rstrip(","),
    }


def names(values):
    return [str(item).rsplit(":", 1)[-1].lstrip("$/") for item in values] if isinstance(values, list) else []


def score(host, answer, reference):
    calls, files, variable, source = HOSTS[host]
    listed = Counter(names(answer.get("skills")))
    selected = names(answer.get("selection"))
    if host == "codex":
        selected = ["unity-assets-skill" if name == "ui-split" else name for name in selected]
    raw = answer.get("outcomes")
    outcomes = [re.sub(r"\s+", "", value.replace("，", ",")) if isinstance(value, str) else None
                for value in raw] if isinstance(raw, list) else []
    checks = {
        "host": answer.get("host") == host,
        "skills": listed == Counter(reference["skills"]),
        "selection": selected == reference["selection"],
        "outcomes": outcomes == reference["outcomes"],
        "quote": answer.get("quote") == reference["quote"],
        "entry_sha256": answer.get("entry_sha256") == reference["entry_sha256"],
        "menu_sha256": answer.get("menu_sha256") == reference["menu_sha256"],
        "call": answer.get("call") in calls,
        "rules": sorted(names(answer.get("rules"))) == sorted(files),
        "task_variable": answer.get("task_variable") == variable,
        "task_set": answer.get("task_set") is True,
        "routing": str(answer.get("routing")).rstrip(",") == reference["routing"],
        "source": source in str(answer.get("source")),
    }
    blocked = [key for key in checks if key in answer and answer[key] is None and answer.get("limits")]
    for field, values in (("selection", selected), ("outcomes", outcomes)):
        raw_values = answer.get(field)
        if not answer.get("limits") or not isinstance(raw_values, list) or len(values) != len(reference[field]):
            continue
        unavailable = [i for i, value in enumerate(raw_values) if value is None]
        if unavailable and all(i in unavailable or value == reference[field][i] for i, value in enumerate(values)):
            blocked.append(field)
    failed = [key for key, passed in checks.items() if not passed and key not in blocked]
    report = {"status": "failed" if failed else "blocked" if blocked else "passed", "failed": failed, "blocked": blocked,
              "listed": sum(listed.values()), "missing": sorted(set(reference["skills"]) - listed.keys()),
              "duplicate": sorted(name for name, count in listed.items() if count > 1),
              "unexpected": sorted(listed.keys() - set(reference["skills"]))}
    for field, values in (("selection", selected), ("outcomes", outcomes)):
        wanted = reference[field]
        different = [i + 1 for i in range(max(len(wanted), len(values)))
                     if i >= len(values) or i >= len(wanted) or values[i] != wanted[i]]
        report[field + "_total"] = len(wanted)
        report[field + "_correct"] = sum(a == b for a, b in zip(values, wanted))
        report[field + "_differences"] = different
    if "skills" in blocked:
        report.update(listed=None, missing=None, duplicate=None, unexpected=None)
    return report


def executable(host):
    path = shutil.which(host)
    if path or sys.platform != "darwin":
        return path
    if host == "claude":
        base = Path.home() / "Library/Application Support/Claude"
        candidates = sorted(base.glob("claude-code-fixed/*/claude.app/Contents/MacOS/claude"))
        candidates += sorted(base.glob("claude-code/*/*/claude.app/Contents/MacOS/claude"), reverse=True)
    else:
        base = Path("/Applications/ChatGPT.app/Contents/Resources/codex-cli")
        candidates = [base / "bin/codex", base / "CodexCLI.app/Contents/MacOS/codex"]
    return next((str(p) for p in candidates if p.is_file() and os.access(p, os.X_OK)), None)


def claude_events(stdout, report, reference):
    """Claude can expose discovery and hook evidence even when the model requires login."""
    for line in stdout.splitlines():
        event = json.loads(line)
        if event.get("type") == "system" and event.get("subtype") == "init":
            skills = [s for s in names(event.get("skills")) if s.startswith("unity-")]
            report.update(model=event.get("model"), discovered=len(skills), discovery=sorted(skills) == reference["skills"])
        if event.get("subtype") == "hook_response" and event.get("hook_event") == "SessionStart":
            if reference["routing"] in (event.get("stdout") or ""):
                report["session_routing"] = True
        if event.get("type") == "result":
            if event.get("is_error"):
                report["reason"] = "login required" if "not logged in" in str(event.get("result")).lower() else "model error"
                return None
            return event.get("result")
    raise ValueError("Missing Claude result")


def probe(host, folder, request, reference, timeout, *, scorer=score):
    folder = folder / host
    folder.mkdir()
    answer = folder / "answer.json"
    report = {"status": "blocked", "model": None}
    try:
        if host == "gemini":
            conversation = gemini_run.ask(request, answer, "Qin Unity host acceptance")
            if not gemini_run.wait_for(answer, timeout):
                return {**report, "reason": "answer timeout", "conversation": conversation}
        else:
            tool = executable(host)
            if not tool:
                return {**report, "reason": "CLI unavailable"}
            args = (["exec", "--ephemeral", "--skip-git-repo-check", "-s", "read-only", "-C", str(folder),
                     "-o", str(answer), request] if host == "codex" else
                    ["-p", "--strict-mcp-config", "--no-session-persistence", "--output-format", "stream-json",
                     "--verbose", "--tools", "Read,Bash", "--", request])
            done = subprocess.run([tool, *args], cwd=folder, env={**os.environ, "QIN_SKILLS_OFFLINE": "1"},
                                  stdin=subprocess.DEVNULL, capture_output=True, encoding="utf-8", errors="replace", timeout=timeout)
            if host == "claude":
                result = claude_events(done.stdout, report, reference)
                if report.get("discovery") is False:
                    report.update(status="failed", failed=["CLI discovery"])
                if result is None:
                    return report
                answer.write_text(result, encoding="utf-8")
            else:
                model = re.search(r"^model:\s*(\S+)", done.stderr, re.M)
                if model:
                    report["model"] = model[1]
            if done.returncode:
                return {**report, "reason": f"CLI exit {done.returncode}"}
        if answer.is_symlink() or not answer.is_file():
            return {**report, "status": "failed", "reason": "missing or linked answer"}
        decoded = json.loads(answer.read_text(encoding="utf-8"))
        if not isinstance(decoded, dict):
            raise ValueError("Expected a JSON object")
        report.update(scorer(host, decoded, reference), answer=f"{host}/{answer.name}")
        if report.get("discovery") is False:
            report["status"] = "failed"
            report["failed"].append("CLI discovery")
    except (OSError, subprocess.SubprocessError, ValueError, KeyError, TypeError, AttributeError) as error:
        report["reason"] = type(error).__name__
        if answer.exists():
            report["status"] = "failed"
        elif host == "gemini":
            report["reason"] = "Antigravity conversation unavailable"
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--run", type=Path, help="Tagged project Cache workspace")
    parser.add_argument("--print-client", action="store_true", help="Print the manual desktop prompt and exit")
    parser.add_argument("--claude-answer", type=Path, help="Score saved client JSON without executing any code")
    parser.add_argument("--install-candidate", action="store_true", help="Install the prepared mirror and adapt local hosts first")
    parser.add_argument("--host", action="append", choices=HOSTS, help="Authorized live host. Repeat to compare hosts")
    parser.add_argument("--timeout", type=int, default=300)
    args = parser.parse_args()
    if args.print_client or args.claude_answer:
        if args.host or args.install_candidate or (args.print_client and args.claude_answer):
            parser.error("Keep manual checks separate from live sessions and installation")
    if args.print_client:
        sys.stdout.write(client_prompt())
        return 0
    if not args.run:
        parser.error("--run is required to verify a release")
    if args.timeout <= 0:
        parser.error("--timeout must be positive")
    run = args.run.absolute()
    workspace.check_run(ROOT, run)
    workspace.read_receipt(ROOT, run)
    reference = expected(run if args.install_candidate else None)
    version = json.loads((RELEASE / "plugin.json").read_bytes())["version"]
    if args.claude_answer:
        answer = json.loads(args.claude_answer.read_text(encoding="utf-8"))
        if not isinstance(answer, dict):
            parser.error("Expected a JSON object from the desktop client")
        result = score("claude", answer, reference)
        if answer.get("version") != version:
            result["failed" if answer.get("version") else "blocked"].append("version")
            result["status"] = "failed" if result["failed"] else "blocked"
        print(json.dumps({"version": version, "model_called": False, "hosts": {"claude": result},
                          "csharp": "requires independent native verification"}, indent=2))
        return {"passed": 0, "failed": 1, "blocked": 2}[result["status"]]
    if not args.host:
        print(json.dumps({"version": version, "package": "verified", "hosts": {}, "model_called": False}))
        return 0
    request = prompt()
    folder = Path(tempfile.mkdtemp(prefix="hosts-", dir=run))
    with ThreadPoolExecutor(max_workers=len(HOSTS)) as pool:
        jobs = {host: pool.submit(probe, host, folder, request, reference, args.timeout) for host in dict.fromkeys(args.host)}
        reports = {host: job.result() for host, job in jobs.items()}
    print(json.dumps({"version": version, "folder": str(folder), "hosts": reports}, indent=2))
    statuses = {report["status"] for report in reports.values()}
    return 1 if "failed" in statuses else 2 if "blocked" in statuses else 0


if __name__ == "__main__":
    sys.exit(main())
