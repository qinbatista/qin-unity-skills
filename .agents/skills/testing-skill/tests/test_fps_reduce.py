"""Verify the shipped fps reduce reader and the route used for real game traces."""
import json
import os
import re
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[4]
PACK = ROOT / "plugins/qin-unity-skills/skills"
CODE = PACK / "unity-code-skill/scripts"
TESTING = PACK / "unity-testing-skill"
sys.path.insert(0, str(CODE))
from hidden_process import hidden_process_options


def invoke(tool, *args):
    return subprocess.run([sys.executable, "-B", str(tool), *args], encoding="utf-8",
                          env=dict(os.environ, QIN_SKILLS_OFFLINE="1"), timeout=20,
                          capture_output=True, **hidden_process_options())


class FpsReduceTests(unittest.TestCase):
    def trace(self, csv, fps="60", invalid=False):
        with tempfile.TemporaryDirectory() as folder:
            source = Path(folder) / "frames.csv"
            source.write_text(csv, encoding="utf-8")
            run = invoke(TESTING / "scripts/fps_reduce.py", str(source), "--fps", fps)
            if invalid:
                self.assertEqual(run.returncode, 2, run)
                self.assertNotIn("Traceback", run.stderr)
            else:
                self.assertEqual(run.returncode, 0, run.stderr)
                return json.loads(run.stdout)

    def test_drop_and_leak_routes(self):
        for task in ("fps reduce", "FPS-Reduce", "fps_reduce", "掉帧诊断", "游戏越玩越卡",
                     "检查内存泄漏造成的掉帧和 GC 卡顿", "关卡重开后内存不回落", "排查 GC.Collect",
                     "持续掉帧，怀疑内存泄漏", "Why is frame rate decreasing after five rounds?",
                     "GC 停顿", "Investigate a memory leak", "FPS drops after restarting",
                     "Stutter during garbage collection", "Profile GC pauses"):
            with self.subTest(task=task):
                run = invoke(CODE / "read_topic.py", "--task", task)
                self.assertEqual(run.returncode, 0, run.stderr)
                self.assertIn("掉帧诊断 · fps reduce", run.stdout)
                self.assertIn("fps_reduce.py", run.stdout)
                self.assertIn("references/fps-reduce.md#diagnose-frame-drops", run.stdout)
                self.assertEqual(re.findall(r" site ([\w-]+) --no-open", run.stdout), ["frames"])
                self.assertNotIn("ensure_mobile_frame_pacing.py", run.stdout)
                self.assertNotIn("replay_cases.py", run.stdout)
        for task, related in (("查掉帧和发热降档策略", "pacing"), ("GC.Alloc spikes in a temporary list", "alloc")):
            run = invoke(CODE / "read_topic.py", "--task", task)
            self.assertEqual(run.returncode, 0, run.stderr)
            self.assertEqual(re.findall(r" site ([\w-]+) --no-open", run.stdout), ["frames", related])
        for label in ("fps reduce", "掉帧诊断", "Frame Pacing", "帧率控制", "帧率控制 · Frame Pacing"):
            run = invoke(CODE / "optimization_link.py", "site", label, "--no-open")
            self.assertEqual(run.returncode, 0, run.stderr)
            self.assertTrue(run.stdout.strip().endswith("#case=60"), run.stdout)
        for task in ("不要排查掉帧", "Translate fps reduce", "只改 GC 卡顿标签的颜色",
                     "每帧临时列表导致 GC 分配", "检查手机帧率策略归属和节电"):
            with self.subTest(task=task):
                run = invoke(CODE / "read_topic.py", "--task", task)
                self.assertEqual(run.returncode, 0, run.stderr)
                self.assertNotIn("fps_reduce.py", run.stdout)
        guide = invoke(CODE / "read_topic.py", "testing", "references/fps-reduce.md#diagnose-frame-drops")
        self.assertEqual(guide.returncode, 0, guide.stderr)
        self.assertIn("GC.Alloc", guide.stdout)
        self.assertIn("Memory Profiler", guide.stdout)
        for name in ("assets/FpsReduce/FpsReduceCapture.cs", "assets/FpsReduce/FrameTriagePolicy.cs",
                     "assets/FpsReduce/Usage.md", "scripts/fps_reduce.py", "references/fps-reduce.md"):
            self.assertEqual((TESTING / name).read_bytes(), (ROOT / "unity-testing-skill" / name).read_bytes())

    def test_gc_coverage_and_strict_thresholds(self):
        report = self.trace("frame,frame_ms,gc_alloc_bytes,gc_collections,gc_pause_ms\n"
                            "1,12,4096,1,0.3\n2,20,64,0,\n3,20.001,,1,3.5\n4,16,0,0,0\n")
        self.assertEqual((report["over_budget"], report["over_120_percent"]), (2, 1))
        self.assertEqual((report["median_ms"], report["p95_ms"], report["p99_ms"]), (18, 20.001, 20.001))
        self.assertEqual(report["worst"][0]["frame"], 3)
        missed = report["gc"]["over_budget"]
        self.assertEqual(missed["gc_alloc_bytes"]["observed_frames"], 1)
        self.assertEqual(missed["gc_pause_ms"]["top_frame_ids"], [3])
        self.assertEqual(report["gc"]["within_budget"]["gc_collections"]["positive_frames"], 1)
        self.assertEqual(self.trace("frame,frame_ms\n3,10", "100")["over_budget"], 0)

    def test_allocation_only_and_reservation_are_inconclusive(self):
        report = self.trace("frame,frame_ms,gc_alloc_bytes,checkpoint,managed_used_bytes,managed_reserved_bytes\n"
                            "1,35,64000,1,100,1000\n2,8,0,1,120,2000\n3,8,0,1,100,3000\n")
        self.assertIsNone(report["gc"]["over_budget"]["gc_pause_ms"]["positive_frames"])
        self.assertEqual(report["memory"]["managed_used_bytes"]["trend"], "mixed_or_flat")
        self.assertEqual(report["memory"]["managed_reserved_bytes"]["trend"], "strictly_rising")
        self.assertNotIn("post-collection", str(report["follow_up"]))
        self.assertIn("unknown", str(report["follow_up"]))

    def test_matched_growth_requires_retained_references(self):
        report = self.trace("frame,frame_ms,checkpoint,live_objects,managed_used_bytes\n"
                            "1,8,1,2,10\n2,8,0,100,900\n3,8,1,3,\n4,8,1,4,40\n")
        self.assertEqual(report["checkpoint_frames"], [1, 3, 4])
        self.assertEqual(report["memory"]["live_objects"]["delta"], 2)
        self.assertEqual(report["memory"]["managed_used_bytes"]["trend"], "insufficient")
        self.assertIn("cannot prove a leak", str(report["follow_up"]))
        self.assertEqual(report["over_budget"], 0)

    def test_invalid_trace_or_budget(self):
        for body in ("", "1,0", "2,12\n2,13", "1,nan", "1,inf", "1,-1", "1,1,3", "2,10\n1,10"):
            self.trace("frame,frame_ms\n" + body, invalid=True)
        for fps in ("0", "-2", "inf", "nan"):
            self.trace("frame,frame_ms\n1,10", fps, invalid=True)


if __name__ == "__main__":
    unittest.main()
