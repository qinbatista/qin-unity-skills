"""Codex, Claude Code and Gemini read one pack: the host reference, the links and the Claude hooks agree."""

import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import unittest


ROOT = Path(__file__).resolve().parents[4]
PACK = ROOT / "plugins/qin-unity-skills/skills"
CODE = PACK / "unity-code-skill"
LINKER = CODE / "scripts/host_link.py"
HOSTS = CODE / "references/ai-hosts.md"
LINK = re.compile(r"(?<!!)\[[^\]]*\]\(([^)\s]+)\)")
sys.path.insert(0, str(CODE / "scripts"))


def slug(title):
    return re.sub(r"[^\w -]", "", title.lower()).replace(" ", "-")


def run(*args, home, stdin=None, **env):
    environment = dict(os.environ, HOME=str(home), USERPROFILE=str(home), QIN_SKILLS_OFFLINE="1", **env)
    for name in ("CLAUDE_CONFIG_DIR", "CODEX_HOME", "CLAUDE_PROJECT_DIR"):
        if name not in env:
            environment.pop(name, None)
    return subprocess.run([sys.executable, "-B", *map(str, args)], capture_output=True, text=True, timeout=40,
                          input=stdin, env=environment)


class HostTextTests(unittest.TestCase):
    def test_every_entry_points_to_the_host_reference(self):
        entries = sorted(PACK.glob("unity-*-skill/SKILL.md"))
        self.assertEqual(len(entries), 16)
        for entry in entries:
            text = entry.read_text(encoding="utf-8")
            line = next((part for part in text.split("\n\n") if part.startswith("Codex, Claude Code and Gemini follow")), "")
            target = LINK.search(line)
            self.assertIsNotNone(target, entry)
            path, _, anchor = target[1].partition("#")
            self.assertEqual(((entry.parent / path).resolve(), anchor), (HOSTS.resolve(), "find-your-host"), entry)
            self.assertLess(text.index("**Project rules come first.**"), text.index(line), entry)

    def test_the_reference_names_three_hosts_and_resolves_its_links(self):
        text = HOSTS.read_text(encoding="utf-8")
        for row in (line for line in text.splitlines() if line.startswith("|")):
            self.assertIn(row.count("|"), (3, 5), row)
        self.assertIn("| The text says | Codex | Claude Code | Gemini in Antigravity |", text)
        for page in (HOSTS, CODE / "references/background-only.md", CODE / "references/unity-mcp.md",
                     CODE / "references/official-unity-skill.md"):
            for target in LINK.findall(page.read_text(encoding="utf-8")):
                if target.startswith(("http://", "https://")):
                    continue
                path, _, anchor = target.partition("#")
                file = (page.parent / path).resolve() if path else page
                self.assertTrue(file.is_file(), (page.name, target))
                if anchor and file.suffix == ".md":
                    headings = {slug(line.lstrip("#").strip()) for line in file.read_text(encoding="utf-8").splitlines()
                                if line.startswith("#")}
                    self.assertIn(anchor, headings, (page.name, target))

    def test_host_call_forms_open_the_same_menu(self):
        outputs = set()
        for name in ("ui", "unity-ui-skill", "$unity-ui-skill", "$qin-unity-skills:unity-ui-skill",
                     "/qin-unity-skills:unity-ui-skill", "qin-unity-skills:unity-ui-skill"):
            done = run(CODE / "scripts/read_topic.py", name, "#choose-an-operation", home=Path.home())
            self.assertEqual(done.returncode, 0, (name, done.stderr))
            outputs.add(done.stdout)
        self.assertEqual(len(outputs), 1)
        self.assertNotEqual(run(CODE / "scripts/read_topic.py", "/other:unity-missing-skill", home=Path.home()).returncode, 0)

    def test_cleanup_tool_follows_the_installed_general_pack(self):
        import unity_task_workspace
        tool = "workflow-skill/scripts/task_cache_cleanup.py"
        with tempfile.TemporaryDirectory() as home:
            home = Path(home).resolve()
            claude = home / ".claude/skills/qin-claude-skills/skills" / tool
            codex = home / ".agents/skills/qin-codex-skills" / tool
            saved = dict(os.environ)
            try:
                os.environ.update(HOME=str(home), USERPROFILE=str(home))
                os.environ.pop("CLAUDE_CONFIG_DIR", None)
                self.assertEqual(unity_task_workspace.workflow_cleanup_tool(), codex)
                claude.parent.mkdir(parents=True)
                claude.touch()
                self.assertEqual(unity_task_workspace.workflow_cleanup_tool(), claude)
                codex.parent.mkdir(parents=True)
                codex.touch()
                self.assertEqual(unity_task_workspace.workflow_cleanup_tool(), codex)
            finally:
                os.environ.clear()
                os.environ.update(saved)


