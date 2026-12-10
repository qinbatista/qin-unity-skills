---
name: unity-game-assets-list-skill
description: Measure assets selected by the current Unity project without producing a package. Build and measure a fresh APK, AAB or IPA when final archive bytes are requested.
---

# Game Assets List

**Project rules come first.** Follow the game's registered build workflow. Use the [standalone CLI gate](../unity-code-skill/references/unity-cli.md#standalone-cli) when permitted and no project or registered shared owner governs Unity CLI.

## Choose the size evidence

| Question | Evidence |
| --- | --- |
| Which saved Unity source files are inputs to the next build? | Use the Player input inventory for the active target. Filter by confirmed scene references and count original file bytes once per source path. |
| What can Unity code report during a build? | Read the build's `BuildReport.packedAssets` and each `PackedAssetInfo.packedSize` for Unity's packed data. Use the final mobile archive for delivery bytes. |
| How large is the actual game package? | Run a fresh build for the requested target and profile. Use the exact IPA, AAB or APK file size and reconcile it with the compressed ZIP members and archive structure. |
| How much does each shipped asset occupy? | Use asset records resolved from that exact package. Measure Unity object and stream ranges for the payload view. Assign compressed bytes to an asset when its ZIP members are independently attributable. |

See [the measurement contract](references/evidence.md#measure-asset-sizes) for shared bundles, multiple physical copies, store delivery and unitemized bytes.

## Choose an operation

- [Inventory the current Unity build inputs](#inventory-the-current-unity-build-inputs) for the website or a source asset size review.
- [Find a scene and its assets by ID](#find-a-scene-and-its-assets-by-id) when the user supplies an ID from the scene toolbar.
- [Build and review a fresh package](#build-and-review-a-fresh-package) when the task requires final compressed bytes from a new archive.
- [Run the local audit](#run-the-local-package-audit) or [open the gallery](#inspect-a-package) for an explicitly selected existing package.
- [Refresh an existing gallery](#refresh-a-gallery) with its saved inventory.
- [Read the size and optimization evidence](references/evidence.md) or [replay the Gold Panner case](references/gold-panner.md).
- Use [Unity Tech Explain](../unity-tech-explain-skill/SKILL.md) for technical explanations, [review affected runtime costs](../unity-performance-skill/SKILL.md#review-every-unity-task) for importer changes and [share verified improvements](../unity-code-skill/references/contributing.md#submit-a-skill-change) through the package owner.

## Inventory the current Unity build inputs

Use the [Player input exporter](scripts/player_assets.py) with the project's installed Unity 6 editor and registered CLI. Give it a fresh work directory inside the owning task Cache and an inventory destination. The active target and scene configuration determine membership.

Use `--in-project` to export JSON from the existing Unity project. This route uses its saved target, scenes, settings and existing Library. Close that project in the Editor before starting the batch run. For a project that uses Addressables, pass a complete native receipt from the same saved inputs with `--addressables-receipt`. The direct route reuses the verified local membership from that receipt and calls Unity for the current scene and settings dependencies, Resources and StreamingAssets.

~~~text
python -B "<skill>/scripts/player_assets.py" --in-project --project "<game>" --work "<task-cache>/capture" --out "<report>/inventory.json" --unity-policy "<registered-unity-cli-launcher>"
~~~

For a first Addressables capture or changed Addressables inputs, use the isolated input scan to run the configured content builder away from the original project. Supported Packed Mode builders can provide native Addressables membership before bundle serialization. The output is an inventory and the temporary scan workspace can be released.

~~~text
python -B "<skill>/scripts/player_assets.py" --project "<game>" --work "<task-cache>/capture" --out "<report>/inventory.json" --unity-policy "<registered-unity-cli-launcher>"
~~~

Read `target`, `profile`, `scenes` and `issues` before interpreting `assets`. The manifest declares `sizeBasis: "source-file"`. Unity resolves which project files belong to the current input list. The [native exporter](scripts/UnityPlayerAssetReport.cs) reads each admitted file's length once. A failed scan keeps the previous output and reports the native cause. Use the [Player evidence guide](references/player-build-inputs.md) to recover a failed scan or interpret the report.

Use the [source size reconciliation](references/player-build-inputs.md#reconcile-project-and-scene-sizes) when scene and project totals differ. Scene values include native references and verified local Addressables reached through serialized asset references. The size dialog explains the project-wide split between single-scene, shared and unassigned files. Use the matching completed build for packed payload or compressed archive bytes.

YoFaAssets opens this inventory from its Unity Assets card and game page, including for games with existing releases. The page checks the saved Unity inputs and runs the exporter when the inputs or exporter change. The website workflow ends at the Unity inventory. The header shows the full project source size. The scene menu sorts scenes by descending referenced source size. Asset type sections list each selected scene file once. Images appear first, and each section orders assets by source size with usable image previews at the start of Images. Cards without a usable thumbnail show an embedded icon based on the Unity asset type or file extension. Font cards show formats such as TTF and OTF. A green border marks files referenced by multiple scenes. Hover or focus a card to read its filename, type, exact bytes and path.

## Find a scene and its assets by ID

Copy the ID beside the scene size in YoFaAssets. Run this command from the registered YoFaAssets checkout to resolve the copied project-qualified ID against its saved inventory.

~~~text
python -B bin/yofa_assets.py scene-id "<game>:<scene GUID>"
~~~

For a standalone inventory, run [scene_assets.py](scripts/scene_assets.py) with `--inventory "<inventory.json>"` and the copied ID or bare Unity GUID. Supply `--project "<Unity project>"` for a legacy inventory whose scene GUIDs must be read from saved `.meta` files. Read the returned `scenePath` in Unity and use `assets` for the exact source paths and byte counts in that saved scene inventory. A lookup uses the saved evidence directly.

## Build and review a fresh package

Use [review_package.py](scripts/review_package.py) when the user requests the final bytes for a new artifact. Install the pack and reader dependencies using the [first-run guide](references/build-and-review.md). Pass the requested package format and a new work directory. The standalone Android route uses the project's saved inputs and a selected Build Profile when provided. Registered projects and IPA exports use the project's existing build command.

Review the exact archive bytes and SHA-256 printed at the end. Read `report/index.html` for the gallery and `report/game-assets.json` for the grouped list in code. The build must succeed and produce the requested file before inspection begins. Keep the audit of an existing package for a request that names that artifact.

## Run the local package audit

Use the [audit command](scripts/audit_package.py) when the request names an existing archive or requires ranked terminal output after a fresh review. Use Python 3.11+ with the [reader dependencies](scripts/requirements.txt) in a local Python environment. The command shows the largest shipped game assets and supported findings for the supplied artifact.

~~~text
python -m pip install -r "<skill>/scripts/requirements.txt"
python -B "<skill>/scripts/audit_package.py" --package "<release.aab>"
~~~

Use `--find M155` to match an asset name, project path or archive path. Use `--sort archive` to rank by itemized package bytes, `--top 0` to print every selected item, or `--csv "<report>/asset-audit.csv"` to save all matching items with display values and exact bytes. The default displays 20 items ordered by Unity data size. With a matching YoFaPublisher receipt and project, pass `--build-result` and `--project`, and optionally `--player-log`, to bind source sizes and recover project paths. The audit reads an existing build and either prints to the terminal or writes the selected CSV.

The audit flags a tested lossless texture opportunity when its decoded pixels match and its stored texture bytes decrease. It highlights identical encoded texture data stored in multiple package files and reports any physically shipped SDK samples separately. Confirm dependencies and target behavior before changing an import or bundle. Shared ZIP entries show their full compressed size in `File total`. Exit code 0 means the package was read, 1 means input or output failed, and 2 means the inventory or Unity measurements are incomplete.

### Verify a YoFaPublisher package

From the registered Publisher checkout, use `python -B Core/yofapublisher.py paths --project <ProjectKey> --platform <ios|android> --run <RunId>` to locate a retained artifact. Check the successful run and immutable `result.json`. Match the package name, platform, bytes and SHA-256. For source lookup, use the Unity export log from that run and the game checkout containing its frozen commit.

~~~text
python -B "<skill>/scripts/audit_package.py" --package "<exact artifact>" --build-result "<run>/result.json" --player-log "<run>/logs/<mode>-unity.log" --project "<game checkout>"
~~~

Compare the artifact size and SHA-256 with the Publisher result. Inspect a dedicated ZIP entry and a shared bundle. Use a task-owned scratch directory for audit CSVs and readbacks. This check uses the retained artifact and its receipt.

## Inspect a package

1. For an existing artifact review, select the exact APK, AAB or IPA and its target. Use the physical archive as the membership authority. An AAB size covers all modules in the bundle. Device-specific download and installed sizes require separate delivery evidence.
2. Install [the reader dependencies](scripts/requirements.txt) with Python 3.11+ in an isolated environment. Run [the inventory command](scripts/inventory.py) with that interpreter. Choose a new output directory in the user's report destination, outside Unity's runtime inputs. The command never writes to the package or game checkout.

   ~~~text
   python -m pip install -r "<skill>/scripts/requirements.txt"
   python "<skill>/scripts/inventory.py" --package "<release.aab>" --out "<report>" --title "Game name"
   ~~~

3. For a YoFaPublisher release, add the matching `--build-result <run>/result.json`, `--player-log <run>/logs/release-unity.log` and `--project <game>`. The tool verifies the package digest, reads the same run's source revision, and consults that Git tree. For other builds, optional `--project` and `--revision` provide lookup hints. Use `--language zh` for a Chinese gallery. Add `--compare-aab` to compare a local lossless AAB copy and link it from the package total when it saves bytes.
4. Open the generated `index.html`. For the same game asset list in code, read `game-assets.json` and iterate `items`. Its package SHA-256 identifies the build. Each item's `recordIds` identifies the contributing objects or files in `inventory.json`. Use this lower-level inventory for byte accounting and source investigation.
5. The [grouping rules](references/evidence.md#game-asset-membership-and-groups) combine related physical records into one item per owner, with scene evidence for game membership. The actual package total stays fixed when switching the asset measurement. The compressed view shows bytes attributable to complete ZIP entries. Shared compressed files have their totals in asset details. The payload view shows deduplicated object and stream ranges. Compare the measured subtotal and its coverage before comparing categories. MB means 1,000,000 bytes.
6. Read back the package byte reconciliation and the extraction issues. An unreadable container remains visible and produces exit code 2. Keep generated galleries and previews with the requesting game or in the requested local report folder. Only the reusable viewer and measured example belong in the public pack.

## Refresh a gallery

The YoFaAssets embed uses the host workspace palette through `data-workspace-appearance` and its `--glass-*` tokens. Keep the hosted background transparent, align the summary controls with the host toolbar, and verify the embedded report and its narrow layout. Standalone reports retain their own palette and remain usable offline.

Run the [standalone renderer](scripts/gallery.py) against an existing `inventory.json` to update its adjacent webpage and `game-assets.json`. Supply `--display-title` for a localized game name. Standard Python suffices. For an older inventory, rescan the release with its matching project revision and publisher receipt to recover stream offsets, serialized file lengths, source sizes, compiled stylesheet bindings, layer manifests and controller links. Missing measurement evidence stays unitemized.

~~~text
python "<skill>/scripts/gallery.py" "<report>/inventory.json" --display-title "Game name"
~~~

Check the menu counts against `game-assets.json`. Open a PSD and a frame group, follow a constituent to its physical file and compare its Unity size with its distinct serialized and stream byte ranges. Check a dedicated ZIP entry and a shared bundle in both size modes. Scroll through a batch boundary and switch categories. See [size measurements](references/evidence.md#measure-asset-sizes).

## Embed the verified viewer

YoFaAssets opens the selected game's Unity input receipt with verified `player-assets.html` and `player-assets.js`. It takes the title, source total, target and filters from the viewer and presents them in one toolbar. Mount cards in batches and limit preview reads to the viewport. Direct archive audit URLs identify an exact package digest and use `package_attribution(inventory)` from the verified release. When changing `asset_groups.py` or `payload_sizes.py`, update the corresponding SHA-256 in `VIEW_DEPENDENCIES` and run the archive viewer case.
