"""Exercise the offline Animator handoff diagnostic."""

import importlib.util
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[4] / "unity-animation-skill/scripts/check_transition.py"
SPEC = importlib.util.spec_from_file_location("check_transition", SCRIPT)
diagnostic = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(diagnostic)


class TransitionTest(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.folder = Path(directory.name)

    def trace(self, data, name="after"):
        path = self.folder / (name + ".csv")
        path.write_text(data, encoding="utf-8-sig")
        return path

    def test_contact_release(self):
        header = "frame,x,y,anim_x,anim_y,event\n"
        before = self.trace(header + "8,0,6,0,0,\n9,1,6,1,0,move\n10,2,0,2,0,\n", "before")
        after = self.trace(header + "8,0,6,0,0,\n9,1,3,1,0,move\n10,2,0,2,0,\n")
        result = diagnostic.compare(after, before)
        self.assertEqual(result["before"]["correction"]["step"], {"frame": 10, "magnitude": 6})
        self.assertEqual(result["before"]["animator"]["step_change"]["magnitude"], 0)
        self.assertEqual(result["before"]["displayed"]["step_change"]["magnitude"], 6)
        self.assertEqual(result["after"]["displayed"]["step_change"]["magnitude"], 0)

    def test_pose_reversal_in_depth(self):
        path = self.trace("frame,x,y,z,anim_x,anim_y,anim_z\n"
                          "4,1,2,0,1,2,0\n5,1,2,3,1,2,3\n6,1,2,0,1,2,0\n")
        result = diagnostic.compare(path)["after"]
        self.assertEqual(result["animator"]["step_change"], {"frame": 6, "magnitude": 6})
        self.assertEqual(result["correction"]["step"]["magnitude"], 0)

    def test_clock_hold_and_phase_wrap(self):
        path = self.trace("frame,x,y,source_time,source_weight,phase\n"
                          "1,0,0,0,1,.98\n2,1,0,.1,.8,.02\n3,2,0,.1,.5,.01\n4,3,0,.1,0,.99\n")
        result = diagnostic.compare(path)["after"]
        self.assertEqual(result["held_source_frames"], [3])
        self.assertAlmostEqual(result["phase_step"]["magnitude"], .04)
        self.assertEqual(result["phase_step"]["frame"], 2)

    def test_unmatched_capture(self):
        data = "frame,x,y,event\n8,0,0,\n9,1,0,move\n10,2,0,\n"
        before = self.trace(data, "before")
        for changed in (data.replace("move", "jump"), data + "11,3,0,\n",
                        data.replace(",event", ",phase").replace(",\n", ",0\n").replace("move", "0")):
            with self.subTest(changed=changed), self.assertRaisesRegex(ValueError, "match"):
                diagnostic.compare(self.trace(changed), before)

    def test_reject_incomplete_measurements(self):
        data = "frame,x,y\n0,0,0\n1,1,0\n2,2,0\n"
        for bad in (data.replace("2,2", "3,2"), data.replace("2,2", "2,nan"), data[:-6],
                    data.replace(",y", ",x"), data.replace(",y", ",y,anim_x"),
                    data.replace(",y", ",y,source_time"), data.replace("1,1,0", "1,1")):
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                diagnostic.compare(self.trace(bad))


if __name__ == "__main__":
    unittest.main()
