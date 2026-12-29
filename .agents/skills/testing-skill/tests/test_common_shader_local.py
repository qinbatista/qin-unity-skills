"""Exercise the offline preview, editable template and game handoff from the shipped package."""

import base64
import json
import re
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urljoin
from urllib.request import ProxyHandler, build_opener
from zipfile import ZipFile

PROJECT = Path(__file__).resolve().parents[4]
PACK = PROJECT / "plugins/qin-unity-skills/skills"
SHADER = PACK / "unity-shader-skill"
PREVIEW = SHADER / "assets/LightingLab/preview"
SCRIPT = SHADER / "scripts/common_shader.py"
sys.path.insert(0, str(PACK / "unity-code-skill/scripts"))
from hidden_process import hidden_process_options


class LocalCommonShader(unittest.TestCase):
    def setUp(self):
        scratch = tempfile.TemporaryDirectory()
        self.addCleanup(scratch.cleanup)
        self.work = Path(scratch.name).resolve()
        self.command = [sys.executable, "-B", str(SCRIPT)]

    def run_tool(self, *args, success=True):
        result = subprocess.run(self.command + list(args), cwd=self.work, capture_output=True, encoding="utf-8",
                                timeout=15, **hidden_process_options())
        self.assertEqual(result.returncode == 0, success, result.stderr)
        return result.stdout.strip()

    def test_installed_file_url_and_relative_inputs(self):
        page = PREVIEW / "index.html"
        self.assertEqual(self.run_tool("--demo", "--case", "material"), page.as_uri() + "?case=material")
        self.assertEqual(self.run_tool("--demo"), page.as_uri() + "?case=base")
        for mode in ("base", "point", "normal", "mask", "emission", "final", "hdr", "all"):
            self.assertEqual(self.run_tool("--demo", "--case", mode), page.as_uri() + "?case=" + mode)
        self.assertFalse(list(self.work.iterdir()))
        html = page.read_text(encoding="utf-8")
        for name in re.findall(r'(?:href|src|data-image)="([^"#]+)"', html):
            path = (PREVIEW / name).resolve()
            self.assertIn(SHADER, path.parents)
            self.assertTrue(path.is_file(), name)
        for path in (page, PREVIEW / "lab.js", PREVIEW / "lab.css", PREVIEW / "pieces.js"):
            self.assertNotRegex(path.read_text(encoding="utf-8").replace('xmlns="http://www.w3.org/2000/svg"', ""), r"https?://")
        for asset in (SHADER / "assets/LightingLab").rglob("*"):
            if asset.is_file():
                self.assertEqual(asset.read_bytes(), (PROJECT / asset.relative_to(PACK)).read_bytes())
        builder = (PROJECT / "docs/ui-guide/build.py").read_text(encoding="utf-8")
        self.assertNotIn("build_lighting", builder)
        self.assertNotIn('href="lighting/', builder)

    def test_fox_chapters_and_parts(self):
        source = (PREVIEW / "lab.js").read_text(encoding="utf-8")
        slices = (PREVIEW / "pieces.js").read_text(encoding="utf-8")
        self.assertEqual(re.findall(r'\{id:"(\w+)", title:', slices),
                         ["fox", "bell", "window", "lantern", "pot", "cat", "path", "shop", "forest", "bolt"])
        page = (PREVIEW / "index.html").read_text(encoding="utf-8")
        stages = ["base", "point", "normal", "mask", "emission", "final"]
        self.assertEqual(re.findall(r'data-scene="(\w+)"', page), stages)
        self.assertEqual({p.stem for p in PREVIEW.glob("*.mp4")}, set(stages))
        self.assertEqual({p.stem for p in (PREVIEW / "plates").glob("*.webp")}, set(stages))
        self.assertEqual(page.count("<button "), 6)
        labels = re.findall(r'<span lang="zh">([^<]+)</span> <span lang="en">([^<]+)</span>', page)
        self.assertEqual(labels, [("全局光", "Global Light"), ("点光源", "Point Light"),
                                  ("法线", "Normal Map"), ("遮罩", "Mask Map"),
                                  ("自发光", "Emission"), ("最终效果", "Final")])
        self.assertEqual(page.count("<input "), 1)
        self.assertIn('id="wipe"', page)
        for removed in ("<figcaption", "videoButton", 'id="tools"', 'id="pair"', 'id="reset"'):
            self.assertNotIn(removed, page)
        for cue in ("playReference", "film.onended", "Moonlight sets", "Current ·", "Dim ·", "Previous ·"):
            self.assertNotIn(cue, source)
        self.assertNotIn("pieces.js", page)
        seconds = 0
        for stage, count in zip(stages, (240, 300, 300, 300, 300, 360)):
            seconds += count // 30
            self.assertEqual((PREVIEW / "plates" / (stage + ".webp")).read_bytes()[8:12], b"WEBP")
            data = (PREVIEW / (stage + ".mp4")).read_bytes()
            self.assertEqual(data[4:8], b"ftyp")
            self.assertIn(b"avc1", data)
            self.assertNotIn(b"soun", data)
            box = data.index(b"avc1",data.index(b"stsd"))
            self.assertEqual(int.from_bytes(data[box+28:box+30],"big"), 1440)
            self.assertEqual(int.from_bytes(data[box+30:box+32],"big"), 810)
            samples = data.index(b"stsz") + 12
            self.assertEqual(int.from_bytes(data[samples:samples+4], "big"), count)

        self.assertEqual(seconds, 60)

    def test_only_final_uses_the_uninterrupted_camera_take(self):
        page = (PREVIEW / "index.html").read_text(encoding="utf-8")
        script = (PREVIEW / "lab.js").read_text(encoding="utf-8")
        videos = re.findall(r"<video\b[^>]*>", page)
        self.assertEqual(len(videos), 1)
        self.assertIn('preload="none"', videos[0])
        for attribute in ("muted", "playsinline", "hidden"):
            self.assertIn(attribute, videos[0])
        self.assertNotRegex(videos[0], r"\b(autoplay|controls|loop|src)\b")
        self.assertEqual(re.findall(r'"([^"]+\.mp4)"', script), ["final.mp4"])
        self.assertIn('if (key === "final") showFinal()', script)
        self.assertIn('motion.addEventListener("ended", repeat', script)
        self.assertIn('motion.currentTime = takeStart', script)
        self.assertIn('URL.revokeObjectURL', script)
        self.assertIn('stopMotion()', script.split("wipe.onpointerdown =")[1].split("function move")[0])

        # The chapter opens with a four-second wipe and a two-second close-up.
        # Confirm that the first frame of the full view is independently seekable.
        start = int(re.search(r"const takeStart = (\d+);", script).group(1))
        self.assertEqual(start, 6)
        data = (PREVIEW / "final.mp4").read_bytes()
        table = data.index(b"stss") + 8
        count = int.from_bytes(data[table:table+4], "big")
        sync = {int.from_bytes(data[i:i+4], "big") for i in range(table+4, table+4+count*4, 4)}
        self.assertIn(start * 30 + 1, sync)

    def test_manual_light_samples(self):
        player = (PREVIEW / "lab.js").read_text(encoding="utf-8")
        source = (PREVIEW / "signals.js").read_text(encoding="utf-8")
        keys = {"moon", "flash", "emission"}
        keys.update(f"{name}{n}{i}" for name, count in (("point", 5), ("lamp", 3))
                    for n in range(3) for i in range(count))
        data = json.loads(source.split("const signals = ", 1)[1].strip().removesuffix(";"))
        self.assertEqual(set(data), keys)
        self.assertEqual(len({image for x, y, peak, image in data.values()}), len(keys))
        for name, (x, y, peak, image) in data.items():
            self.assertTrue(0 <= x < 1672 and 0 <= y < 941 and 0 < peak < 10, name)
            decoded = base64.b64decode(image, validate=True)
            self.assertEqual(decoded[8:12], b"WEBP", name)
            self.assertEqual(int.from_bytes(decoded[4:8], "little") + 8, len(decoded))
        for key in ("moon", "point", "radius", "normal", "mask", "emission", "bell", "glass", "door", "bloom"):
            self.assertIn(f"{key}:[", player)
        for cue in ("wipe.onpointerdown", "wipe.onpointermove", "wipe.onpointerup",
                    "wipe.onkeydown", "adjust(key, initial", "splits[active] = percent"):
            self.assertIn(cue, player)
        self.assertIn('lightMixer.draw($("prior"), active - 1, values)', player)
        self.assertIn('lightMixer.draw($("result"), active, values)', player)

    def test_reference_frames_for_gallery_and_shader_examples(self):
        names = {"all-57", "all-59", "all-61", "all-63", "normal-0-6", "normal-1-6",
                 "mask-0-4", "mask-1-0", "mask-1-4", "hdr-0-4", "hdr-1-0", "hdr-1-4"}
        self.assertEqual(names, {p.stem for p in PREVIEW.glob("*.webp")})
        for name in names:
            self.assertEqual((PREVIEW / (name + ".webp")).read_bytes()[8:12], b"WEBP", name)
        for solo, combined in (("mask-1-0", 59), ("mask-1-4", 63), ("hdr-1-0", 57), ("hdr-1-4", 59)):
            self.assertEqual((PREVIEW / (solo + ".webp")).read_bytes(), (PREVIEW / f"all-{combined}.webp").read_bytes())

    def test_kit_and_game_have_identical_sources(self):
        game = self.work / "New 2D game"
        (game / "Assets").mkdir(parents=True)
        (game / "ProjectSettings").mkdir()
        (game / "ProjectSettings/ProjectVersion.txt").write_text("m_EditorVersion: 6000.7.0f1\n", encoding="utf-8")
        root = Path(self.run_tool("--project", game))
        self.assertEqual(root, game / "Assets/Rendering/CommonShader")
        self.assertEqual(self.run_tool("--project", game), str(root))
        kit = Path(self.run_tool("--export-kit", "Teaching kit.zip"))
        self.run_tool("--export-kit", str(kit), success=False)
        files = {"CommonShader/" + p.relative_to(root).as_posix(): p.read_bytes() for p in root.rglob("*") if p.is_file()}
        self.assertEqual(len(files), 9)
        self.assertFalse(any(p.suffix not in (".shader", ".cs") for p in game.rglob("*") if p.is_file() and "Assets" in p.parts))
        with ZipFile(kit) as lesson, ZipFile(PREVIEW / "CommonShader.zip") as package:
            self.assertEqual(set(package.namelist()), files.keys())
            self.assertEqual(len(lesson.namelist()), 19)
            for key, data in files.items():
                self.assertEqual(lesson.read("LanternLab/" + key), data)
                self.assertEqual(package.read(key), data)
            for png in (PREVIEW.parent).rglob("*.png"):
                self.assertEqual(lesson.read("LanternLab/Art/" + png.name), png.read_bytes())
            for link in re.findall(r"\]\((.*?)\)", lesson.read("README.md").decode()):
                self.assertIn(link, lesson.namelist())
        modified = root / "CommonShader.shader"
        modified.write_text("// Game-owned shader", encoding="utf-8")
        self.run_tool("--project", game, success=False)
        self.assertEqual(modified.read_text(encoding="utf-8"), "// Game-owned shader")

    def test_optional_audit_and_builder(self):
        game = self.work / "New game"
        (game / "Assets").mkdir(parents=True)
        (game / "ProjectSettings").mkdir()
        (game / "ProjectSettings/ProjectVersion.txt").write_text("m_EditorVersion: 6000.7.0f1\n", encoding="utf-8")
        root = Path(self.run_tool("--project", game))
        args = ("--project", game, "--with-lighting-tools")
        self.assertEqual(self.run_tool(*args), str(root))
        self.assertEqual(self.run_tool(*args), str(root))
        for name in ("QinLight2DAudit.cs", "QinLight2DMapBuilder.cs"):
            self.assertEqual((root / "Editor" / name).read_bytes(), (SHADER / "assets/Editor" / name).read_bytes())
        (root / "Editor" / name).write_bytes(b"// Game customization")
        self.run_tool(*args, success=False)
        self.assertEqual((root / "Editor" / name).read_bytes(), b"// Game customization")
        self.run_tool("--with-lighting-tools", "--demo", success=False)

    def test_loopback_page_only_exposes_the_preview(self):
        process = subprocess.Popen(self.command + ["--serve", "--case", "mask"], cwd=self.work, stdout=subprocess.PIPE,
                                   encoding="utf-8", **hidden_process_options())
        try:
            url = process.stdout.readline().strip()
            self.assertRegex(url, r"^http://127\.0\.0\.1:\d+/LightingLab/preview/index.html\?case=mask$")
            browser = build_opener(ProxyHandler({}))
            for path in ("index.html", "lab.js", "mixer.js", "signals.js", "pieces.js", "../BaseMap.jpg", "../Courier.png", "maps/TeaHouseEmission.png",
                         "base.mp4", "point.mp4", "plates/base.webp", "plates/point.webp", "normal.mp4", "mask.mp4", "emission.mp4", "final.mp4", "mask-0-4.webp", "CommonShader.zip"):
                with browser.open(urljoin(url, path), timeout=5) as stream:
                    self.assertEqual(stream.read(), (PREVIEW / path).read_bytes())
            for path in ("../../", "../../CommonShader/CommonShader.shader", "../", "../../scripts/common_shader.py"):
                with self.assertRaises(HTTPError) as error:
                    browser.open(urljoin(url, path), timeout=5)
                self.assertEqual(error.exception.code, 404)
                error.exception.close()
        finally:
            process.terminate()
            process.wait(timeout=10)
            process.stdout.close()
