"""Claude Code's window guard refuses every visible Unity launch and leaves background work and reading alone."""
import json
import os
import re
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

CODE = Path(__file__).resolve().parents[4] / "plugins/qin-unity-skills/skills/unity-code-skill"

EDITOR = "/Applications/Unity/Hub/Editor/6000.3.6f1/Unity.app/Contents/MacOS/Unity"
WINDOW_CODE = 'PlayModeWindow.SetCustomRenderingResolution(1920, 1080, "x");'

VISIBLE = (
    f'{EDITOR} -projectPath "$R/wt" -executeMethod TaskDriver.Start -logFile "$R/editor.log"',
    f"{EDITOR} -projectPath p -executeMethod A.B >/dev/null 2>&1 &",
    f"cd /tmp && OUT=x perl -e 'alarm 9; exec @ARGV' {EDITOR} -projectPath p -executeMethod A.B",
    f'U={EDITOR}\n"$U" -projectPath p -runTests',
    '$U -projectPath p -executeMethod A.B',
    f'python3 tool.py exec --run r -- {EDITOR} \\\n  -projectPath p -executeMethod A.B',
    f"cat > run.sh <<'E'\n#!/bin/zsh\n{EDITOR} -projectPath p -executeMethod A.B\nE\nzsh run.sh",
    f"python3 - <<'E'\nimport subprocess\nsubprocess.run(['{EDITOR}', '-projectPath', 'p'])\nE",
    f"zsh -c '{EDITOR} -projectPath p'",
    f"echo $({EDITOR} -projectPath p)",
    "open -n -j -g -a /Applications/Unity/Hub/Editor/6000.3.6f1/Unity.app --args -projectPath p",
    "open -a 'Unity Hub'", "open -a Simulator", "open Game/Assets/Main.unity", "open -b com.unity3d.UnityEditor5.x",
    "unity open Game", "unity projects open Game --non-interactive", "unity recompile --focus", "unity build run",
    "python3 -B x/unity_cli_daily.py open Game", "unity auth login",
    "osascript -e 'tell application \"Unity\" to activate'",
    "osascript <<'E'\ntell application \"Simulator\" to activate\nE",
    "emulator -avd Pixel_9",
    f"cat > Probe.cs <<'E'\n{WINDOW_CODE}\nE",
)
BACKGROUND = (
    f"{EDITOR} -batchmode -projectPath p -executeMethod A.B -logFile l",
    f"U={EDITOR}; $U -batchmode -nographics -quit -projectPath p",
    f"{EDITOR} -version",
    "unity run Game --non-interactive -- -executeMethod A.B", "unity test Game --mode PlayMode", "unity open Game --batchmode",
    f"unity build Game --target WebGL -e {EDITOR} --execute-method A.B", "unity open --help", "unity recompile Game",
    "python3 -B w.py exec --project p --run r -- python3 -B unity_cli_daily.py test r --mode EditMode",
    "python3 -B unity_cli_daily.py run r -- -executeMethod A.B",
    "emulator -avd Pixel_9 -no-window", "xcrun simctl boot x", "auth login",
    f"grep -rn 'unity open' . | head; ps ax | grep '{EDITOR} -projectPath'", f"pkill -f '{EDITOR} -projectPath p'",
    f"for U in {EDITOR}; do ls $U; done",
    "git commit -m \"$(cat <<'E'\nStop using unity open; Unity.app/Contents/MacOS/Unity -projectPath p\nE\n)\"",
    f"cat > notes.md <<'E'\n{EDITOR} -projectPath p opens a window\nE",
    "open report.html", "open https://example.com", "# unity open Game\nls",
    f"cat > Probe.cs <<'E'\n// {WINDOW_CODE}\nE",
)


