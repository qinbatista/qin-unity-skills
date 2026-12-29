"""Level 2. Check the RockImpact editor selection, exact imports and receiver locks."""
from pathlib import Path
import hashlib
import json
import sys
import tempfile
import unittest

SCRIPTS = Path(__file__).resolve().parents[4] / "unity-effects-skill/scripts"
sys.path.insert(0, str(SCRIPTS))
import fluid_mixer
import replay_fluids as replay


class ReuseVersions(unittest.TestCase):
    def test_hub_and_custom_paths(self):
        mac = Path("Hub/Editor/6000.7.0f1/Unity.app")
        windows = Path("Hub/Editor/6000.7.0f1/Editor/Unity.exe")
        custom = Path("Local/Unity.app")
        self.assertEqual(replay.editor_profile(mac/"Contents/MacOS/Unity", "reuse", None), (mac, "6000.7.0f1"))
        self.assertEqual(replay.editor_profile(windows, "reuse", None), (windows, "6000.7.0f1"))
        self.assertEqual(replay.editor_profile(custom, "reuse", "6000.7.0f1"), (custom, "6000.7.0f1"))
        self.assertEqual(replay.editor_profile(custom, "all", None), (custom, "6000.6.7f1"))
        with self.assertRaisesRegex(ValueError, "requested"):
            replay.editor_profile(mac, "reuse", "6000.6.7f1")
        with self.assertRaisesRegex(ValueError, "Unsupported"):
            replay.editor_profile(Path("Hub/6000.7.1f1/Unity.app"), "reuse", None)
        for case in ("all", "gallery", "spells"):
            with self.assertRaisesRegex(ValueError, "only for --case reuse"):
                replay.editor_profile(mac, case, None)

    def test_exact_import_matrix(self):
        release = {path.as_posix(): value for path, value in fluid_mixer.template_files().items()}
        imported = release.copy()
        # Independently derive the three observed URP 17.7 serializations from the release.
        for name in ("FluidSurface.mat", "OriginalFluidSurface.mat", "TopDown/TopDownSurface.mat"):
            data = (fluid_mixer.TEMPLATE/name).read_bytes()
            data = data.replace(b"  version: 10\n", b"  version: 11\n")
            for key in (b"m_Name:", b"m_LockedProperties:"):
                data = data.replace(key + b"\n", key + b" \n")
            data = data.replace(b"b: 0.590,", b"b: 0.59,")
            imported[name] = hashlib.sha256(data).hexdigest()
        replay.verify_imports("6000.6.7f1", release, release)
        replay.verify_imports("6000.7.0f1", imported, imported)
        with self.assertRaisesRegex(RuntimeError, "receiver A"):
            replay.verify_imports("6000.6.7f1", imported, imported)
        with self.assertRaisesRegex(RuntimeError, "receiver B"):
            replay.verify_imports("6000.7.0f1", imported, release)
        for path in ("FluidSurface.mat", "OriginalFluidSurface.mat", "TopDown/TopDownSurface.mat",
                     "FluidMixController.cs", "extra.asset"):
            changed = {**imported, path: "0"*64}
            with self.assertRaisesRegex(RuntimeError, "receiver A"):
                replay.verify_imports("6000.7.0f1", changed, changed)
        missing = imported.copy()
        del missing["FluidSurface.mat"]
        with self.assertRaisesRegex(RuntimeError, "receiver B"):
            replay.verify_imports("6000.7.0f1", imported, missing)

    def test_engine_and_package_lock(self):
        with tempfile.TemporaryDirectory() as tmp:
            project = Path(tmp)
            (project/"Packages").mkdir()
            lock = project/"Packages/packages-lock.json"
            log = project/"play.log"
            for version, graphics, framework in (("6000.6.7f1", "17.6.0", "1.8.0"), ("6000.7.0f1", "17.7.0", "1.9.0")):
                packages = replay.PROFILES[version]
                for name in ("render-pipelines.universal", "shadergraph", "visualeffectgraph"):
                    self.assertEqual(packages["com.unity."+name], graphics)
                self.assertEqual(packages["com.unity.test-framework"], framework)
                actual = {name: {"version": value} for name, value in packages.items()}
                lock.write_text(json.dumps({"dependencies": actual}), encoding="utf-8")
                marker = f"Initialize engine version: {version} (revision)\n"
                log.write_text(marker, encoding="utf-8")
                replay.verify_receiver(project, log, version)
                for invalid in ("", marker*2, "Initialize engine version: 6000.1.0f1\n"):
                    log.write_text(invalid, encoding="utf-8")
                    with self.assertRaisesRegex(RuntimeError, "Expected Unity"):
                        replay.verify_receiver(project, log, version)
                log.write_text(marker, encoding="utf-8")
                actual["com.unity.shadergraph"]["version"] = "17.0.0"
                lock.write_text(json.dumps({"dependencies": actual}), encoding="utf-8")
                with self.assertRaisesRegex(RuntimeError, "shadergraph"):
                    replay.verify_receiver(project, log, version)


if __name__ == "__main__":
    unittest.main()
