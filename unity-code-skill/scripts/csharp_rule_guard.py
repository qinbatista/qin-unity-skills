#!/usr/bin/env python3
"""Report direct-code style and runtime cost findings in C# source."""

import argparse
import json
import re
import sys
from pathlib import Path


sys.path.insert(0, str(Path(__file__).resolve().parent))
from csharp_cost_rules import cost_violations, is_runtime
from qin_rule_guard_common import deduplicate_violations, filter_violations, git_added_lines, run_git, violation


CSHARP_DISCARD_ASSIGNMENT = re.compile(r"^[ \t]*_\s*=(?![=>])", re.MULTILINE)
CSHARP_TUPLE_DISCARD = re.compile(r"\([^\n)]*\b_\b[^\n)]*\)\s*=(?![=>])", re.MULTILINE)
CSHARP_OBVIOUS_VAR = re.compile(r"^[ \t]*var\s+[A-Za-z_]\w*\s*=\s*new\s+[A-Za-z_]", re.MULTILINE)
CSHARP_VERTICAL_CALL_START = re.compile(r"^(?:(?:return|await)\s+)?(?:[A-Za-z_]\w*\.)*[A-Za-z_]\w*(?:<[^<>]+>)?\s*\($")
CSHARP_EXPRESSION_METHOD = re.compile(r"^[ \t]*(?:(?:public|private|protected|internal|static|virtual|override|sealed|async|new|partial)\s+)*(?:[A-Za-z_]\w*(?:[.<>,?\[\]]+)?)\s+(?P<name>[A-Za-z_]\w*)\s*\((?P<parameters>[^)]*)\)\s*=>\s*(?P<callee>[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*)\s*\((?P<arguments>[^)]*)\)\s*;[ \t]*$", re.MULTILINE)
CSHARP_BLOCK_METHOD = re.compile(r"^[ \t]*(?:(?:public|private|protected|internal|static|virtual|override|sealed|async|new|partial)\s+)*(?:[A-Za-z_]\w*(?:[.<>,?\[\]]+)?)\s+(?P<name>[A-Za-z_]\w*)\s*\((?P<parameters>[^)]*)\)\s*\{\s*(?:return\s+)?(?P<callee>[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*)\s*\((?P<arguments>[^)]*)\)\s*;\s*\}[ \t]*$", re.MULTILINE)
CSHARP_PREFS_WRITE = re.compile(r"\bPlayerPrefs\s*\.\s*Set(?:Int|Float|String)\s*\(")
CSHARP_PARAMETER = re.compile(r"(?:(?P<modifier>in|ref|out)\s+|params\s+)?[^\s,=]+\s+(?P<name>@?[A-Za-z_]\w*)\s*(?:=.*)?", re.DOTALL)
CSHARP_NON_CODE = re.compile(
    r'//[^\r\n]*|/\*[\s\S]*?(?:\*/|\Z)|'
    r'\$*(?P<raw_delimiter>"{3,})[\s\S]*?(?P=raw_delimiter)|'
    r'(?:\$@|@\$|@)"(?:[^"]|"")*"|'
    r'\$?"(?:[^"\\\r\n]|\\[^\r\n])*"|'
    r"'(?:[^'\\\r\n]|\\[^\r\n])*'"
)


def has_gate(lines, line_number, name):
    start = max(0, line_number - 3)
    return any(re.search(rf"^\s*//\s*code-gate:\s*{name}=\s*\S", line) for line in lines[start:line_number])


def has_semantic_boundary(lines, line_number):
    return has_gate(lines, line_number, "semantic-boundary")


def save_violations(text, code):
    """A saved value belongs to an SODataController property unless the project already owns it elsewhere."""
    lines = text.splitlines()
    message = ("Save this value through an SODataController property. If the project already keeps it in PlayerPrefs, "
               "name that owner in a comment above the call: // code-gate: save-owner=<owner>.")
    numbers = (text.count("\n", 0, match.start()) + 1 for match in CSHARP_PREFS_WRITE.finditer(code))
    return [violation("direct-save", number, message) for number in numbers if not has_gate(lines, number, "save-owner")]


def forwards_arguments(parameters, arguments):
    declared = parameters.split(",") if parameters.strip() else []
    passed = arguments.split(",") if arguments.strip() else []
    if len(declared) != len(passed):
        return False
    for declaration, argument in zip(declared, passed):
        parameter = CSHARP_PARAMETER.fullmatch(declaration.strip())
        if parameter is None:
            return False
        modifier = parameter.group("modifier")
        expected = f"{modifier} {parameter['name']}" if modifier else parameter["name"]
        if " ".join(argument.split()) != expected:
            return False
    return True


def blank_literals(text):
    return CSHARP_NON_CODE.sub(lambda token: re.sub(r"[^\r\n]", " ", token.group()), text)


