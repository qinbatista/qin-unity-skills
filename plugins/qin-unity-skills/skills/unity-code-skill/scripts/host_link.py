"""Set up every AI host on this computer for the one installed Qin Unity pack and report each."""

import argparse
import json
import os
import re
import shlex
import stat
import sys
import tempfile
from pathlib import Path


WINDOWS = os.name == "nt"
PACK = "qin-unity-skills"
ENTRY = "unity-code-skill/SKILL.md"
CLAUDE_PARTS = {"skills": "", "hooks": "unity-code-skill/assets/claude/hooks", "agents": "unity-code-skill/assets/claude/agents"}
CLAUDE_MANIFEST = {
    "name": PACK,
    "description": "Qin Unity Skills, read in place from the installation that Codex and Gemini also use.",
    "author": {"name": "Qin"},
}
# Earlier per-host copies. One installation replaces them.
RETIRED = (".claude/skills/qin-claude-unity-skill", ".gemini/config/skills/unity-lifecycle")
# Codex and Gemini run no session hook, so their user-wide rules file carries the routing lines.
ROUTING = "unity-code-skill/references/global-skill-routing.md"
ROUTING_HEADING = "## Require routing across projects\n"
BLOCK = ("<!-- qin-unity-skills routing. host_link.py auto keeps this block. Edit global-skill-routing.md instead. -->",
         "<!-- /qin-unity-skills routing -->")


def pack_root():
    """Prefer the grouped installation so every host reads one copy."""
    group = Path.home() / ".agents" / "skills" / PACK
    if (group / ENTRY).is_file():
        return group
    own = Path(__file__).resolve().parents[2]
    if not (own / ENTRY).is_file():
        raise ValueError("Run this script from an installed Qin Unity pack")
    return own


def read_json(path):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


def write_text(path, text):
    """Replace the file in one step and keep the permissions that its owner set."""
    path.parent.mkdir(parents=True, exist_ok=True)
    mode = path.stat().st_mode & 0o777 if path.exists() else 0o644
    stream = tempfile.NamedTemporaryFile(dir=path.parent, delete=False)
    temporary = Path(stream.name)
    try:
        with stream:
            stream.write(text.encode())
        temporary.chmod(mode)
        temporary.replace(path)
    finally:
        temporary.unlink(missing_ok=True)


def write_json(path, value):
    write_text(path, json.dumps(value, ensure_ascii=False, indent=2) + "\n")


def claude_shell():
    home = Path(os.environ.get("CLAUDE_CONFIG_DIR") or Path.home() / ".claude")
    return home / "skills" / PACK


def is_link(path):
    """A Windows junction points to a folder as a symbolic link does."""
    try:
        tag = getattr(path.lstat(), "st_reparse_tag", 0)
    except OSError:
        return False
    return path.is_symlink() or tag == getattr(stat, "IO_REPARSE_TAG_MOUNT_POINT", -1)


def make_link(link, target):
    try:
        link.symlink_to(target, target_is_directory=True)
    except OSError:
        if os.name != "nt":
            raise
        # Windows limits symbolic links to administrators and Developer Mode. A junction needs neither.
        import _winapi
        _winapi.CreateJunction(str(target), str(link))


def windows_hooks(root, python):
    """Windows may lack `python3`, Git Bash or both, so start a known Python without a shell."""
    config = json.loads((root / CLAUDE_PARTS["hooks"] / "hooks.json").read_text(encoding="utf-8"))
    for groups in config["hooks"].values():
        for hook in (hook for group in groups for hook in group["hooks"]):
            hook["args"] = shlex.split(hook["command"])[1:]
            hook["command"] = python
    return config


def wrote_hooks(folder):
    return WINDOWS and folder.name == "hooks" and folder.is_dir() and {entry.name for entry in folder.iterdir()} <= {"hooks.json"}


def hooks_current(folder, root):
    """Keep any Python that still exists, so a run from another environment changes nothing."""
    config = read_json(folder / "hooks.json")
    try:
        python = config["hooks"]["SessionStart"][0]["hooks"][0]["command"]
        return Path(python).is_file() and config == windows_hooks(root, python)
    except (KeyError, IndexError, TypeError, OSError, ValueError):
        return False


def remove_part(path):
    if is_link(path):
        path.unlink()
    elif path.exists():
        (path / "hooks.json").unlink(missing_ok=True)
        path.rmdir()


def owns_shell(shell):
    """Only a folder that this script built may be replaced or removed."""
    if is_link(shell) or not shell.is_dir():
        return False
    manifest = read_json(shell / ".claude-plugin" / "plugin.json")
    names = {entry.name for entry in shell.iterdir()}
    return isinstance(manifest, dict) and manifest.get("name") == PACK and names <= {".claude-plugin", *CLAUDE_PARTS} \
        and all(is_link(shell / part) or wrote_hooks(shell / part) for part in names - {".claude-plugin"})


