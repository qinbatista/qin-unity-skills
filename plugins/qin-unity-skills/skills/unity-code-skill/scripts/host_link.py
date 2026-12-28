"""Point Claude Code and Gemini at the one installed Qin Unity pack and report every host."""

import argparse
import json
import os
import sys
import tempfile
from pathlib import Path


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


def write_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    stream = tempfile.NamedTemporaryFile(dir=path.parent, delete=False)
    temporary = Path(stream.name)
    try:
        with stream:
            stream.write((json.dumps(value, ensure_ascii=False, indent=2) + "\n").encode())
        temporary.replace(path)
    finally:
        temporary.unlink(missing_ok=True)


def claude_shell():
    home = Path(os.environ.get("CLAUDE_CONFIG_DIR") or Path.home() / ".claude")
    return home / "skills" / PACK


def owns_shell(shell):
    """Only a folder that this script built may be replaced or removed."""
    if shell.is_symlink() or not shell.is_dir():
        return False
    manifest = read_json(shell / ".claude-plugin" / "plugin.json")
    names = {entry.name for entry in shell.iterdir()}
    return isinstance(manifest, dict) and manifest.get("name") == PACK and names <= {".claude-plugin", *CLAUDE_PARTS} \
        and all((shell / part).is_symlink() for part in names - {".claude-plugin"})


def claude_linked(shell, root):
    return owns_shell(shell) and all((shell / part).is_symlink() and (shell / part).resolve() == (root / target).resolve()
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
            (shell / part).unlink(missing_ok=True)
        (shell / ".claude-plugin" / "plugin.json").unlink(missing_ok=True)
        (shell / ".claude-plugin").rmdir()
        shell.rmdir()
        return "unlinked"
    for target in CLAUDE_PARTS.values():
        if not (root / target).is_dir():
            raise ValueError(f"The installed pack has no {target}. Update it, then retry")
    write_json(shell / ".claude-plugin" / "plugin.json", CLAUDE_MANIFEST)
    for part, target in CLAUDE_PARTS.items():
        link = shell / part
        if link.is_symlink():
            link.unlink()
        link.symlink_to(root / target, target_is_directory=True)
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
    if len(kept) != len(entries):
        return "linked"
    config["entries"] = [*entries, {"path": portable(root)}]
    write_json(path, config)
    return "linked"


def status(root):
    home = Path.home()
    grouped = (home / ".agents" / "skills" / PACK / ENTRY).is_file()
    codex = Path(os.environ.get("CODEX_HOME") or home / ".codex")
    plugin = any((codex / "plugins" / "cache" / PACK / PACK).glob(f"*/skills/{ENTRY}"))
    try:
        linked = any(points_at(entry, root) for entry in read_entries(gemini_config())[1])
        gemini = "linked" if linked else "absent" if gemini_config().parent.is_dir() else "not_installed"
    except (OSError, ValueError) as error:
        gemini = f"unreadable: {error}"
    shell = claude_shell()
    return {
        "pack": root.as_posix(),
        "version": (read_json(root / "plugin.json") or {}).get("version"),
        "codex": "grouped and plugin" if grouped and plugin else "grouped" if grouped else "plugin" if plugin else "absent",
        "claude": "linked" if claude_linked(shell, root) else "absent" if shell.parent.parent.is_dir() else "not_installed",
        "gemini": gemini,
        "retired_copies": [str(home / path) for path in RETIRED if os.path.lexists(home / path)],
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("status", "link", "unlink"))
    parser.add_argument("host", nargs="?", choices=("claude", "gemini"), help="Codex reads the grouped installation by itself")
    args = parser.parse_args()
    if (args.action == "status") == bool(args.host):
        parser.error("Use status alone, or link and unlink with claude or gemini")
    try:
        root = pack_root()
        if args.action == "status":
            print(json.dumps(status(root), indent=2))
        else:
            print({"claude": link_claude, "gemini": link_gemini}[args.host](root, remove=args.action == "unlink"))
    except (OSError, ValueError) as error:
        parser.exit(1, f"{error}\n")


if __name__ == "__main__":
    sys.exit(main())
