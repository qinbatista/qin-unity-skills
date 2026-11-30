"""Check discovery and local reference resolution for the public Skill packages."""

import importlib.util
import io
import json
import struct
import zlib
import re
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock


PROJECT = Path(__file__).resolve().parents[4]
MARKDOWN_LINK = re.compile(r"\[[^\]]+\]\(([^)]+)\)")
UNITY_CLI_GUIDE = PROJECT / "unity-code-skill/references/unity-cli.md"
UNITY_ROUTING_GUIDE = PROJECT / "unity-code-skill/references/global-skill-routing.md"
SHARED_GUIDES = {UNITY_CLI_GUIDE, PROJECT / "unity-code-skill/references/contributing.md"}
PERFORMANCE = PROJECT / "unity-performance-skill"
TECH_EXPLAIN = PROJECT / "unity-tech-explain-skill/SKILL.md"
DUO_ENTRY = PROJECT / "unity-iphone-duo-skill/SKILL.md"
DUO_OWNERS = {
    PROJECT / "unity-ui-skill/SKILL.md",
    PROJECT / "unity-ui-skill/references/layout-and-input.md",
    PROJECT / "unity-ui-skill/references/screen-adaptation.md",
    PROJECT / "unity-ui-skill/references/screen-profiles.md",
    PROJECT / "unity-testing-skill/SKILL.md",
    PROJECT / "unity-testing-skill/references/runtime-and-artifact-evidence.md",
}


