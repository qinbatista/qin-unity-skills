"""Codex, Claude Code and Gemini read one pack: the host reference, the links and the Claude hooks agree."""

import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import unittest
from unittest import mock


ROOT = Path(__file__).resolve().parents[4]
PACK = ROOT / "plugins/qin-unity-skills/skills"
CODE = PACK / "unity-code-skill"
LINKER = CODE / "scripts/host_link.py"
HOSTS = CODE / "references/ai-hosts.md"
ROUTING = CODE / "references/global-skill-routing.md"
GEMINI_RUN = ROOT / ".agents/skills/testing-skill/scripts/gemini_run.py"
BLOCK = "<!-- qin-unity-skills routing"
LINK = re.compile(r"(?<!!)\[[^\]]*\]\(([^)\s]+)\)")
TEXT = {".md", ".py", ".json", ".yml", ".yaml", ".toml", ".txt", ".cs", ".mjs", ".cjs", ".sh", ".ps1"}
sys.path.insert(0, str(CODE / "scripts"))


def slug(title):
    return re.sub(r"[^\w -]", "", title.lower()).replace(" ", "-")


def run(*args, home, stdin=None, **env):
    environment = {**os.environ, "HOME": str(home), "USERPROFILE": str(home), "QIN_SKILLS_OFFLINE": "1", **env}
    for name in ("CLAUDE_CONFIG_DIR", "CODEX_HOME", "CLAUDE_PROJECT_DIR"):
        if name not in env:
            environment.pop(name, None)
    return subprocess.run([sys.executable, "-B", *map(str, args)], capture_output=True, encoding="utf-8", timeout=40,
                          input=stdin, env=environment)