def csharp_violations(text):
    lines = text.splitlines()
    code = blank_literals(text)
    code_lines = code.splitlines()
    violations = []
    for pattern, identifier, message in ((CSHARP_DISCARD_ASSIGNMENT, "discard-assignment", "Do not hide a produced value or Task in _."), (CSHARP_TUPLE_DISCARD, "discard-binding", "Do not suppress a tuple member with _."), (CSHARP_OBVIOUS_VAR, "obvious-var", "Use the explicit concrete type when object creation already names it.")):
        for match in pattern.finditer(code):
            violations.append(violation(identifier, text.count("\n", 0, match.start()) + 1, message))
    for pattern in (CSHARP_EXPRESSION_METHOD, CSHARP_BLOCK_METHOD):
        for match in pattern.finditer(code):
            line_number = text.count("\n", 0, match.start()) + 1
            end_line = line_number + match.group().count("\n")
            arguments = text[match.start("arguments"):match.end("arguments")]
            if not forwards_arguments(match.group("parameters"), arguments):
                continue
            name = match.group("name")
            if match.group("callee") in (name, f"this.{name}"):
                violations.append(violation("self-recursion", line_number, "A method whose only action calls itself has no visible base case or progress.", end_line))
            elif not has_semantic_boundary(lines, line_number):
                violations.append(violation("pass-through-wrapper", line_number, "Call the real owner directly or mark the actual semantic boundary.", end_line))
    for line_number, line in enumerate(code_lines, start=1):
        stripped = line.strip()
        if not stripped.endswith("(") or not (any(marker in line for marker in ("=", "return ", "new ", ".")) or CSHARP_VERTICAL_CALL_START.fullmatch(stripped)):
            continue
        closing_line = next((index for index in range(line_number, min(len(code_lines), line_number + 20)) if code_lines[index].strip().endswith((");", "),"))), None)
        if closing_line is None:
            continue
        compact = " ".join(part.strip() for part in lines[line_number - 1:closing_line + 1])
        if len(compact) <= 240:
            violations.append(violation("avoidable-vertical-call", line_number, "This complete call or construction fits clearly on one physical line.", closing_line + 1))
    return violations


def check_path(path, diff_from=None, fallback_encoding=None):
    raw = path.read_bytes()
    encoding = "utf-8-sig"
    try:
        text = raw.decode(encoding)
    except UnicodeDecodeError:
        encoding = fallback_encoding
        try:
            text = raw.decode(encoding) if encoding and not raw.startswith(b"\xef\xbb\xbf") else None
            if text is not None and text.encode(encoding) != raw:
                text = None
        except UnicodeError:
            text = None
    if text is None or "\0" in text:
        message = "Cannot read this file losslessly. Verify its encoding before using --fallback-encoding."
        return {"path": path.as_posix(), "status": "fail", "violations": [violation("source-encoding", 1, message)]}

    # Match the universal newline handling of reading in text mode.
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    # The shared untracked-file fallback reads UTF-8. Every line of an untracked legacy file is new.
    untracked = diff_from and encoding != "utf-8-sig" and run_git(
        path.parent, "ls-files", "--error-unmatch", "--", path.name).returncode == 1
    included_lines = git_added_lines(path, diff_from) if diff_from and not untracked else None
    code = blank_literals(text)
    found = csharp_violations(text) + (cost_violations(text, code) + save_violations(text, code) if is_runtime(path, text) else [])
    violations = filter_violations(deduplicate_violations(found), included_lines)
    result = {"path": path.as_posix(), "status": "pass" if not violations else "fail", "violations": violations}
    if encoding != "utf-8-sig":
        result["fallback_encoding"] = encoding
    return result


def parse_args(argv=None):
    parser = argparse.ArgumentParser(description="Check C# source for style and runtime cost rule violations.")
    parser.add_argument("--diff-from", help="Report only violations intersecting lines added since this Git reference.")
    parser.add_argument("--fallback-encoding", choices=("gb18030", "big5", "shift_jis", "cp949", "cp1252"),
                        help="Use a verified legacy encoding only when strict UTF-8 decoding fails.")
    parser.add_argument("paths", nargs="+", type=Path)
    args = parser.parse_args(argv)
    for path in args.paths:
        if path.suffix.lower() != ".cs":
            parser.error(f"Expected a .cs file: {path}")
    return args


def main(argv=None):
    args = parse_args(argv)
    results = [check_path(path.resolve(), args.diff_from, args.fallback_encoding) for path in args.paths]
    payload = {"schema_version": 1, "status": "pass" if all(result["status"] == "pass" for result in results) else "fail", "results": results}
    print(json.dumps(payload, ensure_ascii=False, separators=(",", ":")))
    return 0 if payload["status"] == "pass" else 1


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    raise SystemExit(main())
