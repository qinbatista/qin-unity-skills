"""Score the local CLI acceptance without a model, a login or a personal installation."""

import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import host_acceptance as check


class HostAcceptanceTests(unittest.TestCase):
    def setUp(self):
        self.reference = {"skills": ["unity-a", "unity-b"], "selection": [skill for _, skill in check.cases()],
                          "quote": "rules", "entry_sha256": "entry", "menu_sha256": "menu", "routing": "first eight"}
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.folder = Path(directory.name)

    def answer(self, host):
        calls, files, variable, source = check.HOSTS[host]
        return dict(self.reference, host=host, call=calls[0], rules=list(files), task_variable=variable,
                    task_set=True, source=source, limits=[])

    def test_same_requests_and_host_specific_calls(self):
        request = check.prompt()
        for question, _ in check.cases():
            self.assertEqual(request.count(question), 1)
        self.assertNotIn("unity-lighting-skill", request)
        for host in check.HOSTS:
            answer = self.answer(host)
            answer["skills"] = ["qin-unity-skills:unity-b", "qin-unity-skills:unity-a"]
            self.assertEqual(check.score(host, answer, self.reference)["status"], "passed")
            answer["selection"] = ["ui-split", *answer["selection"][1:]]
            self.assertEqual(check.score(host, answer, self.reference)["failed"], [] if host == "codex" else ["selection"])

    def test_install_alone_never_calls_models_and_repeated_hosts_only_run_once(self):
        args = ["host_acceptance.py", "--run", str(self.folder), "--install-candidate"]
        with patch.object(check.workspace, "check_run"), patch.object(check.workspace, "read_receipt"), \
                patch.object(check, "expected", return_value=self.reference), patch("builtins.print"), \
                patch.object(check, "probe", return_value={"status": "passed"}) as probe:
            with patch.object(sys, "argv", args):
                self.assertEqual(check.main(), 0)
                probe.assert_not_called()
            with patch.object(sys, "argv", args + ["--host", "gemini", "--host", "gemini"]):
                self.assertEqual(check.main(), 0)
                probe.assert_called_once()
                self.assertEqual(probe.call_args.args[0], "gemini")

    def test_duplicate_missing_wrong_and_blocked_are_distinct(self):
        answer = self.answer("gemini")
        answer.update(skills=["unity-a", "unity-a"], entry_sha256="old", menu_sha256=None,
                      limits=["shell refused"], task_set=False)
        del answer["quote"]
        result = check.score("gemini", answer, self.reference)
        self.assertEqual(result["status"], "failed")
        self.assertCountEqual(result["failed"], ["skills", "quote", "entry_sha256", "task_set"])
        self.assertEqual(result["blocked"], ["menu_sha256"])
        answer = dict(self.answer("gemini"), menu_sha256=None, limits=["shell refused"])
        self.assertEqual(check.score("gemini", answer, self.reference)["status"], "blocked")

    def test_claude_login_failure_keeps_real_discovery_and_hook_evidence(self):
        events = [
            {"type": "system", "subtype": "hook_response", "hook_event": "SessionStart", "stdout": "first eight"},
            {"type": "system", "subtype": "init", "skills": ["unrelated", "unity-a", "unity-b"], "model": "example"},
            {"type": "result", "is_error": True, "subtype": "success", "result": "Not logged in · Please run /login"},
        ]
        completed = subprocess.CompletedProcess([], 1, "\n".join(map(json.dumps, events)), "")
        with patch.object(check, "executable", return_value="claude"), patch.object(subprocess, "run", return_value=completed):
            result = check.probe("claude", self.folder, "test", self.reference, 1)
        self.assertEqual(result, {"status": "blocked", "reason": "login required", "session_routing": True,
                                  "discovery": True, "discovered": 2, "model": "example"})

    def test_missing_executable_and_bad_answer_do_not_pass(self):
        with patch.object(check, "executable", return_value=None):
            self.assertEqual(check.probe("codex", self.folder, "", self.reference, 1)["status"], "blocked")

        def write_invalid(request, answer, title):
            answer.write_text("not json", encoding="utf-8")

        with patch.object(check.gemini_run, "ask", side_effect=write_invalid), patch.object(check.gemini_run, "wait_for", return_value=True):
            self.assertEqual(check.probe("gemini", self.folder, "", self.reference, 1)["status"], "failed")

    def test_different_payload_at_the_same_version_stops_before_launch(self):
        with patch.object(check.update, "inventory", side_effect=[{"entry": "new"}, {"entry": "stale"}]), \
                self.assertRaisesRegex(ValueError, "prepared candidate"):
            check.expected()

    def test_install_from_index_protects_local_edits_and_cache(self):
        project = self.folder / "project"
        plugin = project / "plugins/qin-unity-skills"
        source = plugin / "skills/unity-code-skill/SKILL.md"
        source.parent.mkdir(parents=True)
        manifest = plugin / "plugin.json"
        manifest.write_text('{"name":"qin-unity-skills","version":"1.0.0"}', encoding="utf-8")
        subprocess.run(["git", "init", "-q"], cwd=project, check=True)
        group = self.folder / "home/.agents/skills/qin-unity-skills"
        cache = group / "Cache"
        entry = group / "unity-code-skill/SKILL.md"

        def stage(text):
            source.write_text(text, encoding="utf-8")
            subprocess.run(["git", "add", "plugins"], cwd=project, check=True)
            return {entry.relative_to(group).as_posix(): check.update.git_blob(source.read_bytes()),
                    "plugin.json": check.update.git_blob(manifest.read_bytes())}

        with patch.object(check, "ROOT", project), patch.multiple(check.update, GROUP=group, DATA=cache / "skill-updates"):
            first = stage("first")
            check.install_candidate(self.folder, first)
            (cache / "keep").write_bytes(b"local")
            second = stage("second")
            with self.assertRaisesRegex(ValueError, "Git tree differs"):
                check.install_candidate(self.folder, first)
            check.install_candidate(self.folder, second)
            self.assertEqual(entry.read_bytes(), b"second")
            entry.write_bytes(b"concurrent")
            with patch.object(check.installer, "apply_pack", side_effect=AssertionError("already installed")):
                check.install_candidate(self.folder, stage("concurrent"))
            check.install_candidate(self.folder, stage("second"))
            entry.write_bytes(b"my edit")
            with self.assertRaisesRegex(ValueError, "Unverified local installation"):
                check.install_candidate(self.folder, stage("third"))
            self.assertEqual(entry.read_bytes(), b"my edit")
            self.assertEqual((cache / "keep").read_bytes(), b"local")
