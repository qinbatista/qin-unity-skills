"""Exercise the installed Qin Unity handoff without a network dependency."""

from pathlib import Path
import hashlib
import html
import json
import struct
import re
import runpy
import subprocess
import sys
import tempfile
import textwrap
import unittest
import zipfile
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.parse import urljoin
from urllib.request import ProxyHandler, build_opener

PROJECT = Path(__file__).resolve().parents[4]
PACK = PROJECT / "plugins/qin-unity-skills/skills"
sys.path.insert(0, str(PACK / "unity-code-skill/scripts"))
import companion_checkout as checkout
import optimization_link as link
from hidden_process import hidden_process_options
from read_topic import read_topic


class OptimizationLinkTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.home = Path(temp.name).resolve()
        self.group = self.home / ".agents/skills/qin-unity-skills"
        self.dest = self.group / "Cache/remote-qin-optimization-skill"
        change = patch.object(checkout, "GROUP", self.group)
        change.start()
        self.addCleanup(change.stop)

    def fixture(self, origin=link.REPOSITORY.remote):
        self.dest.mkdir(parents=True)
        checkout.git(self.dest, "init", "-q", "-b", "main")
        checkout.git(self.dest, "remote", "add", "origin", origin)
        for file in ["SKILL.md", "index.html", "site/cases.js", "site/app.js", "requirements.txt",
                     *(domain + "/GUIDE.md" for domain in link.DOMAINS)]:
            target = self.dest / file
            target.parent.mkdir(exist_ok=True, parents=True)
            target.write_text("# Test\n\n## Choose an operation\n\nFirst handoff.\n", encoding="utf-8")
        return self.dest

    def test_every_local_page_shares_the_gallery_theme(self):
        gallery = Path("unity-performance-skill/assets/CaseLibrary")
        preview = Path("unity-shader-skill/assets/LightingLab/preview")
        theme = (PROJECT / gallery / "theme.css").read_bytes()
        for folder in (gallery, preview):
            source = PROJECT / folder
            self.assertEqual(theme, (source / "theme.css").read_bytes())
            self.assertEqual(theme, (PACK / folder / "theme.css").read_bytes())
            for page in source.rglob("*.html"):
                links = re.findall(r'<link rel="stylesheet" href="([^"]+)"', page.read_text(encoding="utf-8"))
                sheets = [(page.parent / href).resolve() for href in links]
                self.assertEqual(sheets.count(source / "theme.css"), 1, page)
                self.assertEqual(page.read_bytes(), (PACK / page.relative_to(PROJECT)).read_bytes())
                for sheet in sheets:
                    self.assertEqual(sheet.read_bytes(), (PACK / sheet.relative_to(PROJECT)).read_bytes())
                    if sheet.name != "theme.css":
                        self.assertNotIn("--bg:", sheet.read_text(encoding="utf-8"), sheet)

    def test_fixed_location_is_documented_in_all_installed_entries(self):
        self.assertEqual(link.REPOSITORY.destination(), self.dest)
        self.assertEqual(link.REPOSITORY.remote, "https://github.com/qinbatista/qin-optimization-skill.git")
        for domain in link.DOMAINS:
            text = (PACK / domain / "SKILL.md").read_text(encoding="utf-8")
            self.assertIn("~/.agents/skills/qin-unity-skills/Cache/remote-qin-optimization-skill/", text)
            self.assertIn("read_topic.py", text)
        self.assertIn("优化网站", read_topic("code", "references/global-skill-routing.md#choose-by-task"))
        self.assertFalse(self.group.exists())

    def test_single_image_intake_and_whole_review_share_the_same_owner(self):
        for domain in link.DOMAINS:
            entry = (PACK / domain / "SKILL.md").read_text(encoding="utf-8")
            self.assertIn("references/image-review.md#work-through-the-whole-game", entry)
            for flag in ("--asset", "--changed", "--check"):
                self.assertIn(flag, entry)
        intake = read_topic("assets", "references/texture-intake.md#select-the-workflow-and-scope")
        menu = read_topic("code", "references/global-skill-routing.md#choose-by-task")
        for flag in ("--asset", "--changed"):
            self.assertIn(flag, intake)
            self.assertIn(flag, menu)
        self.assertIn("极限优化", menu)
        self.assertFalse(self.dest.exists())

    def test_reviews_with_pillow_but_no_numpy_use_the_companion_environment(self):
        root = self.fixture()
        for domain, name in [("performance", "draw_calls.py"),
                             ("procedural-art", "image_review.py"), ("procedural-art", "sweep_effects.py"),
                             ("ui-art-optimization", "compact_ui.py"), ("ui-art-optimization", "audit_ui.py"),
                             ("ui-art-optimization", "replay.py")]:
            path = Path(f"unity-{domain}-skill/scripts") / name
            target = root / path
            target.parent.mkdir(exist_ok=True)
            target.write_text("raise AssertionError('wrong interpreter')", encoding="utf-8")
            with self.subTest(name=name), patch.object(link, "find_spec", side_effect=lambda m: m != "numpy" or None), \
                    patch.object(link, "environment", return_value="managed") as setup, \
                    patch.object(link.subprocess, "call", return_value=0) as call, \
                    patch.object(sys, "argv", ["legacy", "--help"]), self.assertRaises(SystemExit) as result:
                link.dispatch(dict(__file__=str(PACK / path), __name__="__main__"))
            self.assertEqual(result.exception.code, 0)
            setup.assert_called_once_with(root)
            self.assertEqual(call.call_args.args[0], ["managed", "-B", target, "--help"])

    def test_atlas_checker_forwards_samples_to_the_companion(self):
        root = self.fixture()
        path = Path("unity-performance-skill/scripts/atlas_check.py")
        target = root / path
        target.parent.mkdir()
        target.write_text("raise AssertionError('wrong interpreter')", encoding="utf-8")
        args = ["--current", "before", "--candidate", "trial"]
        with patch.object(link, "find_spec", return_value=None), \
                patch.object(link, "environment", return_value="managed") as setup, \
                patch.object(link.subprocess, "call", return_value=0) as call, \
                patch.object(sys, "argv", ["checks", *args]), self.assertRaises(SystemExit) as result:
            link.dispatch(dict(__file__=str(PACK / path), __name__="__main__"))
        self.assertEqual(result.exception.code, 0)
        setup.assert_called_once_with(root)
        self.assertEqual(call.call_args.args[0], ["managed", "-B", target, *args])

    def test_lighting_results_forward_live_project_and_recording(self):
        root = self.fixture()
        path = Path("unity-performance-skill/scripts/lighting_results.py")
        target = root / path
        target.parent.mkdir()
        target.write_text("import sys\nseen = sys.argv[1:]\n", encoding="utf-8")
        args = ["game directory", "game directory/LightingBench/Results"]
        with patch.object(sys, "path", list(sys.path)), patch.object(sys, "argv", ["checks", *args]):
            result = runpy.run_path(str(PACK / path), run_name="__main__")
        self.assertEqual(result["seen"], args)
        guide = read_topic("lighting","references/recording.md#check-the-current-inputs")
        self.assertIn(path.name, guide)

    def test_webgl_network_checks_use_the_live_companion_and_installed_routes(self):
        root = self.fixture()
        path = Path("unity-performance-skill/scripts/webgl_checks.py")
        target = root / path
        target.parent.mkdir()
        target.write_text("import sys\nfrom pathlib import Path\nseen = (Path(__file__), sys.argv[1:])\n", encoding="utf-8")
        with patch.object(sys, "path", list(sys.path)), patch.object(sys, "argv", ["checks", "--suite", "matrix"]):
            result = runpy.run_path(str(PACK / path), run_name="__main__")
        self.assertEqual(result["seen"], (target, ["--suite", "matrix"]))
        performance = (PACK / "unity-performance-skill/SKILL.md").read_text(encoding="utf-8")
        for guide in ("references/webgl-validation.md", "references/platform-delivery.md", path.name):
            self.assertIn(guide, performance)
        self.assertIn("references/webgl-validation.md#match-network-and-cpu-independently",
                      (PACK / "unity-testing-skill/SKILL.md").read_text(encoding="utf-8"))

    def test_web_content_launches_with_unitypy_and_forwards_the_matching_baseline(self):
        root = self.fixture()
        path = Path("unity-performance-skill/scripts/web_content.py")
        target = root / path
        target.parent.mkdir()
        target.write_text("raise AssertionError('wrong interpreter')", encoding="utf-8")
        self.assertTrue((PACK / path).is_file())
        args = ["new game.zip", "--before", "current game.zip"]
        with patch.object(link, "find_spec", side_effect=lambda m: m != "UnityPy" or None), \
                patch.object(link, "environment", return_value="managed") as setup, \
                patch.object(link.subprocess, "call", return_value=1) as call, \
                patch.object(sys, "argv", ["legacy", *args]), self.assertRaises(SystemExit) as result:
            link.dispatch(dict(__file__=str(PACK / path), __name__="__main__"))
        self.assertEqual(result.exception.code, 1)
        setup.assert_called_once_with(root)
        self.assertEqual(call.call_args.args[0], ["managed", "-B", target, *args])

    def test_first_operation_clones_once_then_reads_current_checkout(self):
        real = checkout.git
        clones = []

        def local(root, *args):
            if args[0] != "clone":
                return real(root, *args)
            self.assertTrue((self.group.parent / ".qin-unity-skills.install-lock").is_dir())
            self.assertEqual(args[1:], ("--branch", "main", "--", link.REPOSITORY.remote, str(self.dest)))
            clones.append(root)
            self.fixture()

        with patch.object(checkout, "git", local):
            self.assertIn("First handoff", read_topic("performance", "#choose-an-operation"))
            entry = self.dest / "unity-performance-skill/GUIDE.md"
            entry.write_text(entry.read_text(encoding="utf-8").replace("First handoff", "Local edit"), encoding="utf-8")
            self.assertIn("Local edit", read_topic("performance", "#choose-an-operation"))
        self.assertEqual(clones, [self.dest.parent])
        self.assertFalse((self.group.parent / ".qin-unity-skills.install-lock").exists())

    def test_path_does_not_download_and_failure_releases_installer_lock(self):
        with self.assertRaises(ValueError):
            link.resolve(install=False)
        self.assertFalse(self.group.exists())
        with patch.object(checkout, "git", side_effect=subprocess.CalledProcessError(1, "git")):
            with self.assertRaises(subprocess.CalledProcessError):
                link.resolve()
        self.assertFalse((self.group.parent / ".qin-unity-skills.install-lock").exists())

    def test_reject_unrelated_origin_or_partial_checkout(self):
        self.fixture("https://example.org/qinbatista/qin-optimization-skill")
        with self.assertRaisesRegex(ValueError, "origin"):
            link.resolve()
        checkout.git(self.dest, "remote", "set-url", "origin", link.REPOSITORY.remote)
        (self.dest / "index.html").unlink()
        with self.assertRaisesRegex(ValueError, "index.html"):
            link.resolve()

    def test_reject_redirected_cache(self):
        self.group.mkdir(parents=True)
        try:
            (self.group / "Cache").symlink_to(self.home, target_is_directory=True)
        except OSError as exc:
            self.skipTest(str(exc))
        with self.assertRaisesRegex(ValueError, "redirected"):
            link.resolve()

    def test_update_refuses_edits_without_fetch(self):
        self.fixture()
        with self.assertRaisesRegex(ValueError, "clean main"):
            link.update()
        self.assertTrue((self.dest / "SKILL.md").is_file())

    def test_legacy_module_reads_its_own_assets_and_arguments(self):
        root = self.fixture()
        path = Path("unity-performance-skill/scripts/webgl_size.py")
        target = root / path
        target.parent.mkdir()
        target.write_text("import sys\nfrom pathlib import Path\nresult = (Path(__file__), sys.argv[1:])\n", encoding="utf-8")
        with patch.object(sys, "path", list(sys.path)), patch.object(sys, "argv", ["old", "--example"]):
            result = runpy.run_path(str(PACK / path), run_name="__main__")
        self.assertEqual(result["result"], (target, ["--example"]))

    def test_asset_target_formats(self):
        root = PACK / "unity-performance-skill/assets/CaseLibrary"
        raw = (root / "formats/records.js").read_text(encoding="utf-8")
        records = json.loads(raw.removeprefix("const assetFormats = ").strip().removesuffix(";"))
        cases = {"texture", "slice", "ripple", "atlas", "gradient", "caps"}
        self.assertEqual(set(records), cases)
        files = {root / "shape.css", root / "shape.js", root / "rules/shape/index.html",
                 root / "sliced.css", root / "sliced.js", root / "platforms.css", root / "platforms.js",
                 root / "platform-picker.js", root / "formats/records.js"}
        raw = (root / "catalog.js").read_text(encoding="utf-8")
        for card in json.loads(raw.removeprefix("const catalog = ").strip().removesuffix(";")):
            page = (root / card["path"]).read_text(encoding="utf-8")
            for script in ("platform-picker.js", "platforms.js", "platforms.css", "formats/records.js"):
                self.assertEqual(page.count("../../" + script), int(card["id"] in cases | {"blocks", "shape"}))
            for asset in ("sliced.js", "sliced.css"):
                self.assertEqual(page.count("../../" + asset), int(card["id"] in {"slice", "caps"}))
            if card["id"] in cases:
                self.assertNotRegex(page, r'class="pair"|data-cut=|<summary>怎么算</summary>')
                for item in ("center", "minus", "plus"):
                    self.assertEqual(page.count(f'id="{item}"'), 1)
                self.assertIn('aria-label="对比分界线"', page)
        for key, record in records.items():
            w, h = record["width"], record["height"]
            src = (root / "projects" / key / "after.png").read_bytes()
            self.assertEqual(hashlib.sha256(src).hexdigest(), record["source"])
            self.assertEqual(struct.unpack(">II", src[16:24]), (w, h))
            apple = "ASTC_4x4" if key in {"slice", "caps"} else "ASTC_6x6"
            expected = {"web": "DXT5", "android": "ETC2_RGBA8", "ios": apple}
            self.assertEqual(set(record["profiles"]), set(expected))
            for target, codec in expected.items():
                row = record["profiles"][target]
                self.assertEqual(row["codec"], codec)
                n = 6 if codec == "ASTC_6x6" else 4
                self.assertEqual(row["bytes"], ((w+n-1)//n) * ((h+n-1)//n) * 16)
                self.assertTrue(0 <= row["changed"] <= w*h)
                for ext in (".png", "-error.png"):
                    image = root / "formats" / key / (codec + ext)
                    self.assertEqual(struct.unpack(">II", image.read_bytes()[16:24]), (w, h))
                    files.add(image)
        self.assertEqual({p for p in (root / "formats").rglob("*") if p.is_file()},
                         {p for p in files if "formats" in p.parts})
        for f in files:
            self.assertEqual(f.read_bytes(), (PROJECT / f.relative_to(PACK)).read_bytes(), f)

    def test_illustrated_cases_and_block_samples(self):
        root = PACK / "unity-performance-skill/assets/CaseLibrary"
        scripts = {root / (stem + ext) for stem in ("blocks", "rule-diagrams", "method-diagrams")
                   for ext in (".js", ".css")}
        samples = root / "samples"
        records = samples / "blocks/records.js"
        raw = records.read_text(encoding="utf-8")
        formats = json.loads(raw.removeprefix("const blockSamples = ").strip().removesuffix(";"))
        expected = {f"ASTC_{n}x{n}": (n, 16) for n in (4, 6, 8, 12)}
        expected.update(DXT1=(4, 8), DXT5=(4, 16), ETC2_RGB=(4, 8), ETC2_RGBA8=(4, 16))
        self.assertEqual(set(formats), set(expected))
        images = {"Full": (512, 512), "Keys": (512, 256), "Ripple": (512, 512), "blocks/RGBA32": (256, 192)}
        images["blocks/comparison"] = (792, 192)
        for codec, (edge, stride) in expected.items():
            images["blocks/" + codec] = (256, 192)
            size = ((256 + edge - 1) // edge) * ((192 + edge - 1) // edge) * stride
            self.assertEqual(formats[codec], dict(edge=edge, stride=stride, bytes=size))
        self.assertIn("../assets/CaseLibrary/samples/blocks/comparison.png",
                      (PACK / "unity-performance-skill/references/case-evidence.md").read_text(encoding="utf-8"))
        files = {records}
        for name, dimensions in images.items():
            path = samples / (name + ".png")
            image = path.read_bytes()
            self.assertEqual(struct.unpack(">II", image[16:24]), dimensions)
            files.add(path)
        self.assertEqual(files, {p for p in samples.rglob("*") if p.is_file()})
        # The RGB and RGBA decodes can match on the opaque tree. Different ASTC grids must not.
        tree = [samples / "blocks" / (codec + ".png") for codec in formats if codec.startswith("ASTC_")]
        tree.append(samples / "blocks/RGBA32.png")
        self.assertEqual(len({p.read_bytes() for p in tree}), 5)
        for f in files | scripts:
            self.assertEqual(f.read_bytes(), (PROJECT / f.relative_to(PACK)).read_bytes(), f)

    def test_gallery_routes_each_case_once_and_keeps_guidance_inside(self):
        root = PACK / "unity-performance-skill/assets/CaseLibrary"
        landing = (root / "index.html").read_text(encoding="utf-8")
        self.assertNotIn("<input", landing)
        self.assertNotIn("searchbox", landing)
        self.assertIn('id="methods"', landing)
        for name in re.findall(r'<(?:script defer src|link rel="stylesheet" href)="([^"]+)"', landing):
            self.assertEqual((root / name).read_bytes(), (PROJECT / (root / name).relative_to(PACK)).read_bytes())
        modules = json.loads((PROJECT / "docs/local-cases/modules.json").read_text(encoding="utf-8"))
        routes = (root / "modules.js").read_text(encoding="utf-8")
        public = json.loads(routes.removeprefix("const topics = ").strip().removesuffix(";"))
        self.assertEqual(public, [{**m, "items": [row[:2] for row in m["items"]]} for m in modules])
        self.assertEqual(len({m["id"] for m in modules}), len(modules))
        assets = next(m for m in public if m["id"] == "texture")
        self.assertEqual(assets["title"], "素材优化")
        self.assertEqual(assets["items"][0][0], "texture")
        self.assertEqual(assets["methodGroups"], [{
            "title": "Sliced 切片优化", "variants": [["slice", "固定四角"], ["caps", "固定两端"]]
        }])
        families = {
            "texture": ["slice", "caps"], "batch": ["frustum", "occlusion", "cameras", "draws", "instances", "combine",
                                                     "canvas", "sprites", "masks", "tint", "sorting", "tiles", "passes", "casters", "blit"],
            "runtime": ["pool", "alloc"], "assets": ["leases", "late", "bundle", "first-use", "saver"],
            "build": ["floor", "versions"],
            "web": ["network", "cpu", "cache"],
        }
        self.assertEqual({m["id"]: [k for group in m["methodGroups"] for k, _ in group["variants"]]
                          for m in public if m.get("methodGroups")}, families)
        for name in ("assets", "资源加载优化", "资源加载", "Addressables", "delivery", "内容分发", "Content Delivery"):
            self.assertEqual(link.local_view(name), link.local_view("18"), name)
        self.assertFalse((root / "demos/delivery.js").exists())
        self.assertNotIn('id="variants"', landing)
        self.assertIn('id="lessons"', landing)
        self.assertLess(landing.index('id="platforms"'), landing.index('id="methods"'))
        self.assertLess(landing.index('id="methods"'), landing.index('id="back"'))
        self.assertEqual((root / "case-page.js").read_bytes(),
                         (PROJECT / (root / "case-page.js").relative_to(PACK)).read_bytes())
        # Every case states its scene and result on its own card. No module adds captions between cases.
        for module in public:
            self.assertNotIn("examples", module)
        self.assertNotIn("case-note", (root / "library.js").read_text(encoding="utf-8"))
        guides = [module for module in public if "page" in module]
        self.assertEqual([(m["id"], m["title"], m["page"], m["items"]) for m in guides],
                         [("style", "代码风格", "demos/runtime.html#style", [])])
        for name in ("style", "代码风格", "Code Style", "代码风格 · Code Style", "C# 写法", "代码规范"):
            self.assertEqual(link.local_view(name), (root / "demos/runtime.html").as_uri() + "#style", name)
        for module in public:
            if module in guides:
                continue
            self.assertIsInstance(module.get("ownerApproved", False), bool)
            first = link.local_view(module["items"][0][0])
            if module["id"] == "batch":
                self.assertEqual(first, (root / "index.html").as_uri() + "#case=46")
                self.assertNotIn("landing", module)
                self.assertEqual(module["preview"]["path"], "demos/batch/backpack.html")
                self.assertEqual(len(module["items"]), 16)
                groups = module["categories"]
                self.assertEqual([g["cases"] for g in groups], [
                    ["backpack", "masks"],
                    ["frustum", "occlusion", "cameras", "lod"],
                    ["draws", "instances", "combine"],
                    ["tint", "sorting", "tiles"],
                    ["passes", "casters", "blit"],
                ])
                self.assertEqual(module["films"], {"masks": "demos/batch/scroll.html",
                    **{key: f"demos/batch/{page}.html?show={key}" for page, group in zip(("scene", "mesh", "sprites", "passes"), groups[1:], strict=True)
                       for key in group["cases"]}})
                self.assertEqual(groups[0]["records"], {"canvas": "backpack", "sprites": "backpack"})
                for category in groups:
                    title = category["title"]
                    english = module["names"]["category:" + category["id"]]
                    for alias in (title, english, title + " · " + english):
                        self.assertEqual(link.local_view(alias), link.local_view(category["cases"][0]))
                self.assertNotIn("全部案例", (root / "library.js").read_text(encoding="utf-8"))
                self.assertNotRegex(landing, 'id="(?:case-bar|examples|flight)"')
                first = (root / "index.html").as_uri() + "#case=backpack"
                for alias in ("draw call reduce", "Sprite Atlas", "背包图集", "背包图集 · Sprite Atlas", "backpack"):
                    self.assertEqual(link.local_view(alias), first, alias)
                self.assertEqual(link.local_view("atlas"), link.local_view("06"))
            if module["id"] == "runtime":
                self.assertEqual(first, (root / "index.html").as_uri() + "#case=15")
                self.assertNotIn("landing", module)
                # Only code that Qin named belongs here. Effects and render assets do not.
                self.assertEqual([g["cases"] for g in module["categories"]], [["active", "hud", "logs"], ["pool", "alloc"]])
                self.assertEqual([row[0] for row in module["items"]], ["active", "hud", "logs", "pool", "alloc"])
                self.assertEqual(module["films"], {key: f"demos/code/costs.html?show={key}"
                                                   for group in module["categories"] for key in group["cases"]})
                self.assertEqual(link.local_view("对象池"), link.local_view("13"))
                for former, number in (("Active List", "15"), ("Event-Driven HUD", "12"), ("日志前置判断", "16")):
                    self.assertEqual(link.local_view(former), link.local_view(number))
                for previous in ("脚本与内存", "Scripts & Memory", "Scripts and memory"):
                    self.assertEqual(link.local_view(previous), first)
                for retired in ("24", "25", "32", "effects", "Shader & VFX"):
                    with self.assertRaisesRegex(ValueError, "Unknown example"):
                        link.local_view(retired)
                for asset in ("runtime.html", "code-rules.js", "runtime-reader.js", "runtime-reader.css"):
                    relative = root / "demos" / asset
                    self.assertEqual(relative.read_bytes(), (PROJECT / relative.relative_to(PACK)).read_bytes())
            for value in (module["id"], module["title"], module["title"].replace(" ", "")):
                self.assertEqual(link.local_view(value), first, value)
        raw = (root / "catalog.js").read_text(encoding="utf-8")
        cases = json.loads(raw.removeprefix("const catalog = ").strip().removesuffix(";"))
        pages = {case["id"]: root / case["path"] for case in cases}
        self.assertCountEqual([row[0] for m in modules for row in m["items"]], list(pages))
        build = runpy.run_path(str(PROJECT / "docs/local-cases/build.py"))
        self.assertEqual(build["read_modules"]()[0], modules)
        for module in modules:
            self.assertNotEqual(bool(module["items"]), "page" in module)
            for key, caption, *instructions in module["items"]:
                self.assertTrue(caption)
                if key not in ("car", "lighting-2d"):
                    instruction, = instructions
                    page = pages[key].read_text(encoding="utf-8")
                    self.assertEqual(page.count('src="../../case-page.js"'), 1)
                    self.assertIn(instruction, page)
                    if pages[key].parent.parent.name == "projects":
                        self.assertEqual(page.count("if(window!==window.top)"), 1)
                        self.assertIn('id="home"', page)
                        self.assertNotIn('id="code"', page)
                        if module["id"] == "texture":
                            self.assertIn(f'aria-description="{instruction}"', page)
                            self.assertNotIn('<details', page)
                    self.assertNotIn(instruction, routes)

    @unittest.skipUnless((PROJECT / ".git").exists(), "Release archive requires the source checkout")
    def test_master_archive_fits_grouped_installer(self):
        # fetch_pack downloads GitHub's source ZIP before package_files selects the plugin.
        # .gitattributes keeps the sources and examples out of that ZIP. The package must stay complete.
        options = dict(cwd=PROJECT, check=True, stderr=subprocess.PIPE, timeout=90, **hidden_process_options())
        tree = subprocess.run(["git", "write-tree"], stdout=subprocess.PIPE, **options).stdout.strip().decode()
        with tempfile.TemporaryFile() as archive:
            subprocess.run(["git", "archive", "--format=zip", "--prefix=qin-unity-skills-master/", tree],
                           stdout=archive, **options)
            # Git adds the commit ID as a ZIP comment only for a commit, not a tree.
            size = archive.tell() + len(tree)
            archive.seek(0)
            package = runpy.run_path(str(PROJECT / "install_skill_pack.py"))["package_files"](archive.read(), "qin-unity-skills")
        # Half the limit leaves room for an installed updater to fetch the next releases.
        self.assertLessEqual(size, 64 * 1024 * 1024, f"Grouped installer would fetch {size:,} bytes")
        mirror = "plugins/qin-unity-skills/"
        listed = subprocess.run(["git", "ls-files", "-z", mirror + "skills"], stdout=subprocess.PIPE, **options).stdout.decode()
        self.assertEqual({path.as_posix() for path in package} - {"plugin.json"},
                         {name[len(mirror + "skills/"):] for name in listed.split("\0") if name})

    def test_frame_replay_and_download(self):
        root = PACK / "unity-performance-skill/assets/CaseLibrary/demos/triage"
        self.assertEqual(link.local_view("frames"), link.local_view("60"))
        self.assertEqual(link.local_view("heat"), link.local_view("61"))
        check = runpy.run_path(str(Path(__file__).parent / "fixtures/pantrace/pack.py"))["receipt"]
        data = (root / "pan.js").read_text(encoding="utf-8")
        raw = json.loads(data.split('const panCsv = ')[1].strip().removesuffix(';'))
        self.assertEqual(check(raw), data)
        with zipfile.ZipFile(root / "iPhoneAir.zip") as bundle:
            launches = [bundle.read(f"launch-{i}.csv").decode() for i in range(1, 4)]
            self.assertEqual(launches[0], raw)
            self.assertEqual(len({check(csv) for csv in launches}), 3)
        for broken in (raw[:500], raw.replace(",-1,0,", ",60,0,", 1)):
            with self.assertRaises(ValueError):
                check(broken)
        with zipfile.ZipFile(root / "FrameTriage.zip") as bundle:
            self.assertEqual(set(bundle.namelist()), {"FpsReduceCapture.cs", "FrameTriagePolicy.cs", "Usage.md", "fps_reduce.py"})
            for name in bundle.namelist():
                folder = "scripts" if name.endswith(".py") else "assets/FpsReduce"
                self.assertEqual(bundle.read(name), (PACK / "unity-testing-skill" / folder / name).read_bytes().replace(b"\r\n", b"\n"))

    def test_startup_receipts_and_legacy_routes(self):
        for name in ("startup", "启动优化", "Game Startup", "web"):
            self.assertEqual(link.local_view(name), link.local_view("57"))
        for name in ("WebGL 首屏", "First Frame", "Startup Cost", "network"):
            self.assertEqual(link.local_view(name), link.local_view("36"))
        source = PACK / "unity-performance-skill/scripts/startup_trace.py"
        self.assertEqual(source.read_bytes(), (PROJECT / source.relative_to(PACK)).read_bytes())
        check = runpy.run_path(str(source))["check"]
        marks = dict(paint=1,device=2,campInput=3,select=4,preload=5,confirm=6,admit=7,
                     dependencies=8,activate=9,boundUI=10,riverInput=11,auth=12,binding=13,
                     coinsStart=14,progressStart=15,coinsEnd=20,progressEnd=21,catalog=4,
                     download=5,verified=7,cacheHit=6)
        run = dict(marks=marks,admissions=1,account="background",content="builtIn",downloadBytes=0)
        self.assertEqual(check(run)["restore_overlap_ms"],5)
        self.assertEqual(check(dict(run,account="local",content="cache"))["confirm_to_play_ms"],5)
        self.assertEqual(check(dict(run,content="remote",downloadBytes=256))["camp_ms"],3)
        early = dict(marks,auth=1,binding=2,coinsStart=3,progressStart=4,coinsEnd=5,progressEnd=6)
        self.assertEqual(check(dict(run,marks=early,account="online"))["restore_overlap_ms"],1)
        for change in (dict(account="online"),dict(admissions=2),dict(content="cache",downloadBytes=1),
                       dict(marks=dict(marks,progressStart=20)),dict(marks=dict(marks,activate=6)),
                       dict(marks=dict(marks,boundUI=12)),dict(marks=dict(marks,paint=-1)),
                       dict(content="remote",downloadBytes=3,marks=dict(marks,verified=9))):
            with self.subTest(change=change),self.assertRaises(ValueError):
                check(dict(run,**change))

    def test_badge_display_pixels_match_pinned_captures(self):
        from PIL import Image

        root = PACK / "unity-performance-skill/assets/CaseLibrary"
        # SHA-256 over decoded RGBA bytes of the original PNGs in examples/draw-calls/sprites.
        expected = {
            "current": "eea27f6cbba682b53686434cfd6134565c0efd8b970bcc808569c65158f9391c",
            "tuned": "8498bc7ec6dcb62792d912aeb3088aff578f7d9b75d19cc21f8897c6e638fa4f",
            "ordinary": "0acde644df7d7fa5a523ef709ebcbb3786d220f537f621f006f9f91113a87010",
            "current-selected": "02cc8f18eec269afcd3efe9d1e1a06b7428d1228f759919a077b2aea5493f914",
            "ordinary-selected": "06c5f0157aba80ee21ebe10a0ddf7e7d0ad7fd44f0df99d2504eaaa2f6515c36",
            "tuned-selected": "e62ec13c6b30314a01db24359b0ef09834c0fc52ddf3643006ad5de72115b2ac",
            "ordinary-page": "4b12e734a64b96384ff65691a4628abe9881900f73d68854d19cdb3d17efb473",
            "tuned-page": "a92984c5d92e95b611a1b22efb0357cc2c0e0d904f874b2eb647ee9f40140d27",
        }
        boards = {"current": "projects/sprites/before.webp", "tuned": "projects/sprites/after.webp"}
        for name, digest in expected.items():
            file = root / boards.get(name, f"demos/batch/{name}.webp")
            with self.subTest(name=name), Image.open(file) as image:
                self.assertEqual(image.size, (512, 256) if name.endswith("-page") else (1280, 720))
                self.assertEqual(hashlib.sha256(image.convert("RGBA").tobytes()).hexdigest(), digest)
                self.assertEqual(file.read_bytes(), (PROJECT / file.relative_to(PACK)).read_bytes())

    def test_comparison_content_matches_installed_case(self):
        from PIL import Image

        root = PACK / "unity-performance-skill/assets/CaseLibrary"
        vault = root / "demos/assets"
        receipt = json.loads((vault / "vault.json").read_text(encoding="utf-8"))
        with Image.open(vault / "vault-player.webp") as frame:
            self.assertEqual(frame.size, (2736, 1260))
            self.assertEqual(hashlib.sha256(frame.convert("RGBA").tobytes()).hexdigest(),
                             receipt["playerRgbaSha256"])
        source = PROJECT / "docs/local-cases"
        brief = json.loads((source / "comparisons.json").read_text(encoding="utf-8"))
        modules = json.loads((source / "modules.json").read_text(encoding="utf-8"))
        owners = {row[0]: m["id"] for m in modules if m["id"] not in ("texture", "car", "lighting")
                  for row in m["items"]}
        cards = json.loads((root / "catalog.js").read_text(encoding="utf-8")
                           .removeprefix("const catalog = ").strip().removesuffix(";"))
        self.assertEqual(set(brief), set(owners))
        self.assertEqual(len(owners), 47)
        self.assertEqual(len(set(owners.values())), 7)
        self.assertEqual(sum(not c.get("repo") and c["id"] in owners for c in cards), 44)
        demo_source = PROJECT / root.relative_to(PACK) / "demos"
        for file in demo_source.rglob("*"):
            if file.is_file():
                self.assertEqual((root / "demos" / file.relative_to(demo_source)).read_bytes(), file.read_bytes())
        for name in ["comparison-scenes.js", "comparison.js", "rule-diagrams.css"]:
            self.assertEqual((root / name).read_bytes(), (PROJECT / root.relative_to(PACK) / name).read_bytes())
        for card in cards:
            key = card["id"]
            if key not in brief:
                continue
            with self.subTest(key=key):
                path = root / card["path"]
                self.assertEqual(path.read_bytes(), (PROJECT / path.relative_to(PACK)).read_bytes())
                html = path.read_text(encoding="utf-8")
                self.assertIn("<h1>" + brief[key]["scene"] + "</h1>", html)
                self.assertEqual(html.count(brief[key]["check"]), 1)
                if card.get("group") == "diagnosis":
                    self.assertEqual(owners[key], "frames")
                    self.assertIn('data-trace="' + key + '"', html)
                    self.assertIn("FrameTriage.zip", html)
                    continue
                if card.get("group") == "startup":
                    self.assertEqual(owners[key], "web")
                    self.assertIn('id="tracks"', html)
                    for name in ("creek.js", "startup.js", "startup.css"):
                        self.assertIn(f'../../demos/{name}', html)
                        asset = root / "demos" / name
                        self.assertEqual(asset.read_bytes(), (PROJECT / asset.relative_to(PACK)).read_bytes())
                    continue
                self.assertEqual(re.findall(r'src="\.\./\.\./demos/([\w-]+)\.js"', html), [owners[key]])
                self.assertTrue((root / "demos" / f"{owners[key]}.js").is_file())
                if card.get("repo"):
                    self.assertNotRegex(html, r'<details|<summary|class="scene-check"|<article[^>]*>.*?<p>')
                    self.assertIn('aria-label="对比分界线"', html)
                    ext = "webp" if key == "sprites" else "png"
                    for filename in (f"before.{ext}", f"after.{ext}", "evidence.json"):
                        self.assertTrue((path.parent / filename).is_file())
                elif owners[key] == "physics":
                    self.assertIn(f'data-case="{key}"', html)
                    for token in ('id="playfield"', 'id="score"', 'id="time"', '<aside>', '<table>', '<details>'):
                        self.assertEqual(html.count(token), 1)
                    self.assertNotIn('comparison.js', html)
                    self.assertNotRegex(html, r"__[A-Z]+__")
                    for name in ("traces.js", "scene.css", "forest.js"):
                        asset = root / "demos" / "physics" / name
                        self.assertIn(f'../../demos/physics/{name}', html)
                        self.assertEqual(asset.read_bytes(), (PROJECT / asset.relative_to(PACK)).read_bytes())
                else:
                    self.assertIn(f'data-case="{key}"', html)
                    self.assertLess(html.index(f'demos/{owners[key]}.js'), html.index('src="../../comparison.js"'))
                    if owners[key] in ("assets", "batch"):
                        self.assertIn('class="loading"', html)
                        self.assertNotRegex(html, r'<details|<summary| download=|rule-diagrams[.]js')
                    else:
                        self.assertIn('src="../../rule-diagrams.js"', html)
                    for script in ("comparison-scenes.js", "comparison.js"):
                        self.assertIn(f'src="../../{script}"', html)
                    self.assertNotRegex(html, r"__[A-Z]+__")

    def test_mask_scroll_film(self):
        site = PACK / "unity-performance-skill/assets/CaseLibrary/demos/batch"
        page = (site / "scroll.html").read_text(encoding="utf-8")
        self.assertNotRegex(page, "<(?:button|input|video|details|figcaption|small)")
        for part in ('../../index.html#case=53', '<h1>矩形裁剪 <span lang="en">RectMask2D</span></h1>', '<strong>3</strong> → <strong>1</strong>', '<h2>Mask</h2>', '<h2>RectMask2D</h2>', 'src="story.js"'):
            self.assertIn(part, page)
        asset = site / "scroll.html"
        self.assertEqual(asset.read_bytes(), (PROJECT / asset.relative_to(PACK)).read_bytes())
        record = json.loads((PROJECT / "examples/backpack/scroll-record.json").read_text(encoding="utf-8"))
        self.assertEqual(record["video"], hashlib.sha256((site / "scroll.mp4").read_bytes()).hexdigest())
        self.assertEqual(record["frames"] / record["fps"], 12)
        self.assertEqual(len(record["digests"]), 98)
        self.assertGreater(len(set(record["digests"])), 90)
        shots = record["readings"]
        self.assertEqual(shots["mask"]["offsets"], shots["rect"]["offsets"])
        for name, count, pops in (("mask", 6, 1), ("rect", 4, 0)):
            shot = shots[name]
            self.assertEqual(shot["offsets"][::96], [0, 552])
            self.assertEqual(shot["draws"], [count] * 97)
            # The items take one draw. The page leaves out the three shared by both sides.
            self.assertEqual(shot["empty"], count - 1)
            self.assertIn(f"<strong>{count - 3}</strong>", page)
            self.assertEqual((shot["popMaterials"], shot["pageCount"]), (pops, 1))

    def test_code_costs(self):
        site = PACK / "unity-performance-skill/assets/CaseLibrary/demos/code"
        for asset in sorted(site.iterdir()):
            self.assertEqual(asset.read_bytes(), (PROJECT / asset.relative_to(PACK)).read_bytes())
        page = (site / "costs.html").read_text(encoding="utf-8")
        self.assertNotRegex(page, "<(?:button|input|video|details|figcaption|small|select)")
        lab = PROJECT / "examples/code-costs"
        record = json.loads((lab / "record.json").read_text(encoding="utf-8"))
        # A changed line needs a new measurement.
        texts = {item["file"]: (lab / item["file"]).read_text(encoding="utf-8") for item in record["sources"]}
        self.assertEqual(set(texts), {"CodeCosts.cs", "CostReplay.cs"})
        for item in record["sources"]:
            self.assertEqual(hashlib.sha256(texts[item["file"]].encode()).hexdigest(), item["sha256"], item["file"])
        rows = re.findall(r'<section class="case" data-case="(\w+)">(.*?)</section>', page, re.S)
        self.assertEqual([key for key, _ in rows], [row["id"] for row in record["rows"]])
        names = {"active": "Loop"}
        for (key, row), result in zip(rows, record["rows"], strict=True):
            self.assertIn(f'<strong>{result["before"]:,}</strong> → <strong>{result["after"]:,}</strong>', row)
            self.assertRegex(row, r'<h1>[^<]+ <span lang="en">[^<]+</span></h1>')
            for side, (focus, code) in zip(("Before", "After"), re.findall(r'<code data-focus="([^"]+)">(.*?)</code>', row, re.S), strict=True):
                code = html.unescape(code)
                self.assertIn(html.unescape(focus), code)
                owner = texts["CodeCosts.cs"].split(f"class {names.get(key, key.capitalize())}{side}")[1].split("\n    }\n")[0]
                self.assertTrue(any(textwrap.indent(code, " " * depth) in owner for depth in (8, 12)), (key, side))

    def test_scene_stories(self):
        site = PACK / "unity-performance-skill/assets/CaseLibrary/demos/batch"
        record = json.loads((PROJECT / "examples/scene-draws/record.json").read_text(encoding="utf-8"))
        marks = json.loads((site / "scene/marks.js").read_text(encoding="utf-8").split("window.sceneMarks = ")[1].rstrip(";\n"))
        rows = {"scene": ("frustum", "occlusion", "minimap", "distance", "lod"), "mesh": ("draws", "instances", "combine"),
                "sprites": ("tint", "sorting", "tiles"), "passes": ("passes", "casters", "blit")}
        self.assertEqual([case for names in rows.values() for case in names], list(record["cases"]))
        sections, used = [], set()
        for name in rows:
            page = (site / f"{name}.html").read_text(encoding="utf-8")
            self.assertEqual(page, (PROJECT / (site / f"{name}.html").relative_to(PACK)).read_text(encoding="utf-8"))
            self.assertNotRegex(page, "<(?:button|input|video|details|figcaption|small|select)")
            found = re.findall(r'<section class="case" data-case="(\w+)">(.*?)</section>', page, re.S)
            self.assertEqual([key for key, _ in found], [{"minimap": "cameras", "distance": "cameras"}.get(case, case) for case in rows[name]])
            sections += zip(rows[name], (row for _, row in found), strict=True)
            used |= set(re.findall(r'src="scene/([\w-]+\.webp)"', page))
        # One method per row. The smaller number is always the measured result of the method.
        for case, row in sections:
            result = record["cases"][case]
            totals = [int(n) for n in re.findall(r"<strong>(\d+)</strong>", row)]
            self.assertEqual(totals, [result["before"], result["after"]])
            for side in ("before", "after"):
                self.assertEqual(result["frame"][side] - result["withoutModels"][side], result[side])
            self.assertEqual(result["largestStep"] > 1, case in ("distance", "lod", "casters"))
            self.assertRegex(row, r'<h1>[^<]+ <span lang="en">[^<]+</span></h1>')
            self.assertNotRegex(row, 'alt=""')
            # The marked pictures of a side show every draw. A frame of four numbers is one draw.
            sides = re.findall(r'<figure class="mode.*?</figure>', row, re.S)
            shown = [sum(len(mark) == 4 or mark[2] for view in re.findall(r'data-marks="([\w-]+)"', side) for mark in marks[view]) for side in sides]
            self.assertEqual(shown, totals)
        self.assertEqual(used, set(record["pictures"]))
        for name, digest in record["pictures"].items():
            self.assertEqual(hashlib.sha256((site / "scene" / name).read_bytes()).hexdigest(), digest)

    def test_backpack_film(self):
        site = PACK / "unity-performance-skill/assets/CaseLibrary/demos/batch"
        page = (site / "backpack.html").read_text(encoding="utf-8")
        self.assertNotRegex(page, "<(?:button|input|video|details|figcaption|small|iframe)")
        for part in ('<h1>图集打包 <span lang="en">Sprite Atlas</span></h1>', '../../index.html#case=backpack', '背包图集 · Sprite Atlas', '<strong>12</strong> → <strong>1</strong>', 'class="shots"'):
            self.assertIn(part, page)
        for name in ("story.css", "story.js", "items.webp", "bag.webp"):
            self.assertEqual((site / name).read_bytes(), (PROJECT / (site / name).relative_to(PACK)).read_bytes())
        for ext in ("html", "webp"):
            asset = site / ("backpack." + ext)
            self.assertEqual(asset.read_bytes(), (PROJECT / asset.relative_to(PACK)).read_bytes())
        data = json.loads((PROJECT / "examples/backpack/record.json").read_text(encoding="utf-8"))
        self.assertEqual(data["frames"] / data["fps"], 11)
        self.assertEqual(len(data["digests"]), 38)
        self.assertEqual(data["video"], hashlib.sha256((site / "backpack.mp4").read_bytes()).hexdigest())
        for role, icons in (("loose", 12), ("atlas", 1)):
            rows = data["readings"]
            baseline = rows[role + "-base"]
            self.assertEqual(baseline["draws"], [5] * 24)
            for action, hp, remaining in (("ready", 2, 2), ("used", 3, 1)):
                sample = rows[role + "-" + action]
                self.assertEqual((sample["health"], sample["potions"]), (hp, remaining))
                self.assertEqual(sample["iconTextures"], icons)
                self.assertEqual(sample["draws"], [value + icons for value in baseline["draws"]])

    def test_draw_reduction_captures(self):
        from PIL import Image, ImageChops
        root = PACK / "unity-performance-skill/assets/CaseLibrary"
        course = root / "demos/batch/course"
        data = json.loads((course / "records.json").read_text(encoding="utf-8"))
        self.assertEqual((data["warmup"], data["frames"]), (12, 24))
        self.assertEqual(list(map(len, data["cases"].values())), [7, 2, 5, 2, 3, 3, 3, 3, 3, 2, 4])
        captured = set()
        for key, rows in data["cases"].items():
            page = (root / "rules" / key / "index.html").read_text(encoding="utf-8")
            model = json.loads(page.partition("const model = ")[2].partition(";\nfunction update")[0])
            self.assertTrue(model["capture"])
            for item, row in zip(model["items"], rows, strict=True):
                pair = [row["samples"][row[side]] for side in ("before", "after")]
                self.assertEqual(item[1:3], [frame["draws"] for frame in pair])
                self.assertEqual(item[8], row["changed"])
                self.assertEqual(row["changed"] == 0, pair[0]["rgb"] == pair[1]["rgb"])
                pixels = []
                for sample, frame in zip(item[6:8], pair, strict=True):
                    self.assertEqual(sample, {k: frame[k] for k in ("setPass", "triangles", "image")})
                    captured.add(frame["image"])
                    with Image.open(course / frame["image"]) as image:
                        self.assertEqual(image.size, (800, 450))
                        pixels.append(image.convert("RGB"))
                        self.assertEqual(hashlib.sha256(pixels[-1].tobytes()).hexdigest(), frame["rgb"])
                channels = ImageChops.difference(*pixels).split()
                delta = ImageChops.lighter(channels[0], ImageChops.lighter(*channels[1:]))
                self.assertEqual(800 * 450 - delta.histogram()[0], row["changed"])
                self.assertEqual(delta.getextrema()[1], row["peak"])
                if 0 < row["changed"] <= 64:
                    points = [[i % 800, i // 800] for i, value in enumerate(delta.tobytes()) if value]
                    self.assertEqual(row["points"], points)
                    self.assertEqual(item[9], points)
                else:
                    self.assertEqual(len(item), 9)
        def readings(key):
            return [(row["samples"][row["before"]]["draws"], row["samples"][row["after"]]["draws"], row["changed"])
                    for row in data["cases"][key]]
        self.assertEqual(readings("combine"), [(15, 8, 0), (15, 15, 0), (8, 8, 0)])
        self.assertEqual([s["triangles"] for s in data["cases"]["combine"][2]["samples"].values()], [180, 372])
        self.assertEqual(readings("sorting"), [(13, 3, 0), (13, 3, 3542), (13, 4, 0)])
        self.assertEqual(readings("masks"), [(6, 4, 0), (6, 4, 0), (6, 4, 3024)])
        self.assertEqual(readings("casters"), [(18, 16, 0), (18, 16, 16588), (16, 14, 14917)])
        self.assertEqual(readings("blit"), [(4, 2, 0), (4, 2, 268806)])
        self.assertEqual(readings("tiles"), [(3, 2, 0), (3, 3, 0), (2, 2, 0), (3, 2, 54)])
        self.assertEqual([s["setPass"] for s in data["cases"]["tiles"][1]["samples"].values()], [4, 3])
        self.assertEqual(captured, {f.name for f in course.glob("*.webp")})

    def test_review_scope_and_evidence(self):
        root = PACK / "unity-performance-skill/assets/CaseLibrary"
        html = (root / "review.html").read_text(encoding="utf-8")
        for name in ["review.html", *re.findall(r'<(?:script defer src|link rel="stylesheet" href)="([^"]+)"', html)]:
            self.assertEqual((root / name).read_bytes(), (PROJECT / (root / name).relative_to(PACK)).read_bytes())

        def data(name, variable):
            text = (root / name).read_text(encoding="utf-8")
            return json.loads(text.removeprefix(f"const {variable} = ").strip().removesuffix(";"))

        topics = data("modules.js", "topics")
        self.assertEqual([t["id"] for t in topics], [
            "texture", "lighting", "car", "batch", "runtime", "style", "assets",
            "physics", "build", "web", "frames",
        ])
        cards = data("catalog.js", "catalog")
        notes = data("review-data.js", "reviewNotes")
        self.assertCountEqual(notes.keys(), [c["id"] for c in cards])
        for goal in notes.values():
            self.assertIsInstance(goal, str)
            self.assertTrue(goal.strip() and len(goal.splitlines()) == 1)
        guide = root.parents[1] / "references/case-evidence.md"
        self.assertEqual(guide.read_bytes(), (PROJECT / guide.relative_to(PACK)).read_bytes())
        text = guide.read_text(encoding="utf-8")
        rows = re.findall(r"^\| \[(\d+) · .+?\]\(\.\./assets/CaseLibrary/index\.html#case=(\d+)\) \| ([^|]+) \|", text, re.M)
        self.assertCountEqual([(number, target) for number, target, _ in rows],
                              [(c["number"], c["number"]) for c in cards])
        formats = data("formats/records.js", "assetFormats")
        for c in cards:
            if c["id"] in formats:
                sample = formats[c["id"]]
                profiles = sample["profiles"]
                cells = [c["number"], f"{sample['width']} × {sample['height']}"]
                for target in ("web", "android", "ios"):
                    record = profiles[target]
                    block = record["codec"].removeprefix("ASTC_").replace("x", " × ")
                    prefix = block + " · " if target == "ios" else ""
                    cells.append(prefix + f"{record['bytes']:,} / {record['changed']:,}")
                self.assertIn("| " + " | ".join(cells) + " |", text)
        assets = [k for k, label in next(t for t in topics if t["id"] == "texture")["items"]]
        self.assertEqual(assets, ["texture", "slice", "ripple", "atlas", "gradient", "caps", "blocks", "shape"])
        self.assertEqual([c["id"] for c in cards if c["id"] in assets and c.get("repo")], assets[:6])
        captions = dict(next(t for t in topics if t["id"] == "texture")["items"])
        for key, tokens in {
            "texture": ("Max Size",), "slice": ("Sliced", "四角"), "ripple": ("Shader", "替代", "贴图"),
            "atlas": ("倒序", "复用"), "gradient": ("Repeat", "渐变"), "caps": ("Sliced", "两端"),
            "blocks": ("按块", "估算"), "shape": ("曲线", "地形")
        }.items():
            for token in tokens:
                self.assertIn(token, captions[key])
            card = next(c for c in cards if c["id"] == key)
            page = (root / card["path"]).read_text(encoding="utf-8")
            self.assertIn(f'<h1>{card["title"]}</h1>', page)
            self.assertIn(f'<title>{card["title"]}', page)
            if card.get("repo"):
                self.assertIn(f'<span>{card["title"]}</span>', page)
            self.assertEqual(link.local_view(card["title"]), link.local_view(key))
        ripple = root / "projects/ripple/source"
        self.assertIn("tex2D(_MainTex", (ripple / "RippleSheet.shader").read_text(encoding="utf-8"))
        math = (ripple / "RippleMath.shader").read_text(encoding="utf-8")
        self.assertIn("dot(p, p)", math)
        self.assertNotIn("_MainTex", math)
        atlas = (root / "projects/atlas/source/Crystal.shader").read_text(encoding="utf-8")
        self.assertIn("min(_Frame, 15 - _Frame)", atlas)
        expected = {
            "Unity 记录 · 实测": "triage heat alloc load bundle tail grid pickup chunk world frustum occlusion cameras lod instances combine sorting masks casters blit tiles",
            "Unity 记录 · 演算": "hud pool active logs tint passes",
            "Unity 记录 · 断言": "leases late depth actors",
            "WebGL 实测": "floor versions strip network cpu cache first-use",
            "合成用例": "saver budget",
            "规则演算": "blocks pacing arrival distribution preload shape",
        }
        labels = dict(zip(expected, ["Unity measurement", "Unity record + model", "Unity assertion",
                                     "WebGL capture", "Synthetic", "Formula"], strict=True))
        by_number = {card["number"]: card for card in cards}
        for number, _, label in rows:
            card = by_number[number]
            if card.get("repo"):
                self.assertEqual(label, "Unity recording" if card.get("shortcuts") else "Unity project")
            else:
                self.assertEqual(label, labels[card["mark"]])
        self.assertEqual({c["id"]: c["mark"] for c in cards if not c.get("repo")},
                         {key: mark for mark, keys in expected.items() for key in keys.split()})
        for card in cards:
            if not card.get("repo"):
                self.assertIn(card["mark"], (root / card["path"]).read_text(encoding="utf-8"))

    def test_bilingual_offline_names(self):
        root = PACK / "unity-performance-skill/assets/CaseLibrary"
        source = (root / "modules.js").read_text(encoding="utf-8")
        modules = json.loads(source.partition("=")[2].strip().removesuffix(";"))
        command = [sys.executable, "-B", str(Path(link.__file__)), "site"]
        options = dict(encoding="utf-8", timeout=20, **hidden_process_options())
        listing = subprocess.check_output(command + ["--list"], **options).splitlines()
        self.assertEqual(len(listing), 57)
        self.assertNotRegex("\n".join(listing), r"校验|重试|\t(?:parity|retry)\t")
        for old in ("parity", "retry", "41", "43", "校验与重试", "Validation & Retry"):
            self.assertEqual(link.local_view(old), link.local_view("18"), old)
        self.assertEqual(link.local_view("SpriteShape"), link.local_view("62"))
        inventory = {key: (number, name) for number, key, name in (line.split("\t") for line in listing)}
        for topic in modules:
            def check(slot, old, key):
                value = topic["names"][slot]
                zh, en = value if isinstance(value, list) else (old, value)
                pair = f"{zh} · {en}"
                number, title = inventory[key]
                if key == slot:
                    self.assertEqual(title, pair)
                self.assertRegex(zh, r"[\u4e00-\u9fff]")
                self.assertTrue(en.isascii() and en.strip())
                for alias in (old, zh, en, en.lower(), pair, zh + " " + en):
                    expected = link.local_view(number)
                    if slot == "module" and "preview" in topic:
                        expected = (root / "index.html").as_uri() + "#case=" + topic["preview"]["id"]
                    self.assertEqual(link.local_view(alias), expected, alias)

            if topic["items"]:
                check("module", topic["title"], topic["items"][0][0])
            for key, name in topic["items"]:
                check(key, name, key)
            for group in topic.get("methodGroups", ()):
                first = group["variants"][0][0]
                check("group:" + first, group["title"], first)
                for key, name in group["variants"]:
                    check("option:" + key, name, key)
        for alias, number in (("Max Size", "03"), ("切片优化 · Sliced", "04"), ("Fixed Corners", "04"),
                              ("Repeat", "07"), ("Fixed Ends", "08"), ("Sliced 固定两端", "08"),
                              ("Draw Call Batching", "09"), ("Per-Sprite Tint", "17"), ("Sustained Overload", "45")):
            url = subprocess.check_output(command + [alias, "--no-open"], **options)
            self.assertEqual(url.strip(), link.local_view(number), alias)
        self.assertFalse(self.dest.exists())

    def test_gallery_serves_the_lighting_cover_scene_and_return_link(self):
        command = [sys.executable, "-B", link.__file__, "site", "02", "--serve"]
        browser = build_opener(ProxyHandler({}))
        with subprocess.Popen(command, cwd=self.home, stdout=subprocess.PIPE, encoding="utf-8",
                              **hidden_process_options()) as process:
            try:
                url = process.stdout.readline().strip()
                self.assertRegex(url, r"^http://127\.0\.0\.1:\d+/#case=02$")

                def read(address):
                    with browser.open(address, timeout=5) as response:
                        return response.read()

                gallery = PACK / "unity-performance-skill/assets/CaseLibrary"
                preview = PACK / "unity-shader-skill/assets/LightingLab/preview"
                self.assertEqual(read(url), (gallery / "index.html").read_bytes())
                manifest = read(urljoin(url, "catalog.js")).decode()
                cards = json.loads(manifest.removeprefix("const catalog = ").strip().removesuffix(";"))
                card = next(row for row in cards if row["number"] == "02")
                lab = urljoin(url, card["path"])
                self.assertEqual(read(urljoin(url, card["cover"])), (preview / "all-59.webp").read_bytes())
                self.assertEqual(read(lab + "?library=1"), (preview / "index.html").read_bytes())
                for file in ("lab.css", "lab.js", "mixer.js", "signals.js", "final.mp4",
                             *(p.relative_to(preview).as_posix() for p in (preview / "plates").glob("*.webp"))):
                    self.assertEqual(read(urljoin(lab, file)), (preview / file).read_bytes())
                back = re.search(r'\$\("gallery"\)\.href = "([^"]+)"', (preview / "lab.js").read_text(encoding="utf-8")).group(1)
                home = urljoin(lab, back)
                self.assertEqual(read(home), (gallery / "index.html").read_bytes())
                self.assertEqual(read(urljoin(home, "library.js")), (gallery / "library.js").read_bytes())
                for private in ("./", "/unity-code-skill/scripts/optimization_link.py", "/unity-shader-skill/SKILL.md"):
                    with self.assertRaises(HTTPError) as error:
                        read(urljoin(lab, private))
                    self.assertEqual(error.exception.code, 404)
                    error.exception.close()
            finally:
                process.terminate()
                process.wait(timeout=10)
        self.assertFalse(self.group.exists())

    def test_site_opens_the_installed_catalog_without_a_checkout(self):
        root = PACK / "unity-performance-skill/assets/CaseLibrary"
        self.assertEqual(link.local_view(), (root / "index.html").as_uri())
        self.assertEqual(link.local_view("car"), link.local_view("1"))
        self.assertEqual(link.local_view("lighting-2d"), (root / "index.html").as_uri() + "#case=02")
        self.assertEqual(link.local_view("lighting-2d"), link.local_view("02"))
        self.assertEqual(link.local_view("Sliced 切片优化"), link.local_view("04"))
        self.assertEqual(link.local_view("Sliced 固定圆角"), link.local_view("04"))
        self.assertEqual(link.local_view("Sliced 只拉伸中段"), link.local_view("08"))
        with self.assertRaises(ValueError):
            link.local_view("../missing")
        data = (root / "catalog.js").read_text(encoding="utf-8")
        records = json.loads(data.removeprefix("const catalog = ").strip().removesuffix(";"))
        numbers = [f"{i:02d}" for i in range(1, 63) if i not in (24, 25, 32, 41, 43)]
        self.assertEqual([c["number"] for c in records], numbers)
        self.assertEqual(len({c["id"] for c in records}), len(records))
        projects = [c for c in records if "repo" in c]
        self.assertEqual(len({(c["repo"], c["source"]) for c in projects}), 11)
        self.assertEqual(projects[0]["repo"], "UnityLightingSystem")
        self.assertEqual({c["repo"] for c in projects[1:]}, {"qin-optimization-skill"})
        self.assertEqual(len({c["revision"] for c in projects[1:]}), 1)
        for c in projects[1:]:
            folder = "CommonShader" if c["id"] == "lighting-2d" else "source"
            self.assertEqual(c["source"], f"examples/unity-labs/{c['id']}/{folder}/")
        for c in records:
            page = (root / c["path"]).resolve()
            self.assertIn(PACK.resolve(), page.parents)
            for part in page.relative_to(PACK.resolve()).parts:
                self.assertNotIn(part.casefold(), {"cache", "local", "readme", "tests", "test", "ai-index"})
                self.assertFalse(part.casefold().startswith((".", "readme.")))
            self.assertEqual(link.local_view(c["id"]), link.local_view(c["number"]))
            self.assertIn(c["id"], link.local_view(list_only=True))
            self.assertEqual(page.read_bytes(), (PROJECT / page.relative_to(PACK)).read_bytes())
            text = page.read_text(encoding="utf-8")
            self.assertNotRegex(text, r'(?:href|src|data-image)="https?://|fetch\(|XMLHttpRequest')
            for asset in re.findall(r'(?:href|src|data-image)="([^"#?]+)', text):
                self.assertTrue((page.parent / asset).is_file(), (c["id"], asset))
            if "cover" in c:
                self.assertTrue((root / c["cover"]).is_file())
            if "repo" in c:
                self.assertRegex(c["revision"], "^[0-9a-f]{40}$")
        raw = (root / "references.js").read_text(encoding="utf-8")
        directory = json.loads(raw.removeprefix("const directory = ").strip().removesuffix(";"))
        self.assertTrue(directory["references"] and directory["paths"])
        self.assertTrue(all(r["url"].startswith("https://") and r["used"] for r in directory["references"]))
        for case in records:
            if "repo" in case:
                self.assertTrue(any(entry["repo"] == "qinbatista/" + case["repo"]
                                    and entry["ref"] == case["revision"] for entry in directory["owners"].values()))
        for case in projects[1:]:
            self.assertTrue(any(owner == "labs" and path == case["source"] and target == "library"
                                for owner, path, target, _ in directory["paths"]), case["id"])
        car = root / "projects/car"
        records = json.loads((car / "data.json").read_text(encoding="utf-8"))["records"]
        aliases = {"budgetShadow", "distance"}
        self.assertEqual({f.stem for f in (car / "media").glob("*.webp")}, {r["id"] for r in records} - aliases)
        self.assertEqual(hashlib.sha256((car / "media/key.webp").read_bytes()).hexdigest(),
                         "df33984f34344031de05b675948c5dae8af6886183d33e627a1da18ba94b44b3")
        self.assertIn("id === 'budgetShadow' || id === 'distance' ? 'key' : id",
                      (car / "player.js").read_text(encoding="utf-8"))
        self.assertEqual(len(records), 46)
        with patch.object(sys, "argv", ["optimization_link.py", "site", "cache"]), patch.object(link.webbrowser, "open") as opener:
            link.main()
        opener.assert_called_once_with(link.local_view("cache"))
        self.assertFalse(self.group.exists())

    def test_lighting_steps_use_isolated_player_captures(self):
        root = PACK / "unity-performance-skill/assets/CaseLibrary"
        car = root / "projects/car"

        def read_constant(file, name):
            source = file.read_text(encoding="utf-8")
            return json.loads(source.split(f"const {name} = ", 1)[1].strip().removesuffix(";"))

        groups = read_constant(car / "methods.js", "studies")
        self.assertEqual([g["id"] for g in groups], ["direct", "indirect", "reflection", "final"])
        views = [[m["id"] for m in g["methods"]] for g in groups]
        self.assertEqual(views, [["direct"], ["live", "bounce", "probes"], ["cube", "spheres", "refresh"], ["final"]])
        expected = {"direct": ["direct", "static"], "live": ["direct", "surface"],
                    "bounce": ["direct", "lightmap"], "probes": ["lightmap", "probes"],
                    "cube": ["probesGlow", "staticCube"], "spheres": ["staticCube", "bothCube"],
                    "refresh": ["bothCube", "realtimeCube"], "final": ["bothCube"]}
        sheets = read_constant(car / "motion.js", "lightingSheets")
        directory = read_constant(root / "references.js", "directory")
        entry = (car / "index.html").read_text(encoding="utf-8")
        self.assertIn("muted playsinline loop", entry)
        self.assertNotRegex(entry, r"<(?:dialog|footer|figcaption|p|dl)\b")
        self.assertNotIn('id="inspect"', entry)
        self.assertEqual((groups[-1]["title"], groups[-1]["term"]), ("最终效果", "Final"))
        self.assertNotIn('src="data.js"', entry)
        self.assertNotIn("rays.js", entry)
        self.assertIn('id="time" min="0" max="89"', entry)
        self.assertIn("const lightingFPS = 30;", (car / "motion.js").read_text(encoding="utf-8"))
        needed = set()
        for group in groups:
            for method in group["methods"]:
                with self.subTest(method=method["id"]):
                    self.assertEqual(method["clips"], expected[method["id"]])
                    self.assertEqual(len(method["labels"]), 0 if method["id"] == "final" else 2)
                    if method["id"] in ("cube", "spheres"):
                        receiver = "Static" if method["id"] == "cube" else "Dynamic"
                        self.assertEqual(method["name"], f"Baked · {receiver}")
                    else:
                        self.assertTrue(method["name"].isascii())
                    self.assertRegex(method["tab"], "[一-龥]")
                    self.assertIn(method["note"], range(1, 13))
                    self.assertIn("Unity 6.7 · " + method["manual"], [r["title"] for r in directory["references"]])
                    for label in method["labels"] + [method[k] for k in ("gain", "cost", "setting", "math")]:
                        en, zh = label.split("|")
                        self.assertTrue(en.strip())
                        self.assertRegex(zh, "[一-龥]")
                    for suffix in (("", "Glow") if group["id"] == "indirect" else ("",)):
                        ids = {key + suffix for key in method["clips"]}
                        self.assertEqual(sum(ids.issubset(sheet["ids"]) for sheet in sheets), 1)
                        needed.update(ids)
        self.assertEqual(len(needed), 12)
        self.assertEqual(needed, {key for sheet in sheets for key in sheet["ids"]})
        self.assertEqual(needed, {p.stem for p in (car / "motion").glob("*.webp")})
        for sheet in sheets:
            self.assertEqual(len(sheet["ids"]) % sheet["columns"], 0)
            video = car / "motion" / (sheet["file"] + ".mp4")
            data = video.read_bytes()
            self.assertEqual(data[4:8], b"ftyp")
            self.assertIn(b"avc1", data)
            self.assertEqual(data, (PROJECT / video.relative_to(PACK)).read_bytes())
        for name in needed:
            poster = car / "motion" / (name + ".webp")
            self.assertEqual(poster.read_bytes(), (PROJECT / poster.relative_to(PACK)).read_bytes())
        manifest = json.loads((PROJECT / "docs/local-cases/lighting.json").read_text(encoding="utf-8"))
        notes = [r for r in directory["references"] if "lightingNote" in r]
        self.assertEqual([r["lightingNote"] for r in notes], list(range(1, 13)))
        owner = directory["owners"]["car"]
        for note, path in zip(notes, manifest["notes"].values(), strict=True):
            self.assertEqual(note["url"], f"https://github.com/{owner['repo']}/blob/{owner['ref']}/" +
                             path.replace(" ", "%20"))
            self.assertIn(["car", path, "car", "README.md"], directory["paths"])
        for page in ("index.html", "experiments.html"):
            text = (car / page).read_text(encoding="utf-8")
            for asset in re.findall(r'(?:href|src|data-image)="([^"#?]+)', text):
                self.assertTrue((car / asset).is_file(), (page, asset))
        self.assertFalse(self.group.exists())

    def test_references_stay_inside_the_approved_domain(self):
        self.fixture()
        with self.assertRaises(ValueError):
            read_topic("performance", "../../outside.md")
        with self.assertRaises(ValueError):
            read_topic("performance", "scripts/webgl_size.py")
        with self.assertRaises(ValueError):
            link.checked_file(self.dest, "..", "outside.md")
