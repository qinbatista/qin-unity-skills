"""Check the staged Unity Skills offline or synchronize a verified master commit. No models."""

import argparse
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile

import host_acceptance as acceptance
import operation_checks
from host_acceptance import ROOT, host_link, installer, update, workspace
from hidden_process import hidden_process_options

sys.path.insert(0, str(ROOT / ".github/actions/publish-plugin"))
import publish


def run_local_tests(run):
    """Exercise the host and installer contracts before accepting a candidate."""
    suites = ("test_skill_catalog", "test_ai_hosts", "test_platforms", "test_claude_window_guard",
              "test_skill_pack_update", "test_host_acceptance", "test_operation_checks")
    temp = run / "tmp"
    temp.mkdir(exist_ok=True)
    env = dict(os.environ, TMPDIR=str(temp), TMP=str(temp), TEMP=str(temp), PYTHONDONTWRITEBYTECODE="1")
    for suite in suites:
        subprocess.run([sys.executable, "-B", "-m", "unittest", "discover", "-s",
                        str(acceptance.TESTING / "tests"), "-p", suite + ".py"], cwd=run, env=env,
                       check=True, stdout=sys.stderr, **hidden_process_options())
    return suites


def prepared_tree(commit=None):
    """Validate the index without repairing a stale mirror or staging unselected work."""
    tree = publish.git_text(ROOT, "write-tree")
    if commit is not None:
        if os.environ.get("QIN_SKILLS_OFFLINE") == "1":
            raise ValueError("Synchronization requires remote verification")
        if not re.fullmatch("[0-9a-f]{40}", commit) or publish.git_text(ROOT, "rev-parse", "HEAD") != commit:
            raise ValueError("Use the full published commit from its checkout")
        if publish.git_text(ROOT, "rev-parse", "HEAD^{tree}") != tree:
            raise ValueError("The index differs from the published commit")
        if publish.remote_ref(ROOT, publish.SOURCE_REF) != commit:
            raise ValueError("The selected commit is not the current origin/master")
    package = publish.build_package(ROOT, tree, installer.PACK)
    if publish.primary_tree(ROOT, package) != tree:
        raise ValueError("Stale marketplace. Prepare the package from the staged sources and repeat verification")
    paths = [*package["skills"], "install_skill_pack.py", "plugins", ".agents", ".github/actions/publish-plugin"]
    if (publish.git(ROOT, "diff", "--name-only", "--", *paths)
            or publish.git(ROOT, "ls-files", "--others", "--exclude-standard", "--", *paths)):
        raise ValueError("Review unstaged Skill, package or verification files before release")
    return tree


def verify_hosts(group, env, *, isolated, operations=None):
    """Follow each installed adapter to the same entries and run the shared release procedure."""
    def execute(script, *args):
        result = subprocess.run([sys.executable, "-B", str(script), *args], env=env, capture_output=True,
                                timeout=120, stdin=subprocess.DEVNULL, **hidden_process_options())
        if result.returncode:
            raise ValueError((result.stderr or result.stdout).decode("utf-8", "replace").strip())
        return result.stdout

    status = json.loads(execute(group / installer.SETUP, "auto"))
    if status["failed"] or status["retired_copies"] or status["codex"] != "grouped":
        raise ValueError(f"Review host links and duplicate installations: {status}")
    expected = sorted(acceptance.release_names())
    shell = Path(env.get("CLAUDE_CONFIG_DIR") or Path(env["HOME"]) / ".claude")
    roots = {"codex": group, "claude": shell / "skills" / installer.PACK / "skills", "gemini": group}
    hosts = {}
    replies = set()
    for host, root in roots.items():
        routing = status["routing"][host]
        if not isolated and "not_installed" in (status[host], routing):
            hosts[host] = "not_installed"
            continue
        if (host != "codex" and status[host] != "linked") or routing != ("session hook" if host == "claude" else "current"):
            raise ValueError(f"Check {host} routing: {status[host]}, {routing}")
        if root.resolve() != group.resolve() or sorted(p.parent.name for p in root.glob("*/SKILL.md")) != expected:
            raise ValueError(f"Incorrect Skill discovery for {host}")
        call = acceptance.HOSTS[host][0][0].replace("unity-ui-skill", "unity-code-skill")
        reply = execute(root / "unity-code-skill/scripts/read_topic.py", call,
                        "references/ai-hosts.md#release-one-change-to-every-host")
        if b"## Release one change to every host" not in reply:
            raise ValueError(f"Missing release procedure for {host}")
        replies.add(reply)
        hosts[host] = status[host]
    if len(replies) != 1:
        raise ValueError("Host calls returned different procedures")
    report = {"version": status["version"], "hosts": hosts, "skills": len(expected), "changed": status["changed"]}
    if operations:
        report["operations"] = operations(roots)
    return report


