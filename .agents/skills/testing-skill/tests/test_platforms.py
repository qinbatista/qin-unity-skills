"""Every shipped Skill, script and hook runs on Windows, macOS and Linux as well as in every AI host."""
import ast
import json
import re
import subprocess
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[4]
CODE = ROOT / "unity-code-skill"
ONE_SYSTEM_MODULES = {"_winapi", "fcntl", "grp", "msvcrt", "posix", "pty", "pwd", "resource", "syslog", "termios", "winreg", "winsound"}
ONE_SYSTEM_CALLS = {"fork", "getegid", "geteuid", "getgid", "getpgid", "getuid", "killpg", "mkfifo", "setpgid", "setsid", "startfile"}
SHELL_FILES = {".bash", ".bat", ".cmd", ".ps1", ".sh", ".zsh"}
SYSTEM_TEST = re.compile(r"\bos\.name\b|\bsys\.platform\b|\bplatform\.system\b|\bhasattr\(os\b")
PYTHON_COMMAND = re.compile(r"\bpython3? -[A-Z]")
WINDOWS_COMMAND = re.compile(r"\bpy -3\b")
TEXT_MODE = re.compile(r"[rwax]\+?t?\+?")


def tracked(*patterns):
    listed = subprocess.run(["git", "-C", str(ROOT), "ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", *patterns],
                            capture_output=True, timeout=40)
    if listed.returncode:
        raise unittest.SkipTest("The scan reads the files of a Git checkout")
    return [ROOT / name for name in listed.stdout.decode("utf-8").split("\0") if name and (ROOT / name).is_file()]


def one_system_code(source):
    """Name each line that stops or misreads text on another operating system."""
    tree = ast.parse(source)
    utf8_output = "stdout.reconfigure(" in source
    guarded = set()
    for node in ast.walk(tree):
        # A branch, a caught import or a function that tests the system may use that system's own names.
        if isinstance(node, (ast.If, ast.IfExp, ast.Try, ast.FunctionDef)):
            text = ast.get_source_segment(source, node) or ""
            handler = isinstance(node, ast.Try) and any("ImportError" in ast.dump(item) for item in node.handlers)
            if handler or SYSTEM_TEST.search(text):
                guarded.update(range(node.lineno, node.end_lineno + 1))
    found = []
    for node in ast.walk(tree):
        line = getattr(node, "lineno", 0)
        if isinstance(node, (ast.Import, ast.ImportFrom)) and line not in guarded:
            names = [item.name for item in node.names] if isinstance(node, ast.Import) else [node.module or ""]
            found += [f"{line}: import {name}" for name in names if name.split(".")[0] in ONE_SYSTEM_MODULES]
        if not isinstance(node, ast.Call):
            continue
        keywords = {item.arg: item.value for item in node.keywords}
        attribute = node.func.attr if isinstance(node.func, ast.Attribute) else None
        name = attribute or getattr(node.func, "id", None)
        owner = getattr(getattr(node.func, "value", None), "id", None)
        if attribute in ONE_SYSTEM_CALLS and owner == "os" and line not in guarded:
            found.append(f"{line}: os.{attribute}")
        if getattr(keywords.get("shell"), "value", None) is True and line not in guarded:
            found.append(f"{line}: shell=True")
        if name == "print" and not utf8_output and "arg='ensure_ascii'" in ast.dump(node):
            found.append(f"{line}: print of raw Unicode without stdout.reconfigure")
        if attribute == "read" and getattr(getattr(node.func, "value", None), "attr", None) == "stdin":
            found.append(f"{line}: stdin.read without buffer")
        if "encoding" not in keywords and any(getattr(keywords.get(key), "value", None) is True for key in ("text", "universal_newlines")):
            found.append(f"{line}: child text without encoding")
        if None in keywords or "encoding" in keywords:
            continue
        mode = keywords.get("mode") or (node.args[1] if attribute is None and len(node.args) > 1 else node.args[0] if attribute and node.args else None)
        mode = "r" if mode is None else getattr(mode, "value", None)
        text_file = isinstance(mode, str) and TEXT_MODE.fullmatch(mode)
        if ((attribute == "read_text" and not node.args) or (attribute == "write_text" and len(node.args) == 1)
                or (name == "open" and text_file and (attribute is None or not node.args or len(mode) < 4 and owner != "os"))):
            found.append(f"{line}: {name} without encoding")
    return found


