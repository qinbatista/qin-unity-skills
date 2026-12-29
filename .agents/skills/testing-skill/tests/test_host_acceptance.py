"""Score the local CLI acceptance without a model, a login or a personal installation."""

import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import host_acceptance as check
import host_release as release


class HostAcceptanceTests(unittest.TestCase):
    def setUp(self):
        self.reference = {"skills": ["unity-a", "unity-b"], "selection": [skill for _, skill in check.cases()],
                          "outcomes": [result for _, _, result in check.exercises()],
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
        for _, question, _ in check.exercises():
            self.assertEqual(request.count(question), 1)
        self.assertNotIn("unity-lighting-skill", request)
        for host in check.HOSTS:
            answer = self.answer(host)
            answer["skills"] = ["qin-unity-skills:unity-b", "qin-unity-skills:unity-a"]
            self.assertEqual(check.score(host, answer, self.reference)["status"], "passed")
            answer["selection"] = ["ui-split", *answer["selection"][1:]]
            self.assertEqual(check.score(host, answer, self.reference)["failed"], [] if host == "codex" else ["selection"])

    def test_new_release_entries_need_both_kinds_of_case(self):
        with patch.object(check, "release_names", return_value=check.release_names() + ["unity-extra-skill"]):
            for table in (check.cases, check.exercises):
                with self.assertRaises(ValueError):
                    table()

    def test_release_refuses_a_stale_mirror_or_unpublished_tree_before_installing(self):
        commit = "a" * 40
        with patch.dict(os.environ, QIN_SKILLS_OFFLINE="0"), \
                patch.object(release.publish, "git_text", side_effect=["tree", commit, "tree"]), \
                patch.object(release.publish, "remote_ref", return_value="b" * 40), \
                self.assertRaisesRegex(ValueError, "origin/master"):
            release.prepared_tree(commit)
        with patch.dict(os.environ, QIN_SKILLS_OFFLINE="0"), \
                patch.object(release.publish, "git_text", side_effect=["candidate", commit, "other"]), \
                patch.object(release.publish, "remote_ref", side_effect=AssertionError("unexpected network")), \
                self.assertRaisesRegex(ValueError, "index differs"):
            release.prepared_tree(commit)
        with patch.object(release.publish, "git_text", return_value="tree"), \
                patch.object(release.publish, "build_package"), patch.object(release.publish, "primary_tree", return_value="old"), \
                self.assertRaisesRegex(ValueError, "Stale marketplace"):
            release.prepared_tree()
        with patch.dict(os.environ, QIN_SKILLS_OFFLINE="1"), patch.object(release.publish, "git_text"), \
                self.assertRaisesRegex(ValueError, "remote verification"):
            release.prepared_tree(commit)

    def test_release_sync_skips_a_missing_group_and_keeps_models_separate(self):
        with patch.object(check.update, "GROUP", self.folder / "absent"), \
                patch.object(check, "install_candidate", side_effect=AssertionError("unexpected install")), \
                self.assertRaisesRegex(ValueError, "No existing"):
            release.sync_commit(self.folder, "tree", {})
        for options in (["sync"], ["check", "--commit", "a" * 40], ["check", "--host", "claude"]):
            with patch.object(sys, "argv", ["host_release.py", "--run", str(self.folder), *options]), \
                    patch.object(sys, "stderr"), self.assertRaises(SystemExit) as error:
                release.main()
            self.assertEqual(error.exception.code, 2)

    def test_local_check_runs_all_host_suites_and_stops_on_failure(self):
        failure = subprocess.CalledProcessError(1, ["test"])
        with patch.object(release.subprocess, "run", side_effect=[None, failure]) as run, \
                self.assertRaises(subprocess.CalledProcessError):
            release.run_local_tests(self.folder)
        self.assertEqual(run.call_count, 2)
        with patch.object(release.subprocess, "run") as run:
            suites = release.run_local_tests(self.folder)
        self.assertEqual([call.args[0][-1] for call in run.call_args_list], [s + ".py" for s in suites])
        self.assertIn("test_ai_hosts", suites)
        self.assertIn("test_skill_pack_update", suites)

    def test_client_prompt_tracks_the_live_cases_without_answers(self):
        text = (check.TESTING / "references/claude-client.md").read_text(encoding="utf-8")
        self.assertEqual(text, check.client_prompt())
        self.assertIn(check.prompt(), text)
        self.assertNotIn("unity-lighting-skill", text)
        self.assertNotIn("简短说明,具体代码,详细说明和步骤", text)

    def test_manual_scoring_does_not_start_models_or_accept_stale_versions(self):
        path = self.folder / "reply.json"
        args = ["host_acceptance.py", "--run", str(self.folder), "--claude-answer", str(path)]
        with patch.object(check.workspace, "check_run"), patch.object(check.workspace, "read_receipt"), \
                patch.object(check, "expected", return_value=self.reference), patch("builtins.print"), \
                patch.object(check, "probe", side_effect=AssertionError("unexpected model call")):
            for version, expected in ((None, 2), ("old", 1), (json.loads((check.RELEASE / "plugin.json").read_bytes())["version"], 0)):
                path.write_text(json.dumps(dict(self.answer("claude"), version=version)), encoding="utf-8")
                with patch.object(sys, "argv", args):
                    self.assertEqual(check.main(), expected)
            with patch.object(sys, "argv", [*args, "--host", "claude"]), patch.object(sys, "stderr"), self.assertRaises(SystemExit):
                check.main()

    def test_discovery_selection_and_worked_results_are_scored_separately(self):
        answer = self.answer("gemini")
        answer.update(skills=["unity-b", "unity-b", "unity-extra"], outcomes=[*answer["outcomes"][:-1], "wrong"])
        result = check.score("gemini", answer, self.reference)
        self.assertEqual(result["missing"], ["unity-a"])
        self.assertEqual(result["duplicate"], ["unity-b"])
        self.assertEqual(result["unexpected"], ["unity-extra"])
        self.assertEqual(result["selection_differences"], [])
        self.assertEqual(result["outcomes_differences"], [len(answer["outcomes"])])
        self.assertEqual(result["failed"], ["skills", "outcomes"])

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

    def test_desktop_limits_neither_invent_missing_skills_nor_hide_wrong_answers(self):
        values = [*self.reference["outcomes"][:-1], None]
        answer = dict(self.answer("claude"), skills=None, outcomes=values, limits=["No Skill files"])
        result = check.score("claude", answer, self.reference)
        self.assertEqual(result["status"], "blocked")
        self.assertIsNone(result["missing"])
        self.assertEqual(result["outcomes_correct"], len(values) - 1)
        values[0] = "incorrect"
        self.assertEqual(check.score("claude", answer, self.reference)["status"], "failed")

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
