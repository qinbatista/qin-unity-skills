---
name: unity-game-assets-list-skill
description: Build a visual inventory of exactly what shipped in a Unity APK, Android App Bundle or IPA. Use for package-size investigations, local Addressables, animation frames, scene art, music and evidence-backed lossless texture review.
---

# Game Assets List

**Project rules come first.** Follow the game's registered build workflow. Use the [standalone CLI gate](../unity-code-skill/references/unity-cli.md#standalone-cli) when permitted and no project or registered shared owner governs Unity CLI.

## Choose an operation

- [Inspect a built package and open its gallery](#inspect-a-package).
- [Read the size and optimization evidence](references/evidence.md) or [replay the Gold Panner case](references/gold-panner.md).
- Use [Unity Tech Explain](../unity-tech-explain-skill/SKILL.md) for technical explanations, [review affected runtime costs](../unity-performance-skill/SKILL.md#review-every-unity-task) for importer changes and [share verified improvements](../unity-code-skill/references/contributing.md#submit-a-skill-change) through the package owner.

## Inspect a package

1. Select the exact APK, AAB or IPA and its target. Use the physical archive as the membership authority. Remote catalog entries, project folder contents and source file sizes cannot establish inclusion. AAB size covers all modules in the bundle. Device-specific download and installed sizes require separate delivery evidence.
2. Install [the reader dependencies](scripts/requirements.txt) with Python 3.11+ in an isolated environment. Run [the inventory command](scripts/inventory.py) with that interpreter. Choose a new output directory in the user's report destination, outside Unity's runtime inputs. The command never writes to the package or game checkout.

   ~~~text
   python -m pip install -r "<skill>/scripts/requirements.txt"
   python "<skill>/scripts/inventory.py" --package "<release.aab>" --out "<report>" --title "Game name"
   ~~~

3. For a YoFaPublisher release, add the matching `--build-result <run>/result.json`, `--player-log <run>/logs/release-unity.log` and `--project <game>`. The tool verifies the package digest, reads the same run's source revision, and consults that Git tree. For other builds, optional `--project` and `--revision` provide lookup hints. Use `--language zh` for a Chinese gallery. Add `--compare-aab` to compare a local lossless AAB copy and link it from the package total when it saves bytes.
4. Open the generated `index.html` directly. The [gallery template](assets/gallery.html) ships in this Skill. The JSON link opens the adjacent `inventory.json`. Read `assets` for classified objects, `members` for every physical file and `playerSources` for supplementary build paths. Open a card to follow its source, bundle, serialized file and path ID. See [size, source and optimization evidence](references/evidence.md) before making a size claim.
5. Read back the package byte reconciliation and the extraction issues. An unreadable container remains visible and produces exit code 2. Keep generated galleries and previews with the requesting game or in the requested local report folder. Only the reusable viewer and measured example belong in the public pack.
