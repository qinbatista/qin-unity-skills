"""Exercise first-use updates with a disposable installation and no live network."""

import io
import json
import os
import shutil
import sys
import tempfile
import unittest
import zipfile
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from datetime import date
from pathlib import Path, PurePosixPath
from unittest.mock import Mock, patch


PROJECT = Path(__file__).resolve().parents[4]
RELEASE = PROJECT / "plugins/qin-unity-skills"
sys.path[:0] = [str(RELEASE / "skills/unity-code-skill/scripts"), str(PROJECT)]
import install_skill_pack as installer
import skill_pack_update as updater
from read_topic import read_topic


class PackUpdateTests(unittest.TestCase):
    def setUp(self):
        scratch = tempfile.TemporaryDirectory()
        self.addCleanup(scratch.cleanup)
        self.home = Path(scratch.name).resolve()
        self.group = self.home / ".agents/skills" / updater.PACK
        self.data = self.group / "Cache/skill-updates"
        self.hooks = self.home / "hooks.json"
        self.installer = self.home / updater.INSTALLER
        self.installer.write_bytes(b"def replace_around_cache(): pass\n")
        (self.group / updater.SCRIPT).parent.mkdir(parents=True)
        (self.group / updater.SCRIPT).write_bytes(b"old")
        (self.group / "plugin.json").write_bytes((RELEASE / "plugin.json").read_bytes())
        paths = patch.multiple(updater, GROUP=self.group, DATA=self.data)
        paths.start()
        self.addCleanup(paths.stop)

    def test_grouped_first_use_shares_one_date_without_hooks(self):
        for skill in json.loads((RELEASE / "skills.json").read_bytes()):
            content = (RELEASE / "skills" / skill / "SKILL.md").read_text(encoding="utf-8")
            self.assertIn('skill_pack_update.py" use', content)
        self.data.mkdir(parents=True)
        shutil.copyfile(self.installer, self.data / updater.INSTALLER)
        with patch.object(updater, "update_group", return_value=("updated", "new")) as update, patch("builtins.print") as output:
            updater.on_use()
            update.assert_not_called()
            with patch.object(updater, "__file__", str(self.group / updater.SCRIPT)):
                with patch.dict(os.environ, QIN_SKILLS_OFFLINE="1"):
                    updater.on_use()
                update.assert_not_called()
                with patch.dict(os.environ, QIN_SKILLS_OFFLINE="0"):
                    updater.on_use()
                    updater.on_use()
            update.assert_called_once_with(self.group, self.data, None)
            output.assert_called_once_with("updated")
        self.assertFalse(self.hooks.exists())

    def test_first_use_needs_the_installer_that_this_pack_saved(self):
        """An installer inside another pack's folder is never used."""
        other = self.group.parent / "another-pack/management-skill/scripts" / updater.INSTALLER
        other.parent.mkdir(parents=True)
        shutil.copyfile(self.installer, other)
        with patch.object(updater, "__file__", str(self.group / updater.SCRIPT)), patch.dict(os.environ, QIN_SKILLS_OFFLINE="0"):
            with patch.object(updater, "adapt_hosts"), patch.object(updater, "update_group") as update:
                with self.assertRaisesRegex(ValueError, "Install the current grouped Qin Unity pack"):
                    updater.on_use()
                update.assert_not_called()

    def test_distributed_pack_has_no_session_trigger(self):
        self.assertEqual((PROJECT / updater.SCRIPT).read_bytes(), (RELEASE / "skills" / updater.SCRIPT).read_bytes())
        manifest = json.loads((RELEASE / "plugin.json").read_bytes())
        self.assertNotIn("hooks", manifest["extensions"]["com.openai"])
        self.assertFalse((RELEASE / "hooks/hooks.json").exists())

    def test_grouped_and_plugin_menus_reach_the_same_setup(self):
        link = "references/skill-pack-updates.md#automatic-updates-in-codex"
        for name in ("unity-code-skill", "$qin-unity-skills:unity-code-skill"):
            self.assertIn(link, read_topic(name, "#choose-an-operation"))
            self.assertIn("SessionStart", read_topic(name, link))
        menu = read_topic("code", "references/global-skill-routing.md#choose-by-task")
        self.assertIn("skill-pack-updates.md#automatic-updates-in-codex", menu)

    def test_legacy_removal_preserves_other_hooks_and_does_not_poll(self):
        other = {"hooks": [{"type": "command", "command": "echo existing"}]}
        original = {"description": "personal", "hooks": {"SessionStart": [other], "Stop": [other]}}
        with_legacy = {"description": "personal", "hooks": {"SessionStart": [other, updater.grouped_hook()], "Stop": [other]}}
        self.hooks.write_text(json.dumps(with_legacy), encoding="utf-8")
        with patch.object(updater, "published_files") as probe:
            updater.remove_legacy_hook(self.home)
            updater.remove_legacy_hook(self.home)
            self.assertEqual(json.loads(self.hooks.read_bytes()), original)
            probe.assert_not_called()
        for invalid in (b"{", b'{"hooks":{"SessionStart":{}}}'):
            self.hooks.write_bytes(invalid)
            with self.assertRaises(ValueError):
                updater.remove_legacy_hook(self.home)
            self.assertEqual(self.hooks.read_bytes(), invalid)

    def test_no_work_for_legacy_commands_or_an_uninstalled_group(self):
        self.data.mkdir(parents=True)
        shutil.copyfile(self.installer, self.data / updater.INSTALLER)
        with patch.object(updater, "check_daily") as check, patch.dict(os.environ, CODEX_HOME=str(self.home), QIN_SKILLS_OFFLINE="0"):
            for action in ("session", "plugin"):
                for source in ("startup", "resume"):
                    event = json.dumps({"hook_event_name": "SessionStart", "source": source})
                    with patch.object(sys, "argv", ["updater", action]), patch.object(sys, "stdin", io.StringIO(event)):
                        updater.main()
            with patch.object(sys, "argv", ["updater", "enable"]), patch.object(sys, "stderr", io.StringIO()):
                with self.assertRaises(SystemExit):
                    updater.main()
            (self.group / "plugin.json").unlink()
            with patch.object(updater, "__file__", str(self.group / updater.SCRIPT)):
                updater.on_use()
            check.assert_not_called()
        self.assertFalse((self.data / "daily.sqlite3").exists())
        self.assertFalse(self.hooks.exists())

    def test_native_first_use_isolated_from_group_and_checkout(self):
        root = self.home / "plugins/cache" / updater.PACK / updater.PACK / "1.0"
        shutil.copytree(self.group, root / "skills")
        shutil.copy(self.group / "plugin.json", root)
        with patch.dict(os.environ, CODEX_HOME=str(self.home), QIN_SKILLS_OFFLINE="0"), patch.object(updater, "update_plugin", return_value=("current", None)) as update:
            updater.on_use()
            update.assert_not_called()
            with patch.object(updater, "__file__", str(root / "skills" / updater.SCRIPT)):
                with patch.dict(os.environ, QIN_SKILLS_OFFLINE="1"):
                    updater.on_use()
                update.assert_not_called()
                updater.on_use()
                updater.on_use()
                update.assert_called_once_with(root)
            self.assertFalse(self.data.exists())
            self.assertEqual(len(list((self.home / "plugins/data").rglob("daily.sqlite3"))), 1)

    def test_concurrent_uses_offline_and_next_local_day(self):
        self.data.mkdir(parents=True)
        shutil.copyfile(self.installer, self.data / updater.INSTALLER)
        with patch.object(updater, "__file__", str(self.group / updater.SCRIPT)), patch.dict(os.environ, QIN_SKILLS_OFFLINE="0"):
            with patch.object(updater, "update_group") as update, patch.object(updater, "date") as clock:
                clock.today.return_value = date(2026, 12, 31)
                update.return_value = "current", "new baseline"
                with ThreadPoolExecutor(max_workers=8) as pool:
                    futures = [pool.submit(updater.on_use) for attempt in range(12)]
                    for future in futures:
                        future.result()
                update.assert_called_once()
                clock.today.return_value = date(2027, 1, 1)
                update.side_effect = OSError("offline")
                with self.assertRaisesRegex(OSError, "offline"):
                    updater.on_use()
                updater.on_use()
                self.assertEqual(update.call_count, 2)
                with closing(updater.open_state(self.data)) as db:
                    row = db.execute("SELECT day, result, baseline FROM checks").fetchone()
                    self.assertEqual(row, ("2027-01-01", "failed: offline", "new baseline"))
                clock.today.return_value = date(2027, 1, 3)
                update.side_effect = None
                updater.on_use()
                self.assertEqual(update.call_count, 3)

    def test_interruption_keeps_the_attempt_for_today(self):
        update = Mock(side_effect=KeyboardInterrupt)
        with self.assertRaises(KeyboardInterrupt):
            updater.check_daily(self.data, update)
        updater.check_daily(self.data, update)
        update.assert_called_once()

    def test_github_tree_only_selects_published_files(self):
        prefix = "plugins/qin-unity-skills/"
        entries = [
            {"path": prefix + "plugin.json", "type": "blob", "sha": "manifest"},
            {"path": prefix + "skills/" + updater.SCRIPT, "type": "blob", "sha": "script"},
            {"path": prefix + "skills.json", "type": "blob", "sha": "catalog"},
            {"path": updater.SCRIPT, "type": "blob", "sha": "source"},
        ]
        for truncated in (True, False):
            response = io.BytesIO(json.dumps({"tree": entries, "truncated": truncated}).encode())
            with patch.object(updater.urllib.request, "urlopen", return_value=response):
                if truncated:
                    with self.assertRaisesRegex(ValueError, "Incomplete"):
                        updater.published_files()
                else:
                    self.assertEqual(updater.published_files(), {"plugin.json": "manifest", updater.SCRIPT: "script"})

    def test_same_version_replacement_skips_cache_and_validates_download(self):
        cache = self.group / "Cache/remote-qin-artstation-skill/keep"
        cache.parent.mkdir(parents=True)
        cache.write_bytes(b"working checkout")
        current = updater.inventory(self.group)
        baseline = updater.fingerprint(current)
        expected = {**current, updater.SCRIPT: updater.git_blob(b"new")}
        package = {PurePosixPath(path): ((self.group / path).read_bytes(), 0) for path in current}

        def install(root, name, files, *, before_replace):
            before_replace(root / name)
            for relative, entry in files.items():
                (root / name / relative).write_bytes(entry[0])

        api = {
            "require_group": Mock(return_value=True), "replace_around_cache": Mock(),
            "fetch_pack": Mock(), "package_files": Mock(return_value=package), "apply_pack": Mock(side_effect=install),
        }
        with patch.object(updater.runpy, "run_path", return_value=api), patch.object(updater, "published_files") as remote:
            remote.return_value = current
            self.assertEqual(updater.update_group(self.group, self.data, baseline), ("current", baseline))
            api["fetch_pack"].assert_not_called()
            remote.return_value = expected
            with self.assertRaisesRegex(ValueError, "does not match"):
                updater.update_group(self.group, self.data, baseline)
            api["apply_pack"].assert_not_called()
            (self.group / updater.SCRIPT).write_bytes(b"local edits")
            with self.assertRaisesRegex(ValueError, "Local Skill files changed"):
                updater.update_group(self.group, self.data, baseline)
            self.assertEqual((self.group / updater.SCRIPT).read_bytes(), b"local edits")
            (self.group / updater.SCRIPT).write_bytes(b"old")
            package[PurePosixPath(updater.SCRIPT)] = b"new", 0
            result = updater.update_group(self.group, self.data, baseline)
            self.assertEqual(result, ("updated", updater.fingerprint(expected)))
            api["apply_pack"].assert_called_once()
            self.assertEqual(cache.read_bytes(), b"working checkout")

    def test_native_install_uses_only_its_configured_marketplace(self):
        candidate = self.home / "marketplace"
        installed = self.home / "installed"
        shutil.copytree(self.group, candidate / "skills")
        shutil.copy(self.group / "plugin.json", candidate)
        shutil.copytree(candidate, installed)
        plugin = {"pluginId": updater.PLUGIN, "enabled": True, "version": installed.name, "marketplaceSource": {"sourceType": "local"},
                  "source": {"path": str(candidate)}}
        listing = {"installed": [plugin]}
        with patch.object(updater, "codex_plugin", return_value=listing) as cli:
            self.assertEqual(updater.update_plugin(installed)[0], "current")
            cli.assert_called_once_with("list", "--marketplace", updater.PACK)
            plugin["marketplaceSource"]["sourceType"] = "git"
            self.assertEqual(updater.update_plugin(self.home / "inactive")[0], "disabled")
            self.assertEqual(cli.call_count, 2)
            (installed / "skills" / updater.SCRIPT).write_bytes(b"changed upstream")
            cli.side_effect = [listing, {"errors": ["offline"]}]
            with self.assertRaisesRegex(RuntimeError, "refresh"):
                updater.update_plugin(installed)
            cli.assert_called_with("marketplace", "upgrade", updater.PACK)
            cli.side_effect = [listing, {"errors": []}, {"pluginId": updater.PLUGIN, "installedPath": str(candidate)}]
            self.assertEqual(updater.update_plugin(installed)[0], "updated")
            cli.assert_called_with("add", updater.PLUGIN)