class PublicSkillCatalogTests(unittest.TestCase):
    def surface_verifier(self):
        script = PROJECT / "unity-ui-skill/scripts/verify_surface_matrix.py"
        mirror = PROJECT / "plugins/qin-unity-skills/skills/unity-ui-skill/scripts/verify_surface_matrix.py"
        self.assertEqual(script.read_bytes(), mirror.read_bytes())
        spec = importlib.util.spec_from_file_location("surface_matrix", script)
        verifier = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(verifier)
        return verifier

    def test_native_png_admission_rejects_hidden_rgb_and_single_color(self):
        verifier = self.surface_verifier()

        def chunk(kind, data):
            return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))

        def image(pixels):
            header = struct.pack(">IIBBBBB", 2, 1, 8, 6, 0, 0, 0)
            encoded = (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header)
                       + chunk(b"IDAT", zlib.compress(b"\0" + pixels)) + chunk(b"IEND", b""))
            file = Mock()
            file.open.side_effect = lambda mode: io.BytesIO(encoded)
            file.stat.return_value = SimpleNamespace(st_size=len(encoded))
            return file

        transparent = bytes([220, 15, 80, 0, 1, 150, 75, 0])
        for pixels in (transparent, bytes([10, 20, 30, 255]) * 2):
            with self.assertRaisesRegex(ValueError, "Blank"):
                verifier.check_png(image(pixels), 2, 1)
        verifier.check_png(image(bytes([220, 15, 80, 0, 1, 150, 75, 255])), 2, 1)

    def test_dialog_requires_clearance_from_its_painted_face_and_neighbor(self):
        verifier = self.surface_verifier()
        # Half-open framebuffer edges sampled from the shipping example's iOS Simulator capture.
        face = [149, 750, 848, 432]
        leave = [590, 1025, 322, 102]
        stay = [234, 1025, 322, 102]
        route = {"id": "dialog", "state": "confirm", "kind": "modal", "labels": [], "actions": ["leave", "stay"],
                 "spacing": [{"from": "stay", "to": "leave", "relation": "leftOf", "minimum": .30, "scale": "leave"},
                             {"from": "leave", "to": "innerFace", "relation": "inside-bottom",
                              "minimum": .40, "scale": "leave"}]}
        expected = {"profiles": {"outer": [1398, 2034]}, "locales": ["de"], "inputDigest": "a" * 64,
                    "surfaces": [route]}
        row = {"surface": "dialog", "state": "confirm", "profile": "outer", "locale": "de",
               "width": 1398, "height": 2034, "inputDigest": expected["inputDigest"], "pane": [0, 0, 1146, 2034],
               "blocked": [], "returned": True, "backgroundBlocked": True, "file": "duo-outer-dialog.png",
               "checks": [{"id": name, "type": "action", "rect": rect, "slot": face, "hit": True}
                          for name, rect in (("leave", leave), ("stay", stay))], "spacingBounds": {"innerFace": face}}
        captures = PROJECT / "examples/charge-pulse"
        self.assertEqual(verifier.audit(expected, [row], captures), 1)
        # Keep the outer slot and both hits unchanged while bringing the visible trim up to the button.
        for inset, error in ((-1, "painted content face|spacing"), (0, "spacing 0.000px"), (14, "spacing 14.000px")):
            with self.subTest(inset=inset), self.assertRaisesRegex(ValueError, error):
                visible_face = [face[0], face[1], face[2], leave[1] + leave[3] + inset - face[1]]
                verifier.audit(expected, [dict(row, spacingBounds={"innerFace": visible_face})], captures)
        for bounds, error in (({}, "Missing spacing bounds"), ({"leave": leave}, "Ambiguous spacing bounds")):
            with self.subTest(error=error), self.assertRaisesRegex(ValueError, error):
                verifier.audit(expected, [dict(row, spacingBounds=bounds)], captures)
        with self.assertRaisesRegex(ValueError, "spacing 0.000px"):
            verifier.audit(expected, [dict(row, checks=[row["checks"][0], dict(row["checks"][1],
                           rect=[leave[0] - stay[2], stay[1], stay[2], stay[3]])])], captures)

    def test_spacing_scope_units_and_subpixel_separation(self):
        verifier = self.surface_verifier()
        profiles = {"tall": [320, 640], "wide": [640, 320]}
        rule = {"from": "note", "to": "button", "relation": "above", "minimum": .20, "scale": "button"}
        for changes, error in (({"minimum": 0}, "positive finite"), ({"minimum": float("nan")}, "positive finite"),
                               ({"profiles": ["unknown"]}, "Unknown spacing profiles"),
                               ({"profiles": ["tall"]}, "Missing spacing registration")):
            with self.subTest(changes=changes), self.assertRaisesRegex(ValueError, error):
                verifier.spacing_by_profile({"spacing": [dict(rule, **changes)]}, profiles)
        with self.assertRaisesRegex(ValueError, "Register positive spacing"):
            verifier.spacing_by_profile({}, profiles)
        with self.assertRaisesRegex(ValueError, "Duplicate spacing rule"):
            verifier.spacing_by_profile({"spacing": [rule, dict(rule, profiles=["tall"])]}, profiles)
        with self.assertRaisesRegex(ValueError, "whole clear pixel"):
            verifier.verify_spacing([rule], {"note": (10, 10, 19, 14.2), "button": (10, 15.5, 19, 20.5)})
        with self.assertRaisesRegex(ValueError, "Duplicate JSON field"):
            json.loads('{"spacingBounds":{"paper":[0,0,1,1],"paper":[0,0,8,8]}}',
                       object_pairs_hook=verifier.unique_object)

    def test_all_catalogs_list_the_same_public_packages(self):
        entries = set(PROJECT.glob("unity-*-skill/SKILL.md"))
        self.assertTrue(entries)
        index = json.loads((PROJECT / "skills/ai-index/index.json").read_text(encoding="utf-8"))
        routed = {
            PROJECT / source / "SKILL.md"
            for module in index["modules"]
            for source in module["sources"]
            if re.fullmatch(r"unity-[a-z0-9-]+-skill", source)
        }
        self.assertEqual(routed, entries)
        release = json.loads((PROJECT / "plugins/qin-unity-skills/skills.json").read_text(encoding="utf-8"))
        self.assertCountEqual(release, [entry.parent.name for entry in entries])
        for document in (PROJECT / "README.md", PROJECT / "docs/yofaassets-comparison.md", UNITY_ROUTING_GUIDE):
            targets = MARKDOWN_LINK.findall(document.read_text(encoding="utf-8"))
            local_entries = (
                (document.parent / target).resolve()
                for target in targets
                if target.endswith("/SKILL.md") and "://" not in target
            )
            linked = {entry for entry in local_entries if entry.parent.parent == PROJECT}
            with self.subTest(document=document.relative_to(PROJECT)):
                self.assertEqual(linked, entries)
        testing = PROJECT / "unity-testing-skill/SKILL.md"
        packaging = {
            (UNITY_ROUTING_GUIDE.parent / target.split("#", 1)[0]).resolve()
            for target in MARKDOWN_LINK.findall(UNITY_ROUTING_GUIDE.read_text(encoding="utf-8"))
            if target.endswith("#test-packaging")
        }
        self.assertEqual(packaging, {testing})
        self.assertIn("\n## Test packaging\n", testing.read_text(encoding="utf-8"))

    def test_screen_profiles_and_reader_ship_together(self):
        source = PROJECT / "unity-ui-skill"
        published = PROJECT / "plugins/qin-unity-skills/skills/unity-ui-skill"
        for path in ("SKILL.md", "assets/screen-layouts.json", "assets/ScreenLayoutPolicy.cs", "assets/camera-aperture.svg", "references/screen-profiles.md"):
            with self.subTest(path=path):
                self.assertEqual((source / path).read_bytes(), (published / path).read_bytes())
        policy = json.loads((source / "assets/screen-layouts.json").read_text(encoding="utf-8"))
        self.assertEqual(policy["version"], 2)
        self.assertEqual(policy["edgeActions"]["sideCameraPlacement"], "shift-inward")
        self.assertEqual(policy["edgeActions"]["sideCameraAppearance"], "authored")
        self.assertEqual(policy["edgeActions"]["duoOuterHeader"], "single-row-at-camera")
        self.assertEqual(policy["edgeActions"]["duoOuterOrientation"], "portrait-and-landscape")
        self.assertIn(
            "references/screen-profiles.md#screen-adaptation-regression",
            (published / "SKILL.md").read_text(encoding="utf-8"),
        )
        limits = [profile["maxWidthOverHeight"] for profile in policy["profiles"]]
        self.assertEqual(limits[-1], 0)
        self.assertGreater(limits[0], 0)
        self.assertEqual(limits[:-1], sorted(set(limits[:-1])))
        self.assertEqual(len({p["id"] for p in policy["profiles"]}), len(limits))

    def test_layout_and_gameplay_skills_route_to_existing_game_architecture(self):
        self.assertIn("\n## Existing-game architecture\n", UNITY_CLI_GUIDE.read_text(encoding="utf-8"))
        for name in ("unity-assets-skill", "unity-code-skill"):
            entry = PROJECT / name / "SKILL.md"
            targets = MARKDOWN_LINK.findall(entry.read_text(encoding="utf-8"))
            with self.subTest(skill=name):
                routes = {
                    (entry.parent / target.split("#", 1)[0]).resolve()
                    for target in targets
                    if target.endswith("#existing-game-architecture")
                }
                self.assertEqual(routes, {UNITY_CLI_GUIDE})

    def test_package_links_resolve_and_references_are_linked(self):
        self.assertIn("\n## Standalone CLI\n", UNITY_CLI_GUIDE.read_text(encoding="utf-8"))
        entries = set(PROJECT.glob("unity-*-skill/SKILL.md"))
        for entry in sorted(entries):
            package = entry.parent
            linked_files = set()
            with self.subTest(package=package.name):
                source = entry.read_text(encoding="utf-8")
                self.assertNotIn("qin-unity-csharp-minimal-style", source)
                frontmatter, instructions = source.split("---\n", 2)[1:]
                self.assertIn(f"name: {package.name}", frontmatter.splitlines())
                self.assertRegex(frontmatter, r"(?m)^description: \S+")
                opening = instructions.strip().split("\n\n", 2)[1]
                self.assertTrue(opening.startswith("**Project rules come first.**"))
                self.assertIn("no project or registered shared owner governs Unity CLI", opening)
                standalone_routes = {
                    (package / target.split("#", 1)[0]).resolve()
                    for target in MARKDOWN_LINK.findall(opening)
                    if target.endswith("#standalone-cli")
                }
                self.assertEqual(standalone_routes, {UNITY_CLI_GUIDE})
            for document in sorted(package.rglob("*.md")):
                targets = MARKDOWN_LINK.findall(document.read_text(encoding="utf-8"))
                for target in targets:
                    local_path = target.split("#", 1)[0]
                    if not local_path or "://" in local_path:
                        continue
                    resolved = (document.parent / local_path).resolve()
                    with self.subTest(document=document.relative_to(PROJECT), target=target):
                        routed_entry = document == UNITY_ROUTING_GUIDE and resolved in entries
                        shared_reader = resolved == PROJECT / "unity-code-skill/scripts/read_topic.py"
                        explanation = resolved == TECH_EXPLAIN
                        image_audit = resolved == PROJECT / "unity-assets-skill/SKILL.md" and target.endswith("#admit-artwork-and-textures")
                        review = resolved == PERFORMANCE / "SKILL.md" and target.endswith("#review-every-unity-task")
                        image_replay = (
                            resolved == PERFORMANCE / "references/performance-cases.md"
                            and target.endswith("#replay-the-image-optimization-examples")
                        )
                        performance_handoff = package == PERFORMANCE and any(
                            resolved == entry_path or (entry_path.parent / "references") in resolved.parents
                            for entry_path in entries
                        )
                        shared_entry = routed_entry or shared_reader or explanation
                        explanation_style = document == TECH_EXPLAIN and resolved == PROJECT / "unity-code-skill/references/unity-csharp-rules.md"
                        server_data_ownership = (
                            package == TECH_EXPLAIN.parent and resolved == PROJECT / "unity-code-skill/references/so-data-controller.md"
                            and target.partition("#")[2] == "choose-the-owner-for-server-data"
                        )
                        explained_source = (
                            package == TECH_EXPLAIN.parent and resolved.suffix == ".cs"
                            and (PROJECT / "unity-code-skill/assets") in resolved.parents
                        )
                        if explained_source:
                            published = PROJECT / "plugins/qin-unity-skills/skills" / resolved.relative_to(PROJECT)
                            self.assertEqual(resolved.read_bytes(), published.read_bytes())
                        standard_link = image_audit or review or image_replay or explanation_style or server_data_ownership or resolved in SHARED_GUIDES
                        duo_route = document in DUO_OWNERS and resolved == DUO_ENTRY
                        duo_reference = package == DUO_ENTRY.parent and resolved in DUO_OWNERS
                        self.assertTrue(
                            shared_entry or standard_link or performance_handoff or explained_source
                            or duo_route or duo_reference or package in resolved.parents
                        )
                        self.assertTrue(resolved.is_file())
                        linked_files.add(resolved)
            with self.subTest(package=package.name):
                self.assertFalse(set((package / "references").glob("*.md")) - linked_files)