class WindowGuardTests(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name).resolve()
        self.environment = os.environ.copy()
        self.environment.pop("U", None)  # The unresolved $U case must not inherit the caller's path.

    def reason(self, tool="Bash", text=None, **data):
        event = text or json.dumps({"tool_name": tool, "tool_input": data, "cwd": str(self.root)})
        done = subprocess.run([sys.executable, "-B", str(CODE / "scripts/claude_window_guard.py")], input=event, encoding="utf-8",
                              env=self.environment, capture_output=True, timeout=30)
        self.assertEqual((done.returncode, done.stderr), (0, ""))
        if not done.stdout:
            return None
        output = json.loads(done.stdout)["hookSpecificOutput"]
        self.assertEqual((output["hookEventName"], output["permissionDecision"]), ("PreToolUse", "deny"))
        return output["permissionDecisionReason"]

    def test_refuses_visible_launches_and_names_the_guide(self):
        for command in VISIBLE:
            with self.subTest(command):
                self.assertIn("background-only.md", self.reason(command=command) or "allowed")
        self.assertTrue((CODE / "references/background-only.md").is_file())

    def test_guide_keeps_the_batch_flag_off_cli_commands(self):
        """Unity CLI manages this flag. `run` and `test` reject a forwarded copy before the Editor starts."""
        guide = (CODE / "references/background-only.md").read_text(encoding="utf-8")
        rule = next(line for line in guide.splitlines() if "`-batchmode` literally" in line)
        for command in ("run", "test", "build"):
            self.assertIn(f"`unity {command}`", rule)
        for command in re.findall(r"`(unity (?:run|test|build) [^`]*)`", guide):
            self.assertNotIn("-batchmode", command)

    def test_allows_background_work_and_reading(self):
        for command in BACKGROUND:
            with self.subTest(command):
                self.assertIsNone(self.reason(command=command))

    def test_reads_the_script_that_a_command_runs(self):
        script = self.root / "run.sh"
        for text, visible in ((f"{EDITOR} -projectPath p\n", True), (f"{EDITOR} -batchmode -projectPath p\n", False)):
            script.write_text(text, encoding="utf-8")
            for command in ("./run.sh", "zsh run.sh 3", f"cd {self.root.as_posix()} && bash {script.as_posix()}"):
                self.assertEqual(bool(self.reason(command=command)), visible, command)
        (self.root / "play.py").write_text(f"import subprocess\nsubprocess.Popen(['{EDITOR}', '-projectPath', 'p'])\n", encoding="utf-8")
        self.assertTrue(self.reason(command="python3 -B play.py"))

    def test_recognizes_a_built_player(self):
        data = self.root / "Game.app/Contents/Resources/Data"
        data.mkdir(parents=True)
        (data / "boot.config").touch()
        self.assertTrue(self.reason(command="open Game.app"))
        self.assertTrue(self.reason(command="Game.app/Contents/MacOS/Game -logFile l"))
        self.assertIsNone(self.reason(command="Game.app/Contents/MacOS/Game -batchmode -logFile l"))
        self.assertIsNone(self.reason(command="Other.app/Contents/MacOS/Other --version"))

    def test_recognizes_windows_launches(self):
        """Windows paths and PowerShell reach the same decisions on every system."""
        unity = r"C:\Program Files\Unity\Hub\Editor\6000.3.6f1\Editor\Unity.exe"
        hub = r"C:\Program Files\Unity Hub\Unity Hub.exe"
        for tool, command, visible in (
                ("Bash", f'"{unity}" -projectPath p', True), ("Bash", f'"{unity}" -batchmode -projectPath p', False),
                ("Bash", f'"{hub}"', True), ("Bash", "unity.exe open Game", True), ("Bash", "unity.exe test Game", False),
                ("Bash", f'cmd.exe /c start "" "{unity}" -projectPath p', True), ("Bash", f'ls "{unity}"', False),
                ("PowerShell", f'& "{unity}" -projectPath p', True), ("PowerShell", f'& "{unity}" -batchmode -projectPath p', False),
                ("PowerShell", f'Start-Process "{unity}"', True), ("PowerShell", f'Start-Process "{hub}"', True),
                ("PowerShell", f'Start-Process "{unity}" -ArgumentList "-batchmode -projectPath p"', False),
                ("PowerShell", "Get-ChildItem C:\\Game\\Unity", False)):
            with self.subTest(tool=tool, command=command):
                self.assertEqual(bool(self.reason(tool, command=command)), visible)
        (self.root / "play.py").write_text(f"import subprocess\nsubprocess.Popen([r'{unity}', '-projectPath', 'p'])\n", encoding="utf-8")
        self.assertTrue(self.reason(command="py -3 -B play.py"))
        self.assertTrue(self.reason("Write", file_path=r"D:\Game\Cache\temp-x\Assets\Probe.cs", content=WINDOW_CODE))
        self.assertIsNone(self.reason("Write", file_path=r"D:\Game\Assets\Editor\Tool.cs", content=WINDOW_CODE))

    def test_checks_other_tools(self):
        run = self.root / "Cache/temp-x/receiver/Assets/Probe.cs"
        self.assertTrue(self.reason("Write", file_path=str(run), content=WINDOW_CODE))
        self.assertTrue(self.reason("Edit", file_path=str(run), new_string=WINDOW_CODE))
        self.assertIsNone(self.reason("Write", file_path="/Game/Assets/Editor/Tool.cs", content=WINDOW_CODE))
        self.assertTrue(self.reason("mcp__terminal__run_in_terminal", command="unity open Game"))
        self.assertTrue(self.reason("mcp__computer-use__open_application", app="Unity Hub"))
        self.assertIsNone(self.reason("mcp__computer-use__open_application", app="Notes"))

    def test_survives_bad_input(self):
        for text in ("not json", "[]", "{}", '{"tool_name": "Bash", "tool_input": {"command": "unity \'"}}'):
            self.assertIsNone(self.reason(text=text))


if __name__ == "__main__":
    unittest.main()