class HostTextTests(unittest.TestCase):
    def test_every_entry_points_to_the_host_reference(self):
        entries = sorted(PACK.glob("unity-*-skill/SKILL.md"))
        released = json.loads((PACK.parent / "skills.json").read_text(encoding="utf-8"))
        self.assertCountEqual([entry.parent.name for entry in entries], released)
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

    def test_the_pack_names_no_other_skill_pack(self):
        """The pack is independent: its installer, updater, publisher and cleanup are its own."""
        other = ("qin-" + "codex-skills", "general Qin " + "pack", "qin-" + "claude-skills", "qin-" + "gemini-skills")
        listed = subprocess.run(["git", "-C", str(ROOT), "ls-files", "-z"], capture_output=True, timeout=40)
        if listed.returncode:
            self.skipTest("The scan reads the tracked files of a Git checkout")
        named = []
        for name in listed.stdout.decode("utf-8").split("\0"):
            path = ROOT / name
            if not name or path.suffix.lower() not in TEXT or not path.is_file():
                continue
            text = path.read_text(encoding="utf-8", errors="ignore")
            named += [f"{name}: {word}" for word in other if word in text]
        self.assertEqual(named, [])
        for script in ("skill_pack_update.py", "host_link.py", "unity_task_workspace.py", "hidden_process.py"):
            self.assertTrue((CODE / "scripts" / script).is_file(), script)
        self.assertTrue((ROOT / "install_skill_pack.py").is_file())
        self.assertTrue((ROOT / ".github/actions/publish-plugin/publish.py").is_file())
        workflow = (ROOT / ".github/workflows/publish-plugin.yml").read_text(encoding="utf-8")
        self.assertIn("uses: ./.github/actions/publish-plugin", workflow)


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
        (code / "references").mkdir()
        (code / "references/global-skill-routing.md").write_bytes(ROUTING.read_bytes())
        (code / "assets/claude/hooks/hooks.json").write_bytes((CODE / "assets/claude/hooks/hooks.json").read_bytes())

    def link(self, *args, code=0):
        done = run(self.linker, *args, home=self.home)
        self.assertEqual(done.returncode, code, done.stdout + done.stderr)
        return (done.stdout + done.stderr).strip()

    def status(self):
        return json.loads(self.link("status"))

    def auto(self, code=0):
        return json.loads(self.link("auto", code=code))

    def hosts(self, *names):
        for name in names:
            (self.home / {"claude": ".claude", "gemini": ".gemini/config", "codex": ".codex"}[name]).mkdir(parents=True)

    def test_codex_needs_no_link_and_absent_hosts_are_reported(self):
        self.assertEqual({key: self.status()[key] for key in ("version", "codex", "claude", "gemini", "retired_copies")},
                         {"version": "9.9.9", "codex": "grouped", "claude": "not_installed", "gemini": "not_installed",
                          "retired_copies": []})
        self.assertIn("Start Claude Code once", self.link("link", "claude", code=1))
        self.assertIn("Start Antigravity once", self.link("link", "gemini", code=1))
        self.assertIn("Use auto or status alone", self.link("link", code=2))

    def test_claude_reads_the_pack_in_place(self):
        (self.home / ".claude").mkdir()
        shell = self.home / ".claude/skills/qin-unity-skills"
        self.assertEqual(self.status()["claude"], "absent")
        for _ in range(2):
            self.assertEqual(self.link("link", "claude"), "linked")
        self.assertEqual(json.loads((shell / ".claude-plugin/plugin.json").read_text(encoding="utf-8"))["name"], "qin-unity-skills")
        parts = {"skills": self.group, "hooks": self.group / "unity-code-skill/assets/claude/hooks",
                 "agents": self.group / "unity-code-skill/assets/claude/agents"}
        if os.name == "nt":
            del parts["hooks"]  # Windows gets its own hooks.json. The next cases check it.
        self.assertEqual({name: (shell / name).resolve() for name in parts}, parts)
        self.assertEqual(self.status()["claude"], "linked")
        self.assertEqual(self.link("unlink", "claude"), "unlinked")
        self.assertFalse(shell.exists())
        self.assertTrue((self.group / "unity-code-skill/SKILL.md").is_file())
        self.assertEqual(self.link("unlink", "claude"), "absent")

    def test_windows_hooks_start_python_without_a_shell(self):
        """Run the Windows setup on every system, then start its hooks the way Claude Code does."""
        import host_link
        shell = self.home / ".claude/skills/qin-unity-skills"
        hooks = shell / "hooks/hooks.json"
        (self.home / ".claude").mkdir()
        with mock.patch.object(host_link, "WINDOWS", True), mock.patch.dict(os.environ, CLAUDE_CONFIG_DIR=str(self.home / ".claude")):
            self.assertEqual(host_link.link_claude(self.group), "linked")
            self.assertTrue(host_link.claude_linked(shell, self.group))
            source = self.home / "Radar.cs"
            source.write_text("class Radar\n{\n    void Update() { foreach (Enemy enemy in _all) enemy.Tick(); }\n}\n", encoding="utf-8")
            for event, script in (("SessionStart", "claude_session_start.py"), ("PreToolUse", "claude_window_guard.py"),
                                  ("PostToolUse", "claude_csharp_check.py")):
                hook = json.loads(hooks.read_text(encoding="utf-8"))["hooks"][event][0]["hooks"][0]
                self.assertEqual((hook["command"], hook["args"][:2]), (sys.executable, ["-B", "-c"]))
                self.assertTrue(hook["args"][-1].endswith("/scripts/" + script))
                arguments = [item.replace("${CLAUDE_PLUGIN_ROOT}", PACK.parent.as_posix()) for item in hook["args"]]
                payload = {"source": "startup", "cwd": str(self.home), "tool_name": "Bash",
                           "tool_input": {"command": "unity open Game", "file_path": str(source)}}
                done = subprocess.run([hook["command"], *arguments], input=json.dumps(payload), capture_output=True, encoding="utf-8", timeout=40)
                self.assertEqual((done.returncode, done.stderr), (0, ""), event)
                self.assertEqual(json.loads(done.stdout)["hookSpecificOutput"]["hookEventName"], event)
            packaged = self.group / "unity-code-skill/assets/claude/hooks/hooks.json"
            packaged.write_text(packaged.read_text(encoding="utf-8").replace('"timeout": 10', '"timeout": 11'), encoding="utf-8")
            self.assertFalse(host_link.claude_linked(shell, self.group), "An updated pack refreshes the written hooks")
            self.assertEqual(host_link.link_claude(self.group), "linked")
            self.assertTrue(host_link.claude_linked(shell, self.group))
            hooks.write_text(hooks.read_text(encoding="utf-8").replace(json.dumps(sys.executable), '"gone.exe"'), encoding="utf-8")
            self.assertFalse(host_link.claude_linked(shell, self.group), "A removed Python is replaced")
            self.assertEqual(host_link.link_claude(self.group), "linked")
            self.assertEqual(host_link.link_claude(self.group, remove=True), "unlinked")
        self.assertFalse(shell.exists())
        self.assertTrue(packaged.is_file())

    @unittest.skipUnless(os.name == "nt", "Junctions exist on Windows only")
    def test_windows_without_link_rights_uses_junctions(self):
        import host_link
        shell = self.home / ".claude/skills/qin-unity-skills"
        (self.home / ".claude").mkdir()
        with mock.patch.dict(os.environ, CLAUDE_CONFIG_DIR=str(self.home / ".claude")), \
                mock.patch.object(Path, "symlink_to", side_effect=OSError("A required privilege is not held by the client")):
            self.assertEqual(host_link.link_claude(self.group), "linked")
            self.assertFalse((shell / "skills").is_symlink())
            self.assertTrue(host_link.claude_linked(shell, self.group))
            self.assertTrue((shell / "skills/unity-code-skill/SKILL.md").is_file())
            self.assertEqual(host_link.link_claude(self.group), "linked")
            self.assertEqual(host_link.link_claude(self.group, remove=True), "unlinked")
        self.assertTrue((self.group / "unity-code-skill/SKILL.md").is_file(), "Removing a junction keeps the pack")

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
        self.assertEqual(json.loads(config.read_text(encoding="utf-8")), {"entries": [{"path": "~/other"}, {"path": "~/.agents/skills/qin-unity-skills"}],
                                                          "keep": 1})
        self.assertEqual(self.status()["gemini"], "linked")
        self.assertEqual(self.link("unlink", "gemini"), "unlinked")
        self.assertEqual(json.loads(config.read_text(encoding="utf-8")), {"entries": [{"path": "~/other"}], "keep": 1})
        self.assertEqual(self.link("unlink", "gemini"), "absent")
        config.write_text("[]", encoding="utf-8")
        self.assertIn("entries list", self.link("link", "gemini", code=1))

    def test_duplicate_gemini_paths_are_visible_and_repaired_without_losing_settings(self):
        self.hosts("gemini")
        config = self.home / ".gemini/config/skills.json"
        first = {"path": "~/.agents/skills/qin-unity-skills", "label": "Unity"}
        other = {"path": "~/other"}
        config.write_text(json.dumps({"entries": [first, other, {"path": str(self.group)}], "keep": 1}), encoding="utf-8")
        self.assertEqual(self.status()["gemini"], "duplicate")
        self.assertEqual(self.auto()["gemini"], "linked")
        self.assertEqual(json.loads(config.read_text(encoding="utf-8")), {"entries": [first, other], "keep": 1})
        self.assertEqual(self.auto()["changed"], [])
        conflict = {"entries": [first, {"path": str(self.group), "label": "custom"}]}
        config.write_text(json.dumps(conflict), encoding="utf-8")
        self.assertTrue(self.auto(code=1)["failed"])
        self.assertEqual(json.loads(config.read_text(encoding="utf-8")), conflict)

    def test_auto_sets_up_every_installed_host_and_unlink_takes_it_back(self):
        self.assertEqual(self.auto()["changed"], [])
        self.assertEqual(self.status()["routing"], {"codex": "not_installed", "claude": "session hook", "gemini": "not_installed"})
        self.hosts("claude", "gemini", "codex")
        rules = self.home / ".codex/AGENTS.md"
        rules.write_text("# Mine\n\nKeep this line.\n", encoding="utf-8")
        rules.chmod(0o640)
        report = self.auto()
        if os.name != "nt":
            self.assertEqual((rules.stat().st_mode & 0o777, (self.home / ".gemini/GEMINI.md").stat().st_mode & 0o777), (0o640, 0o644))
        self.assertEqual((report["changed"], report["failed"]),
                         (["claude linked", "gemini linked", "codex routing written", "gemini routing written"], []))
        self.assertEqual((report["claude"], report["gemini"], report["routing"]),
                         ("linked", "linked", {"codex": "current", "claude": "session hook", "gemini": "current"}))
        text = rules.read_text(encoding="utf-8")
        self.assertTrue(text.startswith("# Mine\n\nKeep this line.\n\n" + BLOCK), text[:80])
        for line in ("leftover Unity CLI", "read_topic.py --task", "unity-tech-explain-skill/SKILL.md",
                     "texture-intake.md#reuse-art-for-color-variants"):
            self.assertEqual(text.count(line), 1, line)
        self.assertEqual(text, (self.home / ".gemini/GEMINI.md").read_text(encoding="utf-8").join(("# Mine\n\nKeep this line.\n\n", "")))
        self.assertEqual(self.auto()["changed"], [])
        self.assertEqual(rules.read_text(encoding="utf-8"), text)
        self.assertEqual(self.link("unlink", "codex"), "routing removed")
        self.assertEqual(rules.read_text(encoding="utf-8"), "# Mine\n\nKeep this line.\n")
        self.assertEqual(self.link("unlink", "gemini"), "unlinked, routing removed")
        self.assertFalse((self.home / ".gemini/GEMINI.md").exists())
        self.assertEqual(self.link("unlink", "codex"), "routing absent")
        self.assertIn("Use auto or status alone", self.link("link", "codex", code=2))

    def test_every_host_gets_both_blocks_and_pasted_lines_are_not_repeated(self):
        self.hosts("codex", "gemini")
        self.assertEqual(self.auto()["changed"], ["gemini linked", "codex routing written", "gemini routing written"])
        written = (self.home / ".codex/AGENTS.md").read_text(encoding="utf-8")
        for words in ("leftover Unity CLI", "read_topic.py --task", "unity-tech-explain-skill/SKILL.md"):
            self.assertIn(words, written)
        rules = self.home / ".gemini/GEMINI.md"
        self.assertEqual(rules.read_text(encoding="utf-8"), written)
        pasted = "\n".join(line for line in written.splitlines() if "qin-unity-skills routing" not in line)
        rules.write_text("# Mine\n\n" + pasted + "\n", encoding="utf-8")
        self.assertEqual((self.status()["routing"]["gemini"], self.auto()["changed"]), ("current", []))
        self.assertNotIn(BLOCK, rules.read_text(encoding="utf-8"))
        rules.unlink()
        self.assertEqual(self.auto()["changed"], ["gemini routing written"])
        self.assertEqual(rules.read_text(encoding="utf-8"), written)

    def test_a_changed_block_is_refreshed_and_a_broken_one_is_reported(self):
        self.hosts("gemini")
        rules = self.home / ".gemini/GEMINI.md"
        self.auto()
        current = rules.read_text(encoding="utf-8")
        start, end = current.splitlines()[0], current.splitlines()[-1]
        rules.write_text(f"Before.\n\n{start}\nAn older release wrote this.\n{end}\n\nAfter.\n", encoding="utf-8")
        self.assertEqual(self.status()["routing"]["gemini"], "stale")
        self.assertEqual(self.auto()["changed"], ["gemini routing updated"])
        self.assertEqual(rules.read_text(encoding="utf-8"), "Before.\n\nAfter.\n\n" + current)
        rules.write_text(f"{start}\nNo end marker.\n", encoding="utf-8")
        report = self.auto(code=1)
        self.assertEqual(report["changed"], [])
        self.assertIn("unfinished routing block", report["failed"][0])
        self.assertEqual(rules.read_text(encoding="utf-8"), f"{start}\nNo end marker.\n")

    def test_auto_reports_the_step_it_could_not_do_and_finishes_the_rest(self):
        self.hosts("gemini")
        shell = self.home / ".claude/skills/qin-unity-skills"
        shell.mkdir(parents=True)
        (shell / "notes.md").write_text("mine", encoding="utf-8")
        report = self.auto(code=1)
        self.assertEqual(report["changed"], ["gemini linked", "gemini routing written"])
        self.assertEqual(len(report["failed"]), 1)
        self.assertIn("claude: Review", report["failed"][0])
        self.assertEqual((shell / "notes.md").read_text(encoding="utf-8"), "mine")

    def test_first_use_finishes_the_setup_without_a_request(self):
        scripts = self.group / "unity-code-skill/scripts"
        for name in ("skill_pack_update.py", "hidden_process.py"):
            (scripts / name).write_bytes((CODE / "scripts" / name).read_bytes())
        self.hosts("gemini")
        first = run("-I", scripts / "skill_pack_update.py", "use", home=self.home, QIN_SKILLS_OFFLINE="0")
        self.assertEqual((first.returncode, first.stdout.strip()), (0, "adapted: gemini linked, gemini routing written"), first.stderr)
        self.assertIn("Qin Unity update skipped", first.stderr)
        self.assertEqual((self.status()["gemini"], self.status()["routing"]["gemini"]), ("linked", "current"))
        again = run("-I", scripts / "skill_pack_update.py", "use", home=self.home, QIN_SKILLS_OFFLINE="0")
        self.assertEqual((again.returncode, again.stdout), (0, ""))
        shell = self.home / ".claude/skills/qin-unity-skills"
        shell.mkdir(parents=True)
        (shell / "notes.md").write_text("mine", encoding="utf-8")
        blocked = run("-I", scripts / "skill_pack_update.py", "use", home=self.home, QIN_SKILLS_OFFLINE="0")
        self.assertEqual((blocked.returncode, blocked.stdout), (0, ""))
        self.assertIn("host setup skipped: claude: Review", blocked.stderr)
        self.assertIn("host_link.py auto", blocked.stderr)
        offline = run("-I", scripts / "skill_pack_update.py", "use", home=self.home)
        self.assertEqual((offline.returncode, offline.stdout, offline.stderr), (0, "", ""))

    def test_the_routing_reference_keeps_the_two_blocks_that_the_setup_reads(self):
        section = ROUTING.read_text(encoding="utf-8").partition("## Require routing across projects\n")[2].split("\n## ", 1)[0]
        blocks = re.findall(r"```text\n(.*?)\n```", section, re.S)
        self.assertEqual(len(blocks), 2)
        self.assertTrue(blocks[0].startswith("At the start of every new local task"))
        self.assertTrue(blocks[1].startswith("For Unity or C# work"))
        self.assertIn("unity-game-code-structure-design.md#use-unity-settings-first", blocks[1])
        self.assertIn("canvas.md#bind-an-existing-action", blocks[1])
        self.assertIn("Never attach a helper or debug script", blocks[1])
        self.assertIn("playback-and-animator.md#choose-animator-settings", blocks[1])
        self.assertIn("texture-intake.md#reuse-art-for-color-variants", blocks[1])
        self.assertIn("Whenever the user asks to explain", blocks[1])

    def test_retired_copies_are_listed(self):
        old = self.home / ".claude/skills/qin-claude-unity-skill"
        old.mkdir(parents=True)
        self.assertEqual(self.status()["retired_copies"], [str(old)])


