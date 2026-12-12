---
name: testing-skill
description: Select and maintain focused tests for the public Unity Skills, catalog, routing, and the standalone C# source checker.
---

# Project testing

For a change to a Skill entry, exercise both catalog discovery and the selected operation link. A valid manifest can still point readers to the wrong procedure.

Use the smallest maintained case that can establish the change. Launch tests through the [tagged Cache workspace](../../../unity-code-skill/references/unity-cli.md#unity-cli-and-recording-output-locations). Use absolute source and runner paths when the working directory changes.

## Choose a test

- [Catalog and routing](references/test-cases.md#catalog-and-routing)
- [Unity CLI and C# checks](references/test-cases.md#unity-cli-and-c-checks)
- [Build inputs and archives](references/test-cases.md#build-inputs-and-archives)
- [Asset imports and UI](references/test-cases.md#asset-imports-and-ui)
- [Runtime costs and frame pacing](references/test-cases.md#runtime-costs-and-frame-pacing)
- [Shaders, particles and water](references/test-cases.md#shaders-particles-and-water)
- [Storage and lifecycle](references/test-cases.md#storage-and-lifecycle)
- [Charge Pulse and Job State Batches](references/test-cases.md#charge-pulse-and-job-state-batches)

## Run focused checks

Use a Python environment with PyYAML for the [Codex metadata](https://learn.chatgpt.com/docs/build-skills) checks. For a package change, prepare the [plugin mirror](../../../skills/ai-index/rules/repository.md) and run the catalog and routing suites from the tagged workspace. Substitute the absolute checkout path for `<repo>`. On Windows replace `python3` with `py -3`.

~~~text
python3 -B -m unittest discover -s "<repo>/.agents/skills/testing-skill/tests" -p test_skill_catalog.py
python3 -B -m unittest discover -s "<repo>/.agents/skills/testing-skill/tests" -p test_topic_routing.py
~~~

For another suite, select its filename with `-p`. The standalone C# checker uses `-s "<repo>/unity-code-skill/tests"`.

Run the [Codex C# writing regression](references/codex-writing-regression.md) for Level 2 Skill-behavior verification. Its four independent prompts exercise frame admission, texture ownership, Job slots and a warmed filter against the existing Charge Pulse assertions.

For checker changes, run its CLI on representative source and a tracked diff. For package changes, read back the built or installed package. Run the native example for changes to its behavior or assets.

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

## Run the image sizing fixture

[Measure sprite sizing, atlas packing and UI Toolkit rendering](references/native-replays.md#run-the-image-sizing-fixture).

## Hosted file acceptance

[Verify a live Cloud Save file round trip in an isolated profile](references/native-replays.md#hosted-file-acceptance).

## Mobile archive comparison

[Compare two same-format mobile builds and reconcile compressed bytes](references/native-replays.md#mobile-archive-comparison).