class PlatformTests(unittest.TestCase):
    def test_the_scan_finds_code_that_runs_on_one_system(self):
        for source in ("import fcntl", "import os\nos.killpg(1, 9)", "import subprocess\nsubprocess.run('ls', shell=True)",
                       "from pathlib import Path\nPath('a').read_text()", "from pathlib import Path\nPath('a').write_text('é')",
                       "import subprocess\nsubprocess.run(['a'], text=True)", "import sys\nsys.stdin.read()",
                       "import json\nprint(json.dumps('é', ensure_ascii=False))", "open('a')", "open('a', 'w')", "from pathlib import Path\nPath('a').open('a')"):
            with self.subTest(source):
                self.assertTrue(one_system_code(source))
        for source in ("try:\n    import fcntl\nexcept ImportError:\n    fcntl = None", "import os\nif os.name != 'nt':\n    os.killpg(1, 9)",
                       "import subprocess\nsubprocess.run(['a'], encoding='utf-8')", "import sys\nsys.stdin.buffer.read()",
                       "import json, sys\nsys.stdout.reconfigure(encoding='utf-8')\nprint(json.dumps('é', ensure_ascii=False))",
                       "from pathlib import Path\nPath('a').read_text(encoding='utf-8')", "open('a', 'rb')", "import webbrowser\nwebbrowser.open('https://a.b')",
                       "from pathlib import Path\nPath('a').write_text('é', encoding='utf-8')", "import zipfile\nzipfile.ZipFile('a').open('b.txt')"):
            with self.subTest(source):
                self.assertEqual(one_system_code(source), [])

    def test_shipped_scripts_and_their_tools_run_on_every_system(self):
        found = []
        for path in tracked("*.py"):
            if path.relative_to(ROOT).parts[0] in ("plugins", "examples"):
                continue
            found += [f"{path.relative_to(ROOT).as_posix()}:{item}" for item in one_system_code(path.read_text(encoding="utf-8"))]
        self.assertEqual(found, [], "Follow ai-hosts.md#support-every-operating-system")

    def test_shell_files_have_one_python_entry(self):
        shipped = [path.relative_to(ROOT).as_posix() for path in tracked("unity-*-skill/*") if path.suffix.lower() in SHELL_FILES]
        self.assertEqual(shipped, [], "Ship one Python entry point. A shell file runs on one family of systems")

    def test_pages_with_python_commands_say_how_to_run_them_on_windows(self):
        missing = []
        for path in tracked("unity-*-skill/*.md"):
            text = path.read_text(encoding="utf-8")
            if PYTHON_COMMAND.search(text) and not WINDOWS_COMMAND.search(text) and "ai-hosts.md" not in text:
                missing.append(path.relative_to(ROOT).as_posix())
        self.assertEqual(missing, [])

    def test_file_names_work_on_windows(self):
        """Windows rejects these characters and names, and treats names that differ only by case as one file."""
        reserved = re.compile(r'[<>:"|?*\\]|[ .]$|^(con|prn|aux|nul|com\d|lpt\d)(\.|$)', re.I)
        names = [path.relative_to(ROOT).as_posix() for path in tracked("unity-*-skill/*", "install_skill_pack.py")]
        self.assertEqual([name for name in names if any(reserved.search(part) for part in name.split("/"))], [])
        self.assertEqual(len({name.casefold() for name in names}), len(names))

    def test_the_rule_is_linked_where_work_starts(self):
        rule = "ai-hosts.md#support-every-operating-system"
        self.assertIn("\n## Support every operating system\n", (CODE / "references/ai-hosts.md").read_text(encoding="utf-8"))
        for page in (ROOT / "AGENTS.md", CODE / "references/contributing.md"):
            self.assertIn(rule, page.read_text(encoding="utf-8"), page)
        workflow = (ROOT / ".github/workflows/publish-plugin.yml").read_text(encoding="utf-8")
        for system in ("ubuntu-latest", "windows-latest", "macos-latest"):
            self.assertIn(system, workflow)


if __name__ == "__main__":
    unittest.main()
