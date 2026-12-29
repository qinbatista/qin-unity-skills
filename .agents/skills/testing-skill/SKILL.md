---
name: testing-skill
description: Select and maintain focused tests for the public Unity Skills, catalog, routing, and the standalone C# source checker.
---

# Project testing

For a change to a Skill entry, exercise both catalog discovery and the selected operation link. A valid manifest can still point readers to the wrong procedure.

Start with the [operation checks](references/host-acceptance.md#operation-coverage) for pack releases. Add a decision to the [question sheet](references/operation-questions.md) and its [answer key](references/operation-cases.md) for every new menu row. Use the smallest maintained functional case that can establish the change. Launch tests through the [tagged Cache workspace](../../../unity-code-skill/references/unity-cli.md#unity-cli-and-recording-output-locations). Use absolute source and runner paths when the working directory changes.

## Choose a test

- [Catalog and routing](references/test-cases.md#catalog-and-routing)
- [Unity CLI and C# checks](references/test-cases.md#unity-cli-and-c-checks)
- [Build inputs and archives](references/test-cases.md#build-inputs-and-archives)
- [Asset imports and UI](references/test-cases.md#asset-imports-and-ui)
- [Runtime costs and frame pacing](references/test-cases.md#runtime-costs-and-frame-pacing)
- [Shaders, particles and water](references/test-cases.md#shaders-particles-and-water)
- [Storage and lifecycle](references/test-cases.md#storage-and-lifecycle)
- [Charge Pulse and Job State Batches](references/test-cases.md#charge-pulse-and-job-state-batches)

## Verify Qin Optimization

Use [the integration suite](tests/test_optimization_link.py) for first-use download, the fixed Cache location, unchanged script names, site routing, ten case-specific Qin Optimization source paths and edit protection. Run domain suites and native replays in [Qin Optimization](https://github.com/qinbatista/qin-optimization-skill/blob/main/skills/ai-index/verification.md). The installed topic reader uses the live checkout at `~/.agents/skills/qin-unity-skills/Cache/remote-qin-optimization-skill/`, so also exercise the packaged routing suite there.

## Run focused checks

For runtime selection and dependency recovery, run [the packaged startup tests](tests/test_skill_runtime.py) from a tagged run. Check the launcher with a restricted PATH, an unavailable import and disabled updates.

Use Node for the case modules. Run `node --test "<repo>/.agents/skills/testing-skill/tests/case_runtime.mjs"` for changes to code samples or their display data. For spell checks use an interpreter with NumPy and Pillow. Charge Pulse evidence tests need FFmpeg, FFprobe and `CHARGE_PULSE_EVIDENCE` set to an existing task directory. Use PyYAML for [Codex metadata](https://learn.chatgpt.com/docs/build-skills) and Pillow with WebP support for decoded captures. For a package change, prepare the [plugin mirror](../../../skills/ai-index/rules/repository.md) and run all three suites from the tagged workspace. Measure the full archive with the prepared index. Substitute the absolute checkout path for `<repo>`. On Windows replace `python3` with `py -3`.

~~~text
python3 -B -m unittest discover -s "<repo>/.agents/skills/testing-skill/tests" -p test_skill_catalog.py
python3 -B -m unittest discover -s "<repo>/.agents/skills/testing-skill/tests" -p test_topic_routing.py
python3 -B -m unittest discover -s "<repo>/.agents/skills/testing-skill/tests" -p test_optimization_link.py
~~~

For another suite, select its filename with `-p`. The standalone C# checker uses `-s "<repo>/unity-code-skill/tests"`.

For each release, [verify the prepared package](scripts/host_acceptance.py). Keep the [discovery and selection checks](references/host-acceptance.md#cases). Run the scoped decisions for authorized clients and the [C# regression](references/codex-writing-regression.md) when the code path changes. Use the [manual handoff](references/host-acceptance.md#manual-claude-desktop-run) where needed. [CI](../../../.github/workflows/publish-plugin.yml) checks adapters, headings and prompt coverage without a model.

## Run the mobile frame pacing replay

[Verify installation, preserve an existing pacing owner and exercise all four tiers](references/native-replays.md#run-the-mobile-frame-pacing-replay).

## Run the foundation fixture

[Run the Editor cases for ScriptableObjects, local and remote storage, and Singleton lifetime](references/native-replays.md#run-the-foundation-fixture).

## Run the native wallet replay

[Verify cold restoration in an IL2CPP iOS Simulator player](references/native-replays.md#run-the-native-wallet-replay).

## Run the SO device probe

[Check the installed storage template with a physical iPhone and hosted services](references/native-replays.md#run-the-so-device-probe).

## Run the asset replacement cases

[Check PNG identity and retirement of a superseded animation](references/native-replays.md#run-the-asset-replacement-cases).

## Run the texture optimizer

Run Qin Optimization’s [asset audit tests](https://github.com/qinbatista/qin-optimization-skill/blob/main/tests/test_asset_audit.py) with Pillow 10.1 or newer. Use the [optimizer](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-game-assets-list-skill/references/texture-optimization.md) with a disposable Git-backed Unity 6 project and approved art. Include a 2048-square 8 × 8 sheet with independent cells and a non-sprite sRGB importer without mipmaps or NPOT scaling. Check the documented square burst, a second limiting axis and a covered camera slot that becomes visible on departure. Require independent import, exact GUID and metadata readback and the correct per-cell dimensions. Keep private art in the isolated run.

In the Android import replay on Unity 6000.7.0f1, the two source sheets totaled 6,350,907 bytes. At the 181-pixel peak the two 1536-square RGBA32 imports retained 192 pixels per cell. Using the two-level RGB error limit yielded 2,569,075 source bytes. These measurements describe the isolated inputs. Separately, the two saved game inventories counted 627 and 625 Main paths and a reduction of 4,722,233 source bytes including two retired fallbacks. Keep these comparisons separate.

## Run the image sizing fixture

[Measure sprite sizing, atlas packing and UI Toolkit rendering](references/native-replays.md#run-the-image-sizing-fixture).

## Hosted file acceptance

[Verify a live Cloud Save file round trip in an isolated profile](references/native-replays.md#hosted-file-acceptance).

## Mobile archive comparison

[Compare two same-format mobile builds and reconcile compressed bytes](references/native-replays.md#mobile-archive-comparison).