class InstallerTests(unittest.TestCase):
    """The pack installs, updates and removes itself with its own installer."""

    def setUp(self):
        scratch = tempfile.TemporaryDirectory()
        self.addCleanup(scratch.cleanup)
        self.home = Path(scratch.name).resolve()
        self.group = self.home / ".agents/skills" / installer.PACK
        (self.home / ".claude").mkdir()
        (self.home / ".gemini/config").mkdir(parents=True)
        environment = patch.dict(os.environ, HOME=str(self.home), USERPROFILE=str(self.home), QIN_SKILLS_OFFLINE="1")
        environment.start()
        self.addCleanup(environment.stop)
        for name in ("CLAUDE_CONFIG_DIR", "CODEX_HOME"):
            os.environ.pop(name, None)

    def archive(self, marker=b"first", *, version=None):
        code = RELEASE / "skills/unity-code-skill"
        files = {"plugin.json": (RELEASE / "plugin.json").read_bytes(), "skills.json": b"[]",
                 "skills/unity-code-skill/SKILL.md": (code / "SKILL.md").read_bytes(),
                 "skills/unity-code-skill/references/marker.md": marker,
                 "skills/unity-code-skill/tests/test_case.py": b"omitted",
                 "skills/Unity-Code-Skill/SKILL.md": b"not a Skill folder name"}
        if version is not None:
            files["plugin.json"] = json.dumps({**json.loads(files["plugin.json"]), "version": version}).encode()
        for name in ("scripts/host_link.py", "scripts/skill_pack_update.py", "scripts/hidden_process.py",
                     "scripts/claude_session_start.py",
                     "references/global-skill-routing.md", "assets/claude/hooks/hooks.json",
                     "assets/claude/agents/unity-runtime-reviewer.md"):
            files[f"skills/unity-code-skill/{name}"] = (code / name).read_bytes()
        stream = io.BytesIO()
        with zipfile.ZipFile(stream, "w") as release:
            release.writestr("qin-unity-skills-master/README.md", b"source only")
            for name, content in files.items():
                release.writestr(f"qin-unity-skills-master/plugins/{installer.PACK}/{name}", content)
        return stream.getvalue()

    def run_installer(self, *arguments, marker=b"first", version=None):
        output = io.StringIO()
        with patch.object(installer, "fetch_pack", return_value=self.archive(marker, version=version)) as fetch, \
                patch.object(sys, "argv", ["install_skill_pack.py", *arguments]), patch.object(sys, "stdout", output):
            installer.main()
        return fetch, output.getvalue()

    def test_one_copy_serves_every_host_and_the_installer_sets_them_up(self):
        self.assertEqual(installer.PACKS, (installer.PACK,))
        fetch, output = self.run_installer("install", installer.PACK, "--host", "claude")
        fetch.assert_called_once_with(installer.PACK)
        self.assertIn(f"Installed {self.group}", output)
        report = json.loads(output.partition("\n")[2])
        self.assertEqual((report["failed"], report["claude"], report["gemini"]), ([], "linked", "linked"))
        code = self.group / "unity-code-skill"
        self.assertEqual((code / "references/marker.md").read_bytes(), b"first")
        self.assertFalse((code / "tests").exists())
        self.assertEqual(sorted(path.name for path in self.group.iterdir()), ["Cache", "plugin.json", "unity-code-skill"])
        plugin = self.home / ".claude/skills" / installer.PACK
        self.assertEqual((plugin / "skills").resolve(), self.group)
        self.assertTrue((plugin / "skills").is_symlink())
        registry = json.loads((self.home / ".gemini/config/skills.json").read_text(encoding="utf-8"))
        self.assertEqual(registry["entries"], [{"path": f"~/.agents/skills/{installer.PACK}"}])
        data = self.group / "Cache/skill-updates"
        self.assertEqual(sorted(path.name for path in data.iterdir()), ["daily.sqlite3", updater.INSTALLER])
        self.assertEqual((data / updater.INSTALLER).read_bytes(), (PROJECT / updater.INSTALLER).read_bytes())
        with closing(updater.open_state(data)) as db:
            day, result, baseline = db.execute("SELECT day, result, baseline FROM checks").fetchone()
        self.assertEqual((day, result), (date.today().isoformat(), "current"))
        self.assertEqual(baseline, updater.fingerprint(updater.inventory(self.group)))

    def test_update_keeps_the_cache_and_uninstall_takes_back_every_link(self):
        self.run_installer("install")
        kept = self.group / "Cache/remote-qin-artstation-skill/keep"
        kept.parent.mkdir(parents=True)
        kept.write_bytes(b"working checkout")
        self.run_installer("update", marker=b"second")
        self.assertEqual((self.group / "unity-code-skill/references/marker.md").read_bytes(), b"second")
        self.assertEqual(kept.read_bytes(), b"working checkout")
        fetch, output = self.run_installer("uninstall")
        fetch.assert_not_called()
        self.assertIn(f"Removed {self.group}", output)
        self.assertEqual([path.name for path in self.group.iterdir()], ["Cache"])
        self.assertEqual(kept.read_bytes(), b"working checkout")
        self.assertFalse((self.home / ".claude/skills" / installer.PACK).exists())
        registry = json.loads((self.home / ".gemini/config/skills.json").read_text(encoding="utf-8"))
        self.assertEqual(registry["entries"], [])
        self.assertFalse((self.home / ".gemini/GEMINI.md").exists())

    def release_responses(self):
        """Only the tree and ZIP responses are fixtures. Use the installed updater and installer."""
        archive = self.archive(b"updated")
        files = installer.package_files(archive, installer.PACK)
        tree = []
        for path, (content, _) in files.items():
            target = path if path.name == "plugin.json" else PurePosixPath("skills", path)
            tree.append({"path": f"plugins/{installer.PACK}/{target}", "type": "blob", "sha": updater.git_blob(content)})
        return [io.BytesIO(json.dumps({"truncated": False, "tree": tree}).encode()), io.BytesIO(archive)]

    def test_all_hosts_receive_the_first_task_check_without_polling_on_startup(self):
        (self.home / ".codex").mkdir()
        self.run_installer("install")
        linked = self.home / ".claude/skills" / installer.PACK / "skills"
        data = self.group / "Cache/skill-updates"
        with closing(updater.open_state(data)) as db, db:
            db.execute("UPDATE checks SET day='2000-01-01' WHERE id=1")
        with patch.dict(os.environ, QIN_SKILLS_OFFLINE="0"), patch("urllib.request.urlopen") as fetch, \
                patch.object(sys, "stdin", io.TextIOWrapper(io.BytesIO(b"{}"))), patch.object(sys, "stdout", io.StringIO()) as session:
            updater.runpy.run_path(str(linked / "unity-code-skill/scripts/claude_session_start.py"), run_name="__main__")
        fetch.assert_not_called()
        with closing(updater.open_state(data)) as db:
            self.assertEqual(db.execute("SELECT day FROM checks").fetchone(), ("2000-01-01",))
        contexts = [(self.home / name).read_text(encoding="utf-8") for name in (".codex/AGENTS.md", ".gemini/GEMINI.md")]
        contexts.append(json.loads(session.getvalue())["hookSpecificOutput"]["additionalContext"])
        command = f"python3 -IB ~/.agents/skills/{installer.PACK}/{updater.SCRIPT} use"
        for context in contexts:
            self.assertIn("At the start of every new local task", context)
            self.assertEqual(context.count(command), 1)
            self.assertIn("offline", context)
            self.assertIn("read-only", context)

    def test_each_host_can_replace_an_old_release_once_for_all_three(self):
        (self.home / ".codex").mkdir()
        data = self.group / "Cache/skill-updates"
        marker = self.group / "unity-code-skill/references/marker.md"
        for first in installer.HOSTS:
            with self.subTest(first=first):
                self.run_installer("install", version="0.0.1")
                kept = self.group / "Cache/keep"
                kept.write_bytes(b"local")
                registry = json.loads((self.home / ".gemini/config/skills.json").read_bytes())
                roots = {"codex": self.group, "claude": self.home / ".claude/skills" / installer.PACK / "skills",
                         "gemini": Path(registry["entries"][0]["path"]).expanduser()}
                with closing(updater.open_state(data)) as db, db:
                    db.execute("UPDATE checks SET day='2000-01-01' WHERE id=1")
                with patch.dict(os.environ, QIN_SKILLS_OFFLINE="0"), \
                        patch("urllib.request.urlopen", side_effect=self.release_responses()) as fetch, \
                        patch.object(sys, "stdout", io.StringIO()) as output:
                    for host in (first, *installer.HOSTS):
                        with patch.dict(os.environ, QIN_SKILL_HOST=host):
                            updater.runpy.run_path(str(roots[host] / updater.SCRIPT))["on_use"]()
                        self.assertEqual(fetch.call_count, 2)
                        self.assertEqual(marker.read_bytes(), b"updated")
                    self.assertEqual(output.getvalue().splitlines(), ["updated"])
                for root in roots.values():
                    self.assertEqual((root / "plugin.json").read_bytes(), (RELEASE / "plugin.json").read_bytes())
                self.assertEqual(kept.read_bytes(), b"local")
                with closing(updater.open_state(data)) as db:
                    row = db.execute("SELECT day, result, baseline FROM checks WHERE id=1").fetchone()
                    self.assertEqual(row, (date.today().isoformat(), "updated", updater.fingerprint(updater.inventory(self.group))))

    def test_daily_update_reloads_host_routing(self):
        rules = self.home / ".codex/AGENTS.md"
        rules.parent.mkdir()
        rules.write_text("Keep my rules.\n", encoding="utf-8")
        self.run_installer("install", "--host", "claude")
        current = rules.read_bytes()
        scripts = self.group / "unity-code-skill/scripts"
        # The previous release wrote a different block and already loaded its setup.
        setup = scripts / "host_link.py"
        with setup.open("a", encoding="utf-8") as stream:
            stream.write('\ndef routing_lines(root): return "Previous rules."\n')
        previous = Mock(adapt=updater.runpy.run_path(str(setup))["adapt"])
        previous.adapt(self.group)
        self.assertIn(b"Previous rules.", rules.read_bytes())
        responses = self.release_responses()
        baseline = updater.fingerprint(updater.inventory(self.group))
        data = self.group / "Cache/skill-updates"
        update = updater.runpy.run_path(str(scripts / "skill_pack_update.py"))["update_group"]
        with patch.dict(sys.modules, host_link=previous), patch("urllib.request.urlopen", side_effect=responses), \
                patch.object(sys, "stdout", io.StringIO()) as output, patch.object(sys, "stderr", io.StringIO()) as notices:
            self.assertEqual(update(self.group, data, baseline)[0], "updated")
            self.assertEqual(output.getvalue(), "")
            self.assertIn("codex routing updated", notices.getvalue())
        self.assertEqual(rules.read_bytes(), current)
        self.assertEqual(json.loads(installer.host_setup(self.group, "auto")[1])["changed"], [])

    def test_the_updater_can_drive_the_packaged_installer(self):
        api = updater.runpy.run_path(str(PROJECT / updater.INSTALLER))
        for name in ("replace_around_cache", "require_group", "fetch_pack", "package_files", "apply_pack"):
            self.assertTrue(callable(api[name]), name)
        files = api["package_files"](self.archive(), updater.PACK)
        self.assertIn(PurePosixPath("unity-code-skill/SKILL.md"), files)
        self.assertNotIn(PurePosixPath("skills.json"), files)
        with self.assertRaisesRegex(ValueError, "Unknown Skill pack"):
            api["apply_pack"](self.home / ".agents/skills", "another-pack", files)