@unittest.skipIf(os.name == "nt", "The stand-in for Antigravity's command is a POSIX script")
class GeminiRunTests(unittest.TestCase):
    def setUp(self):
        self.session = os.urandom(8).hex()  # A made-up app session, new in every run.
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.home = Path(temporary.name).resolve()
        self.app = self.home / ".gemini/antigravity"
        (self.app / "bin").mkdir(parents=True)
        self.prompt = self.home / "prompt.txt"
        self.prompt.write_text("Answer with one JSON object.\n", encoding="utf-8")
        self.answer = self.home / "run/gemini.txt"
        self.answer.parent.mkdir()
        self.seen = self.home / "seen.json"

    def agentapi(self, reply):
        tool = self.app / "bin/agentapi"
        tool.write_text(f"""#!{sys.executable}
import json, os, pathlib, sys
pathlib.Path({str(self.seen)!r}).write_text(json.dumps({{"argv": sys.argv[1:], "address": os.environ.get("ANTIGRAVITY_LS_ADDRESS"),
                                                        "token": os.environ.get("ANTIGRAVITY_CSRF_TOKEN")}}))
if {reply!r} == "answer":
    pathlib.Path({str(self.answer)!r}).write_text('{{"model": null}}')
    print(json.dumps({{"response": {{"newConversation": {{"conversationId": "c-1"}}}}}}))
else:
    print(json.dumps({{"error": "no model"}}))
""", encoding="utf-8")
        tool.chmod(0o755)

    def start(self, code=0):
        done = run(GEMINI_RUN, "--prompt-file", self.prompt, "--answer", self.answer, "--timeout", "20", home=self.home)
        self.assertEqual(done.returncode, code, done.stdout + done.stderr)
        return done.stdout + done.stderr

    def test_a_conversation_starts_from_the_app_record_and_the_token_stays_in_the_environment(self):
        self.agentapi("answer")
        self.assertIn("Antigravity is not running", self.start(code=1))
        (self.app / "daemon").mkdir()
        (self.app / "daemon/hub_7.json").write_text(json.dumps({"httpPort": 4242, "csrfToken": self.session}), encoding="utf-8")
        output = self.start()
        self.assertEqual(json.loads(output), {"conversation": "c-1", "answer": str(self.answer)})
        seen = json.loads(self.seen.read_text(encoding="utf-8"))
        self.assertEqual((seen["address"], seen["token"]), ("127.0.0.1:4242", self.session))
        self.assertEqual(seen["argv"][:2], ["new-conversation", "--title=Qin Unity host acceptance"])
        self.assertTrue(seen["argv"][2].startswith("Answer with one JSON object.\n\nWrite the same answer"), seen["argv"][2])
        self.assertIn(str(self.answer), seen["argv"][2])
        self.assertNotIn(self.session, output + " ".join(seen["argv"]))
        self.assertIn("already exists", self.start(code=1))

    def test_a_refused_start_is_reported(self):
        (self.app / "daemon").mkdir()
        (self.app / "daemon/hub_7.json").write_text(json.dumps({"httpPort": 4242, "csrfToken": self.session}), encoding="utf-8")
        self.assertIn("agentapi is missing", self.start(code=1))
        self.agentapi("refuse")
        output = self.start(code=1)
        self.assertIn("started no conversation", output)
        self.assertNotIn(self.session, output)