def claude_linked(shell, root):
    return owns_shell(shell) and all(hooks_current(shell / part, root) if WINDOWS and part == "hooks" else
                                     is_link(shell / part) and (shell / part).resolve() == (root / target).resolve()
                                     for part, target in CLAUDE_PARTS.items())


def link_claude(root, remove=False):
    """Claude Code loads a plugin folder. Its parts link to the pack, so nothing is copied."""
    shell = claude_shell()
    if not shell.parent.parent.is_dir():
        raise ValueError("Claude Code's configuration folder is missing. Start Claude Code once, then retry")
    if os.path.lexists(shell) and not owns_shell(shell):
        raise ValueError(f"Review {shell} before linking. This script did not create it")
    if remove:
        if not shell.exists():
            return "absent"
        for part in CLAUDE_PARTS:
            remove_part(shell / part)
        (shell / ".claude-plugin" / "plugin.json").unlink(missing_ok=True)
        (shell / ".claude-plugin").rmdir()
        shell.rmdir()
        return "unlinked"
    for target in CLAUDE_PARTS.values():
        if not (root / target).is_dir():
            raise ValueError(f"The installed pack has no {target}. Update it, then retry")
    write_json(shell / ".claude-plugin" / "plugin.json", CLAUDE_MANIFEST)
    for part, target in CLAUDE_PARTS.items():
        remove_part(shell / part)
        if WINDOWS and part == "hooks":
            write_json(shell / part / "hooks.json", windows_hooks(root, sys.executable))
        else:
            make_link(shell / part, root / target)
    return "linked"


def gemini_config():
    return Path.home() / ".gemini" / "config" / "skills.json"


def read_entries(path):
    if path.is_symlink():
        raise ValueError(f"Review the linked {path} before changing it")
    if not path.exists():
        return {}, []
    config = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(config, dict) or not isinstance(config.get("entries", []), list):
        raise ValueError(f"Expected an object with an entries list in {path}")
    return config, config.get("entries", [])


def points_at(entry, root):
    if not isinstance(entry, dict) or not isinstance(entry.get("path"), str):
        return False
    return Path(entry["path"]).expanduser() == root


def portable(path):
    """Antigravity expands a leading ~, which keeps the entry valid when the home folder moves."""
    try:
        return "~/" + path.relative_to(Path.home()).as_posix()
    except ValueError:
        return path.as_posix()


def link_gemini(root, remove=False):
    """Antigravity scans each skills.json entry one level deep, which is this pack's layout."""
    path = gemini_config()
    if not path.parent.is_dir():
        raise ValueError("Gemini's Antigravity configuration is missing. Start Antigravity once, then retry")
    config, entries = read_entries(path)
    kept = [entry for entry in entries if not points_at(entry, root)]
    if remove:
        if len(kept) == len(entries):
            return "absent"
        config["entries"] = kept
        write_json(path, config)
        return "unlinked"
    matches = [entry for entry in entries if points_at(entry, root)]
    if len(matches) == 1:
        return "linked"
    if matches:
        # Keep the richest registration in place. Never guess between conflicting settings.
        saved = max(matches, key=len)
        for entry in matches:
            if any(key != "path" and (key not in saved or saved[key] != value) for key, value in entry.items()):
                raise ValueError(f"Review conflicting registrations for {PACK} in {path}")
        config["entries"] = [entry for entry in entries if entry is saved or not points_at(entry, root)]
    else:
        config["entries"] = [*entries, {"path": portable(root)}]
    write_json(path, config)
    return "linked"


def rules_file(host):
    if host == "codex":
        return Path(os.environ.get("CODEX_HOME") or Path.home() / ".codex") / "AGENTS.md"
    return Path.home() / ".gemini" / "GEMINI.md"


def routing_lines(root):
    """The reference is the one place that states these lines."""
    section = (root / ROUTING).read_text(encoding="utf-8").partition(ROUTING_HEADING)[2].split("\n## ", 1)[0]
    blocks = [block.strip() for block in re.findall(r"```text\n(.*?)\n```", section, re.S)]
    if len(blocks) != 2:
        raise ValueError(f"Expected the two routing blocks in {ROUTING}")
    return "\n\n".join(blocks)


def split_rules(path):
    """Return the text around this script's block, and the block itself when the file has one."""
    if path.is_symlink():
        raise ValueError(f"Review the linked {path} before changing it")
    text = path.read_text(encoding="utf-8") if path.exists() else ""
    before, found, rest = text.partition(BLOCK[0])
    block, closed, after = rest.partition(BLOCK[1])
    if found and not closed:
        raise ValueError(f"Review the unfinished routing block in {path}")
    return before, block.strip() if found else None, after


