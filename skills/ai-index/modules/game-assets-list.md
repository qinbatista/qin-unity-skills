# Game Assets List

Check each bullet of the effective inventory menu from the companion in [the three-host routing test](../../../.agents/skills/testing-skill/tests/test_topic_routing.py). When tracing an asset to its mounted consumer, check that an edit by [component type name](../../../.agents/skills/testing-skill/tests/fixtures/component-settings/README.md) opens the shared [settings check](../../../unity-code-skill/references/unity-game-code-structure-design.md#use-unity-settings-first) first.

Before sizing world art, [test one repeated edge](../../../unity-assets-skill/references/texture-intake.md#fit-a-repeat-to-a-path). The [Editor trial](../../../unity-testing-skill/assets/SpriteShapeTrial.cs) builds a temporary Sprite Shape. Check the saved geometry creator and physical path in the receiving game. Keep game-specific captures there.

For [scene sizing](../../../unity-game-assets-list-skill/SKILL.md#check-sprite-size-in-every-scene), resolve per-map addressable content before joining sprite draws with importer settings. Preserve both peak axes. Check soft art for restrictive caps or exhausted originals.

Check [shipped content](../../../unity-game-assets-list-skill/SKILL.md) separately from [runtime bundle residency](unity-code.md#other-unity-code-routes) in Addressables case 21. For [the map in case 18](../../../unity-performance-skill/references/local-cases.md#compare-local-and-remote-maps), distinguish an installed bundle, a downloaded disk copy and a live texture. Use cases 39 and 40 for first-use and tier transfer costs. Check content integrity separately in the [release tools](../../../unity-performance-skill/references/case-evidence.md#resource-loading). Exclude [gallery illustrations](unity-performance.md), frame traces and test kits from Player inventory. Keep a distinct lighting measurement for each configuration even when identical preview bytes share one poster. Count bundled assets separately from later river downloads. Verify costs in the game. Trace consumers before [edge trimming](../../../unity-game-assets-list-skill/SKILL.md#inspect-transparent-atlas-margins).

[Gallery](unity-performance.md) · [3D task](unity-lighting.md) · [Private tools](../../../unity-code-skill/references/unity-cli.md#check-tools-and-dependencies). Preserve [fox sources](unity-effects.md) and shared lantern UVs. Gestures mix Unity samples. Only Final loops the closing shot. Count shipped textures once. Exclude effect code previews, [review frames](unity-testing.md) and [physics captures](../../../unity-performance-skill/references/local-cases.md#game-physics). Check [tile page changes](../../../unity-performance-skill/references/case-evidence.md#draw-call-reduction) separately from the Tilemap renderer mode. Match [badge captures](../../../unity-performance-skill/references/local-cases.md#preserve-the-badge-captures) by decoded RGBA.

[Qin Optimization](https://github.com/qinbatista/qin-optimization-skill) owns the [guide](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-game-assets-list-skill/GUIDE.md), [code and tests](https://github.com/qinbatista/qin-optimization-skill/blob/main/skills/ai-index/index.json). Qin Unity owns the [launcher](../../../unity-code-skill/scripts/optimization_link.py) and [reader](../../../unity-code-skill/scripts/read_topic.py).

## Image review

The [asset audit shortcut](../../../unity-game-assets-list-skill/references/asset-audit.md#asset-audit) opens the full audit with the [installed reader](../../../unity-code-skill/scripts/read_topic.py). Compare both titles in [the routing tests](../../../.agents/skills/testing-skill/tests/test_topic_routing.py).

Keep game-authored map inputs distinct from generated lighting variants. Count shared textures once. Include sprite secondary textures for stock URP materials when checking [receiver coverage](unity-effects.md).

[Trace usage](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-game-assets-list-skill/references/image-use.md#trace-an-image-through-the-game) with [review_usage.py](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-game-assets-list-skill/scripts/review_usage.py) before encoding. Check consumers, peak size, imports and retirement. Run [UI discovery](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-ui-art-optimization-skill/references/game-audit.md#audit-a-whole-game) and [inspect every image](unity-procedural-art.md), including unassigned art and independent frame players. Build only for delivery or verification.

Use [Editor sample sizes](../../../unity-performance-skill/references/case-evidence.md#all-18-editor-encodes) only for the recorded frames. Measure the receiving asset and build separately. For [texture optimization](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-game-assets-list-skill/references/texture-optimization.md), distinguish [consumer bounds](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-game-assets-list-skill/scripts/texture_budget.py) (`--bounds`) from completed `--usage`. Apply [the optimizer](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-game-assets-list-skill/scripts/optimize_textures.py) by path. Verify imports and scene totals.

Include unassigned art with `plan --packed`. For [native pixel comparisons](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-game-assets-list-skill/references/texture-optimization.md#verify-native-pixels) run `probe_asset_use.py --native-hash` then `verify-native`. Check prior imports with `--before`.

[Texture review](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-game-assets-list-skill/references/asset-audit.md#review-duplicate-and-oversized-images) separates files, pixels, GUIDs and name hints. Match `--usage` to the same snapshot.

Reconcile the inventory with [Data Saver](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-performance-skill/references/game-saver.md#default-to-data-saver) before validating first download.

Run [measured WebGL trials](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-performance-skill/references/webgl-tiers.md#from-resource-review-to-a-measured-change) on the build.

## Private game inventory

[Assets](../../../unity-game-assets-list-skill/SKILL.md#choose-an-operation) searches folder and package totals at `#library`. Both tabs use the final package. Separate source-only files. [Suggestions](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-game-assets-list-skill/references/visual-review.md) ranks costs at `#plan` and `#clusters`. [Test](../../../.agents/skills/testing-skill/tests/test_topic_routing.py) package scope, small effects, Play bounds and removal separately. See [Draw Calls](unity-performance.md).

Open [private review](../../../unity-game-assets-list-skill/SKILL.md#open-asset-review-mode) via [the viewer](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-game-assets-list-skill/references/asset-audit.md#open-asset-review-mode) with `--project <game> --live`. Check [WebGL columns](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-game-assets-list-skill/assets/platform-review.js) against [delivery](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-game-assets-list-skill/scripts/webgl_delivery.py), scenes, Resources and Addressables. Keep HTML, JSON and CSV in ignored `Cache/temp-*/review/`. Portals open it or copy a prompt.

[Audit individual assets](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-game-assets-list-skill/references/asset-audit.md#check-sizes-without-launching-unity) via [audit_assets.py](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-game-assets-list-skill/scripts/audit_assets.py). Use [probe_asset_use.py](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-game-assets-list-skill/scripts/probe_asset_use.py) for the [Editor probe](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-game-assets-list-skill/scripts/UnityAssetUseProbe.cs) and [asset_routes.py](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-game-assets-list-skill/scripts/asset_routes.py) for selector chains. Preserve unknown routes and shared consumers, including tests. Verify by [native replay](../../../.agents/skills/testing-skill/references/native-replays.md#run-the-asset-audit-fixture).

The [standalone website](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-game-assets-list-skill/references/player-build-inputs.md#open-the-standalone-asset-website) uses [player_gallery.py](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-game-assets-list-skill/scripts/player_gallery.py). Offline access requires populated scene reviews.

Use [the exporter commands](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-game-assets-list-skill/references/player-build-inputs.md#choose-the-export-command) or a matching inventory. `--sources-only` omits scene attribution.

Separate scene, platform and archive bytes. Verify archive SHA-256.

[Inspect build inputs](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-game-assets-list-skill/GUIDE.md#inventory-the-current-unity-build-inputs) with [player_assets.py](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-game-assets-list-skill/scripts/player_assets.py). Verify target, profile and local Addressables membership against the [evidence contract](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-game-assets-list-skill/references/player-build-inputs.md). Legacy scene filters require one proven enabled scene.

[Export in the existing Unity project](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-game-assets-list-skill/references/player-build-inputs.md#export-in-the-existing-unity-project) with `--in-project`. Require complete matching receipts. Isolate new packing plans.

[Refresh a saved inventory](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-game-assets-list-skill/references/player-build-inputs.md#refresh-a-saved-inventory) from matching inputs. Keep the last complete output on failure.

Reuse macOS import caches only from a closed same-volume project.

[Reconcile totals](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-game-assets-list-skill/references/player-build-inputs.md#reconcile-project-and-scene-sizes). Count shared files per referencing scene and once per project.

[Resolve a copied scene ID](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-game-assets-list-skill/GUIDE.md#find-a-scene-and-its-assets-by-id) with `scene_assets.py --review` or `--inventory`.

## Shipped archives

[Inspect the package](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-game-assets-list-skill/GUIDE.md#inspect-a-package) via the [reader](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-game-assets-list-skill/scripts/inventory.py). Trace membership and byte ranges via [native reader](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-game-assets-list-skill/scripts/packed_objects.py), [source resolver](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-game-assets-list-skill/scripts/artwork_sources.py), [group builder](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-game-assets-list-skill/scripts/asset_groups.py) and [payload reader](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-game-assets-list-skill/scripts/payload_sizes.py).

[Build and review](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-game-assets-list-skill/GUIDE.md#build-and-review-a-fresh-package) via [review_package.py](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-game-assets-list-skill/scripts/review_package.py). Require a successful build and platform manifest. Use the [first-run guide](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-game-assets-list-skill/references/build-and-review.md) or [existing artifact audit](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-game-assets-list-skill/GUIDE.md#run-the-local-package-audit) for APK, AAB or IPA.

Match `game-assets.json` to the grouped [gallery](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-game-assets-list-skill/assets/gallery.html) and `inventory.json` to physical IDs. The [renderer](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-game-assets-list-skill/scripts/gallery.py) refreshes the grouped data and page.

Check the [evidence contract](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-game-assets-list-skill/references/evidence.md), [Gold Panner case](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-game-assets-list-skill/references/gold-panner.md) and [project test map](../../../.agents/skills/testing-skill/SKILL.md). Keep commercial galleries and archives with their authorized local owner.

[Embed the verified archive viewer](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-game-assets-list-skill/references/package-inspection.md#embed-the-verified-viewer) only with matching grouping and byte readers, independently of scene review.