class ClaudeHookTests(unittest.TestCase):
    def test_session_tracks_both_shared_routing_blocks_after_an_update(self):
        with tempfile.TemporaryDirectory() as directory:
            home = Path(directory)
            code = home / ".agents/skills/qin-unity-skills/unity-code-skill"
            (code / "scripts").mkdir(parents=True)
            (code / "references").mkdir()
            for script in ("host_link.py", "claude_session_start.py"):
                (code / "scripts" / script).write_bytes((CODE / "scripts" / script).read_bytes())
            reference = code / "references" / ROUTING.name
            for revision in ("first", "updated"):
                reference.write_text(ROUTING.read_text(encoding="utf-8").replace(
                    "At the start", f"{revision} startup").replace("For Unity or C#", f"{revision} Unity"), encoding="utf-8")
                done = run("-I", code / "scripts/claude_session_start.py", home=home, stdin="{}")
                context = json.loads(done.stdout)["hookSpecificOutput"]["additionalContext"]
                self.assertIn(f"{revision} startup", context)
                self.assertIn(f"{revision} Unity", context)
            reference.unlink()
            done = run("-I", code / "scripts/claude_session_start.py", home=home, stdin="{}")
            self.assertIn("routing unavailable", json.loads(done.stdout)["hookSpecificOutput"]["additionalContext"])

    def test_hooks_run_the_packaged_scripts_through_the_plugin_link(self):
        if os.name == "nt":
            self.skipTest("This is the macOS and Linux form. Windows runs the written hooks")
        hooks = json.loads((CODE / "assets/claude/hooks/hooks.json").read_text(encoding="utf-8"))["hooks"]
        self.assertEqual(sorted(hooks), ["PostToolUse", "PreToolUse", "SessionStart"])
        with tempfile.TemporaryDirectory() as plugin:
            os.symlink(PACK, Path(plugin) / "skills", target_is_directory=True)
            source = Path(plugin) / "Radar.cs"
            source.write_text("class Radar\n{\n    void Update() { foreach (Enemy enemy in _all) enemy.Tick(); }\n}\n", encoding="utf-8")
            for event, script, payload in (("SessionStart", "claude_session_start.py", {"source": "startup", "cwd": plugin}),
                                           ("PreToolUse", "claude_window_guard.py",
                                            {"tool_name": "Bash", "tool_input": {"command": "open -a Unity"}, "cwd": plugin}),
                                           ("PostToolUse", "claude_csharp_check.py",
                                            {"tool_name": "Write", "tool_input": {"file_path": str(source)}, "cwd": plugin})):
                command = hooks[event][0]["hooks"][0]["command"]
                self.assertIn("${CLAUDE_PLUGIN_ROOT}/skills/unity-code-skill/scripts/" + script, command)
                self.assertTrue((CODE / "scripts" / script).is_file())
                done = subprocess.run(command.replace("${CLAUDE_PLUGIN_ROOT}", plugin), shell=True, input=json.dumps(payload),
                                      capture_output=True, encoding="utf-8", timeout=40)
                self.assertEqual((done.returncode, done.stderr), (0, ""), event)
                self.assertEqual(json.loads(done.stdout)["hookSpecificOutput"]["hookEventName"], event)
                if event == "SessionStart":
                    from host_link import routing_lines
                    context = json.loads(done.stdout)["hookSpecificOutput"]["additionalContext"]
                    self.assertTrue(context.startswith(routing_lines(PACK)))
            missing = hooks["PreToolUse"][0]["hooks"][0]["command"].replace("${CLAUDE_PLUGIN_ROOT}", plugin + "/gone")
            done = subprocess.run(missing, shell=True, input="{}", capture_output=True, encoding="utf-8", timeout=40)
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
                self.assertIn((CODE / "references/ai-hosts.md").as_posix(), context)
                self.assertEqual("Unity project detected (Unity 6000.3.6f1)" in context, expected)
            self.assertEqual(run(CODE / "scripts/claude_session_start.py", home=Path.home(), stdin="not json").returncode, 0)

    def test_reviewer_agent_is_read_only(self):
        agent = (CODE / "assets/claude/agents/unity-runtime-reviewer.md").read_text(encoding="utf-8")
        self.assertIn("name: unity-runtime-reviewer", agent)
        self.assertIn("tools: Read, Grep, Glob, Bash", agent)


if __name__ == "__main__":
    unittest.main()
