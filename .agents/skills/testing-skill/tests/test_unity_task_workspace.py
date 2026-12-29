"""Exercise the Unity workspace commands from the distributed Skill pack."""

from datetime import date, timedelta
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest


ROOT = Path(__file__).resolve().parents[4]
SCRIPTS = ROOT / "plugins/qin-unity-skills/skills/unity-code-skill/scripts"
WORKSPACE = SCRIPTS / "unity_task_workspace.py"
# A stand-in for the cleanup helper that a project registers for its Cache. It refuses a run with a live consumer.
HELPER = """import argparse, json, pathlib, shutil, sys
parser = argparse.ArgumentParser()
parser.add_argument("action", choices=("checkpoint",))
for name in ("--project-root", "--task-id", "--current-run", "--phase"):
    parser.add_argument(name, required=True)
parser.add_argument("--requested-only", action="store_true", required=True)
parser.add_argument("--apply", action="store_true", required=True)
args = parser.parse_args()
run = pathlib.Path(args.current_run)
busy = (run / "busy").exists()
if not busy:
    shutil.rmtree(run)
print(json.dumps({"requested_complete": not busy, "task": args.task_id, "phase": args.phase, "run": str(run)}))
sys.exit(1 if busy else 0)
"""
sys.path.insert(0, str(SCRIPTS))
from hidden_process import hidden_process_options


def command(*args, cwd, success=True):
    result = subprocess.run([sys.executable, "-B", *map(str, args)], cwd=cwd, capture_output=True,
                            encoding="utf-8", timeout=40, **hidden_process_options())
    if success and result.returncode:
        raise AssertionError(result.stdout + result.stderr)
    return result


