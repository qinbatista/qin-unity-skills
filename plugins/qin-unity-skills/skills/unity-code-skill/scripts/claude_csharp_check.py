"""PostToolUse hook: check the C# file that Claude Code just wrote against the runtime cost rules. Never fails the session.

Codex and Gemini run no hook. Their user-wide instructions tell them to run the same checker,
as described in references/global-skill-routing.md.
"""
import json
import sys
from pathlib import Path

SCRIPTS = Path(__file__).resolve().parent
RULES = (SCRIPTS.parent / "references" / "unity-csharp-rules.md").as_posix()


def findings(path):
    # The hook runs via python -c. Load the checker beside this script, even in a linked plugin.
    sys.path.insert(0, str(SCRIPTS))
    import csharp_cost_rules
    import csharp_rule_guard
    try:
        result = csharp_rule_guard.check_path(path, "HEAD")
    except (ValueError, OSError):
        # Without Git or a first commit every line is new.
        result = csharp_rule_guard.check_path(path)
    return [item for item in result["violations"] if item["code"] in csharp_cost_rules.CODES]


def main():
    try:
        event = json.loads(sys.stdin.buffer.read() or b"{}")
        path = Path(str(event["tool_input"]["file_path"]))
        if path.suffix.lower() != ".cs" or not path.is_file():
            return
        found = findings(path.resolve())
        if not found:
            return
        rows = " ".join(f"Line {item['line']}, {item['code']}: {item['message']}" for item in found[:12])
        text = (f"{path.name} breaks the runtime cost rules in {RULES} under \"Runtime cost rules\". {rows} "
                "Fix every finding in the lines you wrote before you continue. If the work must run every frame, "
                "state its bound in the comment that section describes.")
        print(json.dumps({"decision": "block", "reason": text, "hookSpecificOutput": {"hookEventName": "PostToolUse"}}))
    except Exception:
        pass


if __name__ == "__main__":
    main()