def routing_state(root, host):
    """Lines that the user pasted by hand count, so they are never written twice."""
    path = rules_file(host)
    if not path.parent.is_dir():
        return "not_installed"
    if root.resolve() != (Path.home() / ".agents" / "skills" / PACK).resolve():
        return "needs the grouped installation"
    before, block, after = split_rules(path)
    wanted = routing_lines(root)
    if block is None:
        return "current" if all(part in before for part in wanted.split("\n\n")) else "absent"
    return "current" if block == wanted else "stale"


def route(root, host, remove=False):
    """Keep one marked block in the host's user-wide rules file and leave every other line alone."""
    path = rules_file(host)
    if not path.parent.is_dir():
        raise ValueError(f"{path.parent} is missing. Start the host once, then retry")
    before, block, after = split_rules(path)
    rest = "\n\n".join(part.strip("\n") for part in (before, after) if part.strip())
    if remove:
        if block is None:
            return "absent"
        if rest:
            write_text(path, rest + "\n")
        else:
            path.unlink()
        return "removed"
    state = routing_state(root, host)
    if state == "current":
        return state
    if state not in ("absent", "stale"):
        raise ValueError(f"Routing lines for {host}: {state}")
    write_text(path, "\n\n".join(part for part in (rest, f"{BLOCK[0]}\n{routing_lines(root)}\n{BLOCK[1]}") if part) + "\n")
    return "written" if state == "absent" else "updated"


def guarded(read):
    try:
        return read()
    except (OSError, ValueError) as error:
        return f"unreadable: {error}"


def status(root):
    home = Path.home()
    grouped = (home / ".agents" / "skills" / PACK / ENTRY).is_file()
    codex = Path(os.environ.get("CODEX_HOME") or home / ".codex")
    plugin = any((codex / "plugins" / "cache" / PACK / PACK).glob(f"*/skills/{ENTRY}"))
    try:
        count = sum(points_at(entry, root) for entry in read_entries(gemini_config())[1])
        gemini = "absent" if gemini_config().parent.is_dir() else "not_installed"
        if count:
            gemini = "linked" if count == 1 else "duplicate"
    except (OSError, ValueError) as error:
        gemini = f"unreadable: {error}"
    shell = claude_shell()
    return {
        "pack": root.as_posix(),
        "version": (read_json(root / "plugin.json") or {}).get("version"),
        "codex": "grouped and plugin" if grouped and plugin else "grouped" if grouped else "plugin" if plugin else "absent",
        "claude": "linked" if claude_linked(shell, root) else "absent" if shell.parent.parent.is_dir() else "not_installed",
        "gemini": gemini,
        "routing": {"codex": guarded(lambda: routing_state(root, "codex")), "claude": "session hook",
                    "gemini": guarded(lambda: routing_state(root, "gemini"))},
        "retired_copies": [str(home / path) for path in RETIRED if os.path.lexists(home / path)],
    }


def adapt(root):
    """Finish the setup of every host found on this computer. Return what changed and what could not be done."""
    before = status(root)
    steps = [(host, link) for host, link in (("claude", link_claude), ("gemini", link_gemini))
             if before[host] in ("absent", "duplicate")]
    steps += [(f"{host} routing", lambda root, host=host: route(root, host))
              for host, state in before["routing"].items() if state in ("absent", "stale")]
    changed = []
    failed = [f"{name}: {state}" for name, state in (("claude", before["claude"]), ("gemini", before["gemini"]),
                                                    *((f"{host} routing", state) for host, state in before["routing"].items()))
              if state.startswith("unreadable")]
    for name, step in steps:
        try:
            changed.append(f"{name} {step(root)}")
        except (OSError, ValueError) as error:
            failed.append(f"{name}: {error}")
    return changed, failed


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("auto", "status", "link", "unlink"))
    parser.add_argument("host", nargs="?", choices=("codex", "claude", "gemini"),
                        help="auto and status cover every host. Codex needs no link, so unlink codex removes only its routing lines")
    args = parser.parse_args()
    if (args.action in ("auto", "status")) == bool(args.host) or (args.action, args.host) == ("link", "codex"):
        parser.error("Use auto or status alone, link with claude or gemini, and unlink with a host")
    try:
        root = pack_root()
        if args.action == "status":
            print(json.dumps(status(root), indent=2))
        elif args.action == "auto":
            changed, failed = adapt(root)
            print(json.dumps({"changed": changed, "failed": failed, **status(root)}, indent=2))
            if failed:
                parser.exit(1)
        else:
            remove = args.action == "unlink"
            results = [] if args.host == "codex" else [{"claude": link_claude, "gemini": link_gemini}[args.host](root, remove=remove)]
            if remove and args.host != "claude":
                routing = route(root, args.host, remove=True)
                if routing == "removed" or not results:
                    results.append(f"routing {routing}")
            print(", ".join(results))
    except (OSError, ValueError) as error:
        parser.exit(1, f"{error}\n")


if __name__ == "__main__":
    sys.exit(main())