class UnityTaskWorkspaceTests(unittest.TestCase):
    def setUp(self):
        cache = ROOT / "Cache"
        cache.mkdir(exist_ok=True)
        owner = Path(os.environ.get("UNITY_TASK_RUN", cache))
        if owner.parent != cache or not owner.name.startswith("temp-"):
            owner = cache
        fixture = tempfile.TemporaryDirectory(dir=owner, prefix="temp-unity-workspace-test-")
        self.addCleanup(fixture.cleanup)
        self.project = Path(fixture.name) / "Game"
        self.assets = self.project / "Assets"
        self.assets.mkdir(parents=True)
        (self.project / ".gitignore").write_text("/Cache/\n", encoding="utf-8")
        self.run = self.project / "Cache/temp-test"
        self.run.mkdir(parents=True)

    def workspace(self, operation, *args, success=True):
        target = [] if operation == "review" else ["--run", self.run]
        return command(WORKSPACE, operation, "--project", self.project, *target, *args,
                       cwd=self.project, success=success)

    def begin(self):
        return json.loads(self.workspace("begin", "--task", "workspace-case").stdout)

    def test_relative_outputs_temp_and_child_exit_status(self):
        record = self.begin()
        child = """import json, os, sys, tempfile
from pathlib import Path
run = Path(os.environ['UNITY_TASK_RUN'])
assert Path.cwd().samefile(run)
assert Path(tempfile.gettempdir()).samefile(run / 'tmp')
with tempfile.TemporaryDirectory() as fixture:
    assert Path(fixture).resolve(strict=True).parent == run / 'tmp'
assert all(Path(os.environ[key]).samefile(run / 'tmp') for key in ('TMP', 'TEMP', 'TMPDIR'))
assert Path(os.environ['UPM_CACHE_ROOT']).samefile(run / 'upm')
Path('report.json').write_text(json.dumps(os.environ['UNITY_TEST_ASSET_TAG']))
sys.exit(17)
"""
        result = self.workspace("exec", "--", sys.executable, "-B", "-c", child, success=False)
        self.assertEqual(result.returncode, 17, result.stderr)
        self.assertEqual(json.loads((self.run / "report.json").read_text(encoding="utf-8")), record["asset_tag"])
        self.assertFalse((self.project / "report.json").exists())
        self.assertEqual(self.begin(), record)
        self.assertNotEqual(self.workspace("begin", "--task", "another-owner", success=False).returncode, 0)

    def test_native_ipc_path_still_refers_to_task_tmp(self):
        self.begin()
        child = """import os
from pathlib import Path
directory = Path(os.environ['UNITY_TASK_RUN']) / 'tmp'
assert all(Path(os.environ[key]).samefile(directory) for key in ('TMP', 'TEMP', 'TMPDIR'))
assert list(directory.iterdir()) == []
"""
        self.workspace("exec", "--native-ipc", "--", sys.executable, "-B", "-c", child)

    def test_review_lists_same_day_and_older_tagged_runs_without_removing_them(self):
        self.assertEqual(json.loads(self.workspace("review").stdout), [])
        (self.run / "unmarked.txt").touch()
        self.assertNotEqual(self.workspace("begin", "--task", "another-owner", success=False).returncode, 0)
        self.run = self.run.with_name("temp-yesterday")
        self.run.mkdir()
        record = self.begin()
        self.assertEqual(json.loads(self.workspace("review").stdout), [record])
        record["started"] = (date.today() - timedelta(days=1)).isoformat()
        record["external"] = [{"path": "still in use", "owner": "native test"}]
        (self.run / "unity-task.json").write_text(json.dumps(record), encoding="utf-8")
        self.assertEqual(json.loads(self.workspace("review").stdout), [record])
        self.assertTrue(self.run.is_dir())
        self.assertTrue((self.run.parent / "temp-test/unmarked.txt").is_file())
        broken = self.run.with_name("temp-unreadable")
        broken.mkdir()
        (broken / "unity-task.json").write_text("{", encoding="utf-8")
        rows = json.loads(self.workspace("review").stdout)
        self.assertTrue(any(row.get("run") == broken.name and row.get("pending") for row in rows))

    def test_begin_checks_existing_receipts_and_excludes_its_own_run(self):
        same_day = self.begin()
        self.run = self.run.with_name("temp-older")
        self.run.mkdir()
        older = self.begin()
        older["started"] = (date.today() - timedelta(days=1)).isoformat()
        (self.run / "unity-task.json").write_text(json.dumps(older), encoding="utf-8")

        self.run = self.run.with_name("temp-new")
        self.run.mkdir()
        for _ in range(2):
            result = self.workspace("begin", "--task", "new-task")
            self.assertCountEqual(json.loads(result.stderr)["previous_unity_runs"], [same_day, older])
            receipt = json.loads(result.stdout)
            self.assertEqual(receipt, json.loads((self.run / "unity-task.json").read_text(encoding="utf-8")))
            self.assertEqual(receipt["task"], "new-task")
        self.assertCountEqual(json.loads(self.workspace("review").stdout), [same_day, older, receipt])

    def test_close_preserves_live_assets_metadata_and_open_resources(self):
        record = self.begin()
        authored = {"Hero.cs": b"// user edit", "Hero.cs.meta": b"guid: user-script",
                    "Hero.png": b"user image", "Hero.png.meta": b"guid: user-image"}
        for name, data in authored.items():
            (self.assets / name).write_bytes(data)
        live = self.assets / record["asset_tag"]
        live.mkdir()
        (live / "user-edit.cs").write_bytes(b"user change")
        self.assertNotEqual(self.workspace("close", "--check-only", success=False).returncode, 0)
        self.assertEqual((live / "user-edit.cs").read_bytes(), b"user change")
        (live / "user-edit.cs").unlink()
        live.rmdir()
        meta = live.with_suffix(".meta")
        meta.touch()
        self.assertNotEqual(self.workspace("close", "--check-only", success=False).returncode, 0)
        meta.unlink()
        receipt = self.run / "unity-task.json"
        record["external"] = [{"owner": "device", "id": "fixture-only"}]
        receipt.write_text(json.dumps(record), encoding="utf-8")
        self.assertNotEqual(self.workspace("close", "--check-only", success=False).returncode, 0)
        record["external"].clear()
        receipt.write_text(json.dumps(record), encoding="utf-8")
        self.assertTrue(json.loads(self.workspace("close", "--check-only").stdout)["external_released"])
        self.assertEqual({p.name: p.read_bytes() for p in self.assets.iterdir()}, authored)

    def test_rejects_wrong_root_and_linked_destinations(self):
        self.begin()
        wrong = command(WORKSPACE, "exec", "--project", self.project, "--run", self.assets, "--",
                        sys.executable, "-c", "raise AssertionError()", cwd=self.project, success=False)
        self.assertIn("direct child", wrong.stderr)
        try:
            (self.run / "tmp").symlink_to(self.assets, target_is_directory=True)
        except OSError as error:
            self.skipTest(f"Directory links unavailable: {error}")
        result = self.workspace("exec", "--", sys.executable, "-c", "open('escaped', 'w')", success=False)
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(list(self.assets.iterdir()), [])

    def test_next_day_close_removes_only_the_finished_run_through_the_registered_helper(self):
        cleanup = self.project / "cleanup_helper.py"
        cleanup.write_text(HELPER, encoding="utf-8")
        sibling = self.run
        (sibling / "active-input").touch()
        self.run = self.project / "Cache/temp-workspace-case-next-day"
        self.run.mkdir()
        record = self.begin()
        record["started"] = (date.today() - timedelta(days=1)).isoformat()
        (self.run / "unity-task.json").write_text(json.dumps(record), encoding="utf-8")
        fixture = self.run / "receiver/Assets" / record["asset_tag"]
        fixture.mkdir(parents=True)
        for name in ("Probe.cs", "Probe.cs.meta", "probe.png", "probe.png.meta"):
            (fixture / name).touch()
        fixture.with_suffix(".meta").touch()
        (self.assets / "Kept.png").write_bytes(b"game art")
        (self.assets / "Kept.png.meta").write_bytes(b"guid: kept")
        self.assertEqual(json.loads(self.workspace("review").stdout), [record])
        alone = self.workspace("close", success=False)
        self.assertNotEqual(alone.returncode, 0)
        self.assertIn("--cleanup-tool", alone.stderr)
        self.assertIn("--check-only", alone.stderr)
        self.assertTrue((fixture / "Probe.cs").is_file())
        (self.run / "busy").touch()
        busy = self.workspace("close", "--cleanup-tool", cleanup, success=False)
        self.assertNotEqual(busy.returncode, 0)
        self.assertFalse(json.loads(busy.stdout)["requested_complete"])
        self.assertTrue((fixture / "Probe.cs").is_file())
        (self.run / "busy").unlink()
        result = json.loads(self.workspace("close", "--cleanup-tool", cleanup).stdout)
        self.assertEqual(result, {"requested_complete": True, "task": "workspace-case", "phase": "delivery", "run": str(self.run)})
        self.assertFalse(os.path.lexists(self.run))
        self.assertEqual(json.loads(self.workspace("review").stdout), [])
        self.assertTrue((sibling / "active-input").is_file())
        self.assertEqual((self.assets / "Kept.png").read_bytes(), b"game art")
        self.assertEqual((self.assets / "Kept.png.meta").read_bytes(), b"guid: kept")

if __name__ == "__main__":
    unittest.main()
