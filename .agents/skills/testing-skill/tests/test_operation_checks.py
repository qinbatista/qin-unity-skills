"""Ensure that every released operation has a question and a safe incremental check."""

import json
from pathlib import Path
from types import SimpleNamespace
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import host_acceptance as acceptance
import operation_acceptance as live
import operation_checks as checks


class OperationTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.run = Path(directory.name)

    def test_all_questions_have_a_unique_owner(self):
        cases = checks.catalog()
        self.assertEqual({v["skill"] for v in cases.values()}, set(acceptance.release_names()))
        only = next(iter(cases))
        prompt = live.questions([only])
        self.assertIn(cases[only]["question"], prompt)
        self.assertEqual(prompt.count("- `"), 1)
        self.assertNotIn("| Answer |", prompt)
        self.assertEqual(live.questions(cases), checks.QUESTIONS.read_text(encoding="utf-8"))
        with self.assertRaises(ValueError):
            checks.catalog(key="")
        with self.assertRaises(ValueError):
            checks.catalog(questions=prompt + prompt)

    def test_new_removed_and_duplicate_menu_rows_fail_closed(self):
        cases = {"ui.01": dict(skill="unity-ui-skill", prefix="Open popup")}
        menu = "| Task | Guide |\n| --- | --- |\n| Open popup | [Go](#go) |"
        self.assertEqual(list(checks.bind("unity-ui-skill", menu, cases)), ["ui.01"])
        for mutation in (menu + "\n| Extra | x |", menu.replace("Open", "Close"),
                         menu + "\n| Open popup | y |", ""):
            with self.assertRaises(ValueError):
                checks.bind("unity-ui-skill", mutation, cases)
        self.assertEqual(list(checks.menu_rows("- [Open popup](#go)")), ["Open popup"])

    def test_a_changed_question_or_link_selects_only_its_consumers(self):
        records = {"ui.01": {"text": "x", "links": {"ui.md#first": "a"}},
                   "ui.02": {"text": "y", "links": {"ui.md#second": "b"}},
                   "code.01": {"text": "z", "links": {"ui.md#first": "a"}}}
        old = checks.snapshot(records, {}, {})
        self.assertEqual(checks.scope(old, old), [])
        records["ui.02"]["text"] = "edit"
        self.assertEqual(checks.scope(checks.snapshot(records, {}, {}), old), ["ui.02"])
        records["ui.02"]["text"] = "y"
        for key in ("ui.01", "code.01"):
            records[key]["links"]["ui.md#first"] = "changed"
        self.assertEqual(checks.scope(checks.snapshot(records, {}, {}), old), ["code.01", "ui.01"])

    def test_version_only_reuses_success_and_shared_code_rechecks_every_host(self):
        records = {"ui.01": {"links": {}}, "code.01": {"links": {}}}
        before = checks.snapshot(records, {"plugin.json": "old"}, {})
        after = checks.snapshot(records, {"plugin.json": "new"}, {})
        self.assertEqual(checks.scope(after, before), [])
        changed = checks.snapshot(records, {"unity-code-skill/scripts/read_topic.py": "changed"}, {})
        self.assertEqual(checks.scope(changed, before), sorted(records))
        self.assertEqual(checks.scope(after, None), sorted(records))

    def test_unassigned_changes_are_preserved(self):
        guide = self.run / "guide.md"
        guide.write_text("## One\nfirst\n## Two\nsecond\n", encoding="utf-8")
        state = checks.remaining_text(guide, {"one"}, set())
        guide.write_text("## One\nedit\n## Two\nsecond\n", encoding="utf-8")
        self.assertEqual(checks.remaining_text(guide, {"one"}, set()), state)
        guide.write_text("## One\nedit\n## Two\nchanged\n", encoding="utf-8")
        self.assertNotEqual(checks.remaining_text(guide, {"one"}, set()), state)

    def test_removal_rechecks_siblings(self):
        before = dict(shared="v", cases={"a.01": "1", "a.02": "2", "b.01": "3"})
        after = dict(shared="v", cases={"a.02": "2", "b.01": "3", "b.02": "4"})
        self.assertEqual(checks.scope(after, before), ["a.02", "b.02"])

    def test_only_a_checked_and_synced_tree_becomes_a_baseline(self):
        update = SimpleNamespace(DATA=self.run / "data", write_file=lambda p, b: p.write_bytes(b))
        update.DATA.mkdir()
        data = dict(shared="v", cases={"ui.01": "old"})
        source = self.run / checks.RECEIPT
        self.assertFalse(checks.promote(self.run, "a", update))
        source.write_text(json.dumps(dict(tree="a", snapshot=data, selected=["ui.01"], checksum=checks.digest(data))), encoding="utf-8")
        self.assertFalse(checks.promote(self.run, "b", update))
        self.assertTrue(checks.promote(self.run, "a", update))
        self.assertEqual(checks.previous_receipt(update.DATA / checks.RECEIPT), data)
        source.write_text(source.read_text(encoding="utf-8").replace("old", "bad"), encoding="utf-8")
        self.assertIsNone(checks.previous_receipt(source))
        self.assertFalse(checks.promote(self.run, "a", update))
        source.write_bytes(b"{")
        self.assertIsNone(checks.previous_receipt(source))

    def test_wrong_missing_extra_and_blocked_are_not_passes(self):
        ref = dict(version="v", answers={"ui.01": "Y", "ui.02": "N"})
        for host in acceptance.HOSTS:
            self.assertEqual(live.score(host, ref, ref)["status"], "passed")
            for values in ({"ui.01": "Y"}, {"ui.01": "N", "ui.02": "N"}, dict(ref["answers"], extra="Y")):
                self.assertEqual(live.score(host, dict(ref, answers=values), ref)["status"], "failed")
            self.assertEqual(live.score(host, dict(ref, version="old"), ref)["status"], "failed")
            self.assertEqual(live.score(host, dict(ref, version=None), ref)["status"], "blocked")
            blocked = dict(ref, answers={"ui.01": "?", "ui.02": "N"})
            self.assertEqual(live.score(host, blocked, ref)["status"], "blocked")

    def test_unverified_client_selection_never_silently_skips_questions(self):
        with patch.object(checks, "catalog", return_value={"ui.01": {}}):
            self.assertEqual(list(live.selection(self.run, False)), ["ui.01"])
            (self.run / checks.RECEIPT).write_bytes(b"{}")
            with self.assertRaises(ValueError):
                live.selection(self.run, False)