class HostLinkTests(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.home = Path(temporary.name).resolve()
        self.group = self.home / ".agents/skills/qin-unity-skills"
        code = self.group / "unity-code-skill"
        for folder in ("scripts", "assets/claude/hooks", "assets/claude/agents"):
            (code / folder).mkdir(parents=True)
        (code / "SKILL.md").write_text("---\nname: unity-code-skill\ndescription: Test.\n---\n", encoding="utf-8")
        (self.group / "plugin.json").write_text(json.dumps({"name": "qin-unity-skills", "version": "9.9.9"}), encoding="utf-8")
        self.linker = code / "scripts/host_link.py"
        self.linker.write_bytes(LINKER.read_bytes())

    def link(self, *args, code=0):
        done = run(self.linker, *args, home=self.home)
        self.assertEqual(done.returncode, code, done.stdout + done.stderr)
        return (done.stdout + done.stderr).strip()

    def status(self):
        return json.loads(self.link("status"))

    def test_codex_needs_no_link_and_absent_hosts_are_reported(self):
        self.assertEqual({key: self.status()[key] for key in ("version", "codex", "claude", "gemini", "retired_copies")},
                         {"version": "9.9.9", "codex": "grouped", "claude": "not_installed", "gemini": "not_installed",
                          "retired_copies": []})
        self.assertIn("Start Claude Code once", self.link("link", "claude", code=1))
        self.assertIn("Start Antigravity once", self.link("link", "gemini", code=1))
        self.assertIn("Use status alone", self.link("link", code=2))

    def test_claude_reads_the_pack_in_place(self):
        (self.home / ".claude").mkdir()
        shell = self.home / ".claude/skills/qin-unity-skills"
        self.assertEqual(self.status()["claude"], "absent")
        for _ in range(2):
            self.assertEqual(self.link("link", "claude"), "linked")
        self.assertEqual(json.loads((shell / ".claude-plugin/plugin.json").read_text())["name"], "qin-unity-skills")
        self.assertEqual({part.name: part.resolve() for part in shell.iterdir() if part.is_symlink()},
                         {"skills": self.group, "hooks": self.group / "unity-code-skill/assets/claude/hooks",
                          "agents": self.group / "unity-code-skill/assets/claude/agents"})
        self.assertEqual(self.status()["claude"], "linked")
        self.assertEqual(self.link("unlink", "claude"), "unlinked")
        self.assertFalse(shell.exists())
        self.assertTrue((self.group / "unity-code-skill/SKILL.md").is_file())
        self.assertEqual(self.link("unlink", "claude"), "absent")

    def test_claude_link_leaves_a_folder_it_did_not_create(self):
        shell = self.home / ".claude/skills/qin-unity-skills"
        shell.mkdir(parents=True)
        (shell / "notes.md").write_text("mine", encoding="utf-8")
        for action in ("link", "unlink"):
            self.assertIn("did not create it", self.link(action, "claude", code=1))
        self.assertEqual((shell / "notes.md").read_text(encoding="utf-8"), "mine")

    def test_gemini_entry_is_added_once_and_other_entries_stay(self):
        config = self.home / ".gemini/config/skills.json"
        config.parent.mkdir(parents=True)
        self.assertEqual(self.status()["gemini"], "absent")
        config.write_text(json.dumps({"entries": [{"path": "~/other"}], "keep": 1}), encoding="utf-8")
        for _ in range(2):
            self.assertEqual(self.link("link", "gemini"), "linked")
        self.assertEqual(json.loads(config.read_text()), {"entries": [{"path": "~/other"}, {"path": "~/.agents/skills/qin-unity-skills"}],
                                                          "keep": 1})
        self.assertEqual(self.status()["gemini"], "linked")
        self.assertEqual(self.link("unlink", "gemini"), "unlinked")
        self.assertEqual(json.loads(config.read_text()), {"entries": [{"path": "~/other"}], "keep": 1})
        self.assertEqual(self.link("unlink", "gemini"), "absent")
        config.write_text("[]", encoding="utf-8")
        self.assertIn("entries list", self.link("link", "gemini", code=1))

    def test_retired_copies_are_listed(self):
        old = self.home / ".claude/skills/qin-claude-unity-skill"
        old.mkdir(parents=True)
        self.assertEqual(self.status()["retired_copies"], [str(old)])


class ClaudeHookTests(unittest.TestCase):
    def test_hooks_run_the_packaged_scripts_through_the_plugin_link(self):
        hooks = json.loads((CODE / "assets/claude/hooks/hooks.json").read_text(encoding="utf-8"))["hooks"]
        self.assertEqual(sorted(hooks), ["PreToolUse", "SessionStart"])
        with tempfile.TemporaryDirectory() as plugin:
            os.symlink(PACK, Path(plugin) / "skills", target_is_directory=True)
            for event, script, payload in (("SessionStart", "claude_session_start.py", {"source": "startup", "cwd": plugin}),
                                           ("PreToolUse", "claude_window_guard.py",
                                            {"tool_name": "Bash", "tool_input": {"command": "open -a Unity"}, "cwd": plugin})):
                command = hooks[event][0]["hooks"][0]["command"]
                self.assertIn("${CLAUDE_PLUGIN_ROOT}/skills/unity-code-skill/scripts/" + script, command)
                self.assertTrue((CODE / "scripts" / script).is_file())
                done = subprocess.run(command.replace("${CLAUDE_PLUGIN_ROOT}", plugin), shell=True, input=json.dumps(payload),
                                      capture_output=True, text=True, timeout=40)
                self.assertEqual((done.returncode, done.stderr), (0, ""), event)
                self.assertEqual(json.loads(done.stdout)["hookSpecificOutput"]["hookEventName"], event)
            missing = hooks["PreToolUse"][0]["hooks"][0]["command"].replace("${CLAUDE_PLUGIN_ROOT}", plugin + "/gone")
            done = subprocess.run(missing, shell=True, input="{}", capture_output=True, text=True, timeout=40)
            self.assertEqual((done.returncode, done.stdout, done.stderr), (0, "", ""))

    def test_session_start_adds_routing_and_project_facts(self):
        with tempfile.TemporaryDirectory() as project:
            project = Path(project).resolve()
            (project / "Assets").mkdir()
            (project / "ProjectSettings").mkdir()
            (project / "ProjectSettings/ProjectVersion.txt").write_text("m_EditorVersion: 6000.3.6f1\n", encoding="utf-8")
            for cwd, expected in ((project, True), (project.parent, False)):
                done = run(CODE / "scripts/claude_session_start.py", home=Path.home(),
                           stdin=json.dumps({"source": "startup", "cwd": str(cwd)}))
                self.assertEqual((done.returncode, done.stderr), (0, ""))
                context = json.loads(done.stdout)["hookSpecificOutput"]["additionalContext"]
                self.assertIn("qin-unity-skills:unity-*-skill", context)
                self.assertIn(str(CODE / "references/ai-hosts.md"), context)
                self.assertEqual("Unity project detected (Unity 6000.3.6f1)" in context, expected)
            self.assertEqual(run(CODE / "scripts/claude_session_start.py", home=Path.home(), stdin="not json").returncode, 0)

    def test_reviewer_agent_is_read_only(self):
        agent = (CODE / "assets/claude/agents/unity-runtime-reviewer.md").read_text(encoding="utf-8")
        self.assertIn("name: unity-runtime-reviewer", agent)
        self.assertIn("tools: Read, Grep, Glob, Bash", agent)


if __name__ == "__main__":
    unittest.main()
