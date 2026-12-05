"""Package-backed membership, lossless comparison and failure boundaries."""

import hashlib
import io
import json
import re
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path
from types import SimpleNamespace

from PIL import Image

PROJECT = Path(__file__).resolve().parents[4]
sys.path.insert(0, str(PROJECT / "unity-game-assets-list-skill/scripts"))
from build_sources import player_sources
from compare_aab import compare
from gallery import package_attribution, write_gallery
from inventory import generate
from media import encode_candidate, review_texture


class GameAssetsListTests(unittest.TestCase):
    def setUp(self):
        workspace = tempfile.TemporaryDirectory()
        self.addCleanup(workspace.cleanup)
        self.workspace = Path(workspace.name)
        self.package = self.workspace / "game.aab"
        self.output = self.workspace / "gallery"
        self.args = SimpleNamespace(package=self.package, out=self.output, title="A < B", language="en")
        self.args.compare_aab = False
        self.args.project = self.args.revision = self.args.build_result = self.args.player_log = None

    def test_real_archive_and_gallery_share_membership_and_sizes(self):
        pixels = Image.new("RGBA", (10, 20), (15, 60, 75, 200))
        blob = io.BytesIO()
        pixels.save(blob, "PNG")
        with zipfile.ZipFile(self.package, "w", zipfile.ZIP_DEFLATED) as z:
            z.writestr("base/assets/Signed/real.png", blob.getvalue())
            z.writestr("base/assets/aa/catalog.json", '{"location":"remote-only.png"}')
        self.assertEqual(generate(self.args), 0)
        report = json.loads((self.output / "inventory.json").read_bytes())
        self.assertEqual(len(report["assets"]), 2)
        self.assertFalse(any("remote-only" in row["name"] for row in report["assets"]))
        art = next(a for a in report["assets"] if a["type"] == "Image")
        self.assertEqual((art["width"], art["height"]), pixels.size)
        with Image.open(self.output / art["preview"]) as thumb:
            self.assertEqual(thumb.size, pixels.size)
        size = sum(m["zipBytes"] for m in report["members"])
        self.assertEqual(size + report["package"]["zipStructureBytes"], self.package.stat().st_size)
        html = (self.output / "index.html").read_text()
        embedded = re.search(r'<script type="application/json" id="data">(.*?)</script>', html, re.S)
        self.assertEqual(json.loads(embedded[1]), report)
        self.assertIn('aria-controls="category-list"', html)
        self.assertIn('id="category-list" role="listbox"', html)
        self.assertNotIn("optgroup", html)
        self.assertIn('id="media-edge"', html)
        self.assertNotIn('class="page-index"', html)
        self.assertNotIn('href="inventory.json"', html)
        self.assertNotIn('id="search-open"', html)
        self.assertNotIn("/*__GALLERY_", html)
        manifest = self.output / "inventory.json"
        saved = manifest.read_bytes()
        write_gallery(report, self.output / "index.html", "Localized </script> title")
        refreshed = (self.output / "index.html").read_text(encoding="utf-8")
        view = json.loads(re.search(r'<script type="application/json" id="view">(.*?)</script>', refreshed, re.S)[1])
        self.assertEqual(view["title"], "Localized </script> title")
        self.assertNotIn("Localized </script> title", refreshed)
        self.assertEqual(manifest.read_bytes(), saved)
        self.assertEqual(view["totals"]["images"], {"bytes": art["zipBytes"], "estimated": False})
        self.assertEqual(sum(view["shares"]) + report["package"]["zipStructureBytes"], self.package.stat().st_size)
        with self.assertRaisesRegex(ValueError, "new output"):
            generate(self.args)

    def test_shared_member_allocation_preserves_bytes_unknowns_and_stable_ties(self):
        report = {
            "members": [{"id": 0, "zipBytes": 5}, {"id": 1, "zipBytes": 7},
                        {"id": 2, "zipBytes": 11}, {"id": 3, "zipBytes": 13}],
            "assets": [
                {"id": 0, "member": 0, "category": "images", "serializedBytes": 20},
                {"id": 1, "member": 0, "category": "audio", "serializedBytes": 5, "streamBytes": 15},
                {"id": 2, "member": 0, "category": "scenes"},
                {"id": 3, "member": 1, "category": "files", "zipBytes": 7},
                {"id": 4, "member": 2, "category": "fonts", "serializedBytes": 2},
                {"id": 5, "member": 2, "category": "fonts", "serializedBytes": 1},
                {"id": 6, "member": 2, "category": "fonts", "serializedBytes": 0},
            ],
        }
        result = package_attribution(report)
        self.assertEqual(result["shares"], [3, 2, None, 7, 7, 4, 0])
        self.assertEqual(result["totals"]["images"], {"bytes": 3, "estimated": True})
        self.assertEqual(result["totals"]["audio"], {"bytes": 2, "estimated": True})
        self.assertEqual(result["totals"]["fonts"], {"bytes": 11, "estimated": False})
        self.assertIsNone(result["totals"]["scenes"]["bytes"])
        self.assertEqual(result["unattributedBytes"], 13)
        self.assertEqual(sum(v["bytes"] or 0 for v in result["totals"].values()) + result["unattributedBytes"], 36)

    def test_unreadable_unity_container_stays_in_package_accounting(self):
        with zipfile.ZipFile(self.package, "w") as z:
            z.writestr("assets/aa/Android/unreadable.bundle", b"not a serialized bundle")
        self.assertEqual(generate(self.args), 2)
        report = json.loads((self.output / "inventory.json").read_bytes())
        self.assertEqual([m["path"] for m in report["members"]], ["assets/aa/Android/unreadable.bundle"])
        self.assertEqual(report["issues"][0]["member"], 0)

    def test_player_log_requires_one_real_table(self):
        log = self.workspace / "unity.log"
        table = ("Used Assets and files from the Resources folder, sorted by uncompressed size:\n"
                 " 4.0 mb  0.2% Assets/Font.asset\nEnd of table\n")
        for content in ("a Gradle build\n", table + "other task\n" + table):
            log.write_text(content)
            with self.assertRaises(ValueError):
                player_sources(log)
        log.write_text(table)
        self.assertEqual(player_sources(log), [{"path": "Assets/Font.asset", "reportedSize": "4.0 mb"}])

    def test_texture_candidate_exactly_decodes_and_unknown_never_passes(self):
        image = Image.new("RGBA", (2, 2), (51, 102, 153, 204))
        o = review_texture(image, "RGBA32", 1, 16)
        self.assertFalse(o["checked"])
        tex = SimpleNamespace(m_PlatformBlob=None, object_reader=SimpleNamespace(version=(6000, 0, 0, 1), platform=13))
        encode_candidate(self.workspace, image, tex, o)
        data = (self.workspace / o["candidate"]).read_bytes()
        self.assertEqual(len(data), 8)
        self.assertEqual(hashlib.sha256(data).hexdigest(), o["candidateSha256"])
        self.assertTrue(o["decodedPixelsMatched"])
        image.putpixel((0, 0), (1, 7, 127, 129))
        self.assertTrue(review_texture(image, "RGBA32", 1, 16)["checked"])
        self.assertIsNone(review_texture(image, "RGBA32", 2, 20))

    def test_aab_comparison_reads_back_every_member_and_preserves_existing_outputs(self):
        with zipfile.ZipFile(self.package, "w", zipfile.ZIP_DEFLATED, compresslevel=1) as z:
            z.writestr("BundleConfig.pb", b"config")
            z.writestr("base/assets/repeated.dat", bytes(range(32)) * 5000)
        new = self.workspace / "candidate.aab"
        result = compare(self.package, new)
        self.assertGreater(result["savedBytes"], 0)
        self.assertEqual(result["expandedMembers"], "sha256-identical")
        with self.assertRaises(FileExistsError):
            compare(self.package, new)
        with zipfile.ZipFile(new) as z:
            self.assertEqual(z.read("base/assets/repeated.dat"), bytes(range(32)) * 5000)
        self.args.compare_aab = True
        self.assertEqual(generate(self.args), 0)
        entry = json.loads((self.output / "inventory.json").read_bytes())["packageComparison"]
        self.assertEqual(entry["savedBytes"], result["savedBytes"])
        self.assertEqual((self.output / entry["file"]).read_bytes(), new.read_bytes())


if __name__ == "__main__":
    unittest.main()
