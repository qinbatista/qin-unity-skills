"""Claude Code SessionStart hook: add the Unity routing lines. Never fails the session.

Codex and Gemini take the same routing from the user-wide instructions described in
references/global-skill-routing.md. Claude Code receives it here, so that file stays untouched.
"""
import json
import os
import runpy
import subprocess
import sys
from pathlib import Path

PACK = Path(__file__).resolve().parents[2]
CODE = PACK / "unity-code-skill"
EVERYWHERE = ("Qin Unity Skills {version} apply in every folder. For any request about Unity, Unity C#, game UI or art "
              "(拆图, 画风) or game optimization (优化), choose the matching qin-unity-skills:unity-*-skill yourself; "
              "the user does not name it. Mixed work starts at unity-code-skill, before Unity's official unity:using-unity. "
              "Read {code}/references/ai-hosts.md once before the first one. Never open a Unity, Hub, Simulator or player "
              "window, not even for a screenshot: {code}/references/background-only.md has the windowless routes.")
UNITY_PROJECT = ("Unity project detected{editor}. End every Unity change with unity-performance-skill's runtime cost review; "
                 "Unity explanations follow unity-tech-explain-skill's three-part format.")


def unity_root(event):
    start = Path(os.environ.get("CLAUDE_PROJECT_DIR") or event.get("cwd") or os.getcwd()).expanduser()
    for candidate in (start, *list(start.parents)[:3]):
        if (candidate / "ProjectSettings" / "ProjectVersion.txt").is_file() and (candidate / "Assets").is_dir():
            return candidate
    return None


def editor_version(root):
    try:
        for line in (root / "ProjectSettings" / "ProjectVersion.txt").read_text(encoding="utf-8").splitlines():
            if line.startswith("m_EditorVersion:"):
                return f" (Unity {line.split(':', 1)[1].strip()})"
    except OSError:
        pass
    return ""


def outstanding_runs(root):
    tool = CODE / "scripts" / "unity_task_workspace.py"
    if not (root / "Cache").is_dir() or not tool.is_file():
        return None
    try:
        completed = subprocess.run([sys.executable, "-B", str(tool), "review", "--project", str(root)],
                                   capture_output=True, encoding="utf-8", errors="replace", timeout=10, stdin=subprocess.DEVNULL)
        runs = json.loads(completed.stdout or "[]") if completed.returncode == 0 else []
    except (OSError, ValueError, subprocess.SubprocessError):
        return None
    if not runs:
        return None
    names = ", ".join(str(run.get("run", "?")) for run in runs[:5] if isinstance(run, dict))
    return (f"{len(runs)} tagged Unity run(s) remain in Cache/ ({names}). Before new Unity work, close finished ones "
            "with unity_task_workspace.py per unity-code-skill/references/unity-cli.md and keep active ones.")


def main():
    try:
        event = json.loads(sys.stdin.buffer.read() or b"{}")
    except ValueError:
        event = {}
    if not isinstance(event, dict):
        event = {}
    try:
        version = json.loads((PACK / "plugin.json").read_text(encoding="utf-8")).get("version", "")
    except (OSError, ValueError, AttributeError):
        version = ""
    # The hook runs via python -c. Load the reader beside this script, even in a linked plugin.
    try:
        reader = runpy.run_path(str(CODE / "scripts" / "host_link.py"))["routing_lines"]
        routing = reader(PACK)
    except (OSError, ValueError, KeyError):
        routing = f"Qin Unity routing unavailable. Check {CODE.as_posix()}/references/global-skill-routing.md."
    lines = [routing, EVERYWHERE.format(version=version, code=CODE.as_posix())]
    root = unity_root(event)
    if root is not None:
        lines.append(UNITY_PROJECT.format(editor=editor_version(root)))
        signal = outstanding_runs(root)
        if signal:
            lines.append(signal)
    # ASCII escapes survive a Windows console that is not set to UTF-8.
    print(json.dumps({"hookSpecificOutput": {"hookEventName": "SessionStart", "additionalContext": "\n".join(lines)}}))


if __name__ == "__main__":
    main()