def verify_candidate(run, tree, release, *, full=False):
    """Install only in a disposable home, even when the calling host set custom home variables."""
    files = acceptance.candidate_files(tree, release)
    with tempfile.TemporaryDirectory(dir=run, prefix="hosts-") as directory:
        home = Path(directory).resolve()
        for path in (".codex", ".claude", ".gemini/config"):
            (home / path).mkdir(parents=True)
        env = dict(os.environ, HOME=str(home), USERPROFILE=str(home), CODEX_HOME=str(home / ".codex"),
                   CLAUDE_CONFIG_DIR=str(home / ".claude"), QIN_SKILLS_OFFLINE="1")
        group = installer.apply_pack(home / ".agents/skills", installer.PACK, files, run)
        installer.record_installation(group, files)
        def check_operations(roots):
            return operation_checks.check(roots, run, tree, release, full=full)

        report = verify_hosts(group, env, isolated=True, operations=check_operations)
        if update.inventory(group) != release:
            raise ValueError("Isolated installation differs from the prepared package")
        return report


def sync_commit(run, tree, release):
    """Only refresh an existing grouped installation. The immutable tree bypasses today's claim."""
    update.check_group_paths()
    if not (update.GROUP / "plugin.json").is_file():
        raise ValueError("No existing grouped installation. Follow the installation procedure first")
    before = host_link.status(update.GROUP)
    if before["codex"] != "grouped" or before["retired_copies"]:
        raise ValueError("Review duplicate installations before synchronization")
    # Renaming a staged directory across volumes is not portable. The installer can stage beside the group.
    scratch = run if run.stat().st_dev == update.GROUP.stat().st_dev else None
    acceptance.install_candidate(scratch, release, tree=tree)
    env = dict(os.environ, HOME=str(Path.home()), QIN_SKILLS_OFFLINE="1")
    report = verify_hosts(update.GROUP, env, isolated=False)
    if update.inventory(update.GROUP) != release:
        raise ValueError("Installation changed while verifying the hosts")
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("check", "sync"))
    parser.add_argument("--run", type=Path, required=True)
    parser.add_argument("--commit", help="Full verified master commit for sync")
    parser.add_argument("--full", action="store_true", help="Recheck every operation before release")
    args = parser.parse_args()
    if args.full and args.action != "check":
        parser.error("Use --full with check")
    if (args.action == "sync") != (args.commit is not None):
        parser.error("Use sync and --commit together")
    run = args.run.absolute()
    workspace.check_run(ROOT, run)
    workspace.read_receipt(ROOT, run)
    tree = prepared_tree(args.commit)
    release = acceptance.release_inventory()
    if args.action == "check":
        (run / operation_checks.RECEIPT).unlink(missing_ok=True)
        report = verify_candidate(run, tree, release, full=args.full)
        report["suites"] = run_local_tests(run)
    else:
        report = sync_commit(run, tree, release)
    if publish.git_text(ROOT, "write-tree") != tree:
        raise ValueError("The candidate changed during verification. Repeat the checks")
    if args.action == "check":
        (run / (operation_checks.RECEIPT + ".pending")).replace(run / operation_checks.RECEIPT)
    else:
        report["operation_baseline"] = operation_checks.promote(run, tree, update)
    print(json.dumps(dict(report, action=args.action, tree=tree, commit=args.commit, files=len(release), model_called=False)))


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, RuntimeError, subprocess.SubprocessError) as error:
        sys.exit(str(error))
