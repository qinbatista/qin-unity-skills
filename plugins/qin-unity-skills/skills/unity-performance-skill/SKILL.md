---
name: unity-performance-skill
description: Optimize Unity frame time, allocations, asset lifetime, physics, rendering and mobile pacing. Measure WebGL downloads and compressed build sizes.
---

# Unity Performance

**Project rules come first.** Follow registered workflows. Use the [standalone CLI gate](../unity-code-skill/references/unity-cli.md#standalone-cli) when permitted and no project or registered shared owner governs Unity CLI.

Use [Unity Tech Explain](../unity-tech-explain-skill/SKILL.md) when explaining how a Unity Skill, feature or code path works.

Use the [completion review](#review-every-unity-task) for every Unity request. For a linked game, use the registered `game-code-logic` and applicable `game-effect` or `unity-game-testing` workflow. Select a method that fits the receiving game and [share reusable improvements](../unity-code-skill/references/contributing.md#submit-a-skill-change).

For a runtime comparison, choose a reproducible scene and a cost that should change. Match target, load, warm-up, frame limits and capture settings.

## Integrate mobile frame pacing

Use the [mobile project installer](references/mobile-frame-pacing.md#integrate-into-the-selected-game) with `--create` as the default Qin entry for a new iOS or Android game. For an existing mobile game runtime integration, run it against the selected project. It adds the embedded detector, policy and four FPS tiers when the game lacks a pacing owner. Bind the detector, game policy and single setter to the game's real mode changes. Choose the initial tier and whether persistent pressure steps down one tier at a time.

## Review every Unity task

Trace the affected entry through callbacks, presentation and teardown, including feature and visual changes. For documentation or Editor work with no change to the running game, record that boundary and finish the cost review here.

For large or repeated images, [check peak zoom and apply verified replacements](references/mobile-content-review.md#replace-verified-duplicates-and-oversized-sources) and [open the review website](../unity-game-assets-list-skill/SKILL.md#review-and-optimize-textures).

For each asset addition or replacement, [establish its production or authoring use](../unity-assets-skill/SKILL.md#establish-who-uses-each-asset). For a full mobile game audit, use the [mobile content review](references/mobile-content-review.md). It covers packed contents, highest-use pixel sizing, independent scene and page loading, Addressables lifetimes, repeatable art, atlases and low-memory playback.

For every new or replaced image that also appears in a catalog, save or shared group, follow the [persisted and shared artwork review](references/mobile-content-review.md#trace-persisted-and-shared-artwork). Verify the feature that requests the image, the appearance drawn by a restored save and the exact signed package membership.

1. Select [cases](references/performance-cases.md#select-cases-from-the-change) for the costs the path can incur. Consider frame and fixed-step work, peak population, allocation, load and release, simulation, contacts, rendering and GPU load. Include trade-offs such as retained pool memory or Job waits.
2. For each applicable cost, record workload, baseline, proposed change, metric and failure or lifecycle boundary. Reuse a maintained case when it reaches the affected behavior. Otherwise exercise the game's real entry under normal and peak load, including relevant cancellation, reentry or exhaustion.
3. Inspect each result. Repair evidenced waste within scope while preserving authority, timing, ordering and appearance. Leave a bounded operation alone when it meets the target. For a read-only review, report findings and use permitted simulations. Separate simulated evidence from unverified target behavior.
4. Record the decision and result. Use a [matched comparison](references/measure-and-verify.md#compare-the-same-workload) for speed or memory claims. The [installed replay](references/performance-cases.md#run-the-installed-casebook) demonstrates the method. Verify the receiving game separately. Publish the inputs, measured result and replay with each optimization. For visual changes include source art and native output together, as in the [woodland examples](https://github.com/qinbatista/qin-unity-skills/tree/master/examples/image-optimization). Use the [tagged workspace](../unity-code-skill/references/unity-cli.md#unity-cli-and-recording-output-locations) for traces and captures and release them on delivery.

## Choose an operation

| When reviewing | Read |
| --- | --- |
| WebGL first download, compressed Player size or a CI size regression | [Measure each change](references/webgl-size.md#measure-each-change). Use the receiving project's steps, exclusions, budgets and evidence first. |
| Existing Canvas controls, repeated uGUI updates or extra raycast hits | [Unity uGUI](../unity-ugui-skill/SKILL.md#choose-an-operation) for small verified changes within the existing structure. |
| Large mobile package, memory termination, menu art in gameplay or a full content audit | [Mobile content review](references/mobile-content-review.md) |
| A group seems too large for the visible choices, or the user asks whether every shipped asset is used | [Reconcile shipped bytes and prove use](references/mobile-content-review.md#reconcile-shipped-bytes-and-prove-use) |
| SO startup, file stalls, cloud receipt queues or bursts of replicated fields | [Storage costs and measured workloads for all six modes](../unity-code-skill/references/so-data-controller.md#audit-storage-cost-by-mode). |
| Add or configure adaptive FPS for an iOS or Android game | [Mobile frame pacing](references/mobile-frame-pacing.md) |
| An `Update` loop scans every actor, or managed allocations recur | [Frame work and managed allocations](references/runtime-code.md#frame-work-and-managed-allocations) |
| Frequent spawns, destruction, or a pool that keeps growing | [Spawn and retire](references/runtime-code.md#spawn-and-retire) |
| Loading stalls, Addressables instantiation, or memory left after scene exit | [Load and release content](references/runtime-code.md#load-and-release-content) |
| Many similar objects, followers or characters | [Choose the simulation owner](references/simulation-and-effects.md#choose-the-simulation-owner) |
| Objects affect each other, hit a player or need pickup behavior | [Choose a collision model](references/simulation-and-effects.md#choose-a-collision-model) or [simplify a ground pickup](references/simulation-and-effects.md#simplify-a-ground-pickup) |
| Concurrent explosions, expensive shaders or particle overdraw | [Reuse an impact effect](references/simulation-and-effects.md#reuse-an-impact-effect) or [reduce shader and VFX cost](references/simulation-and-effects.md#reduce-shader-and-vfx-cost) |
| Repeated world art, resizable UI or a large sprite import | [Replay the image optimization examples](references/performance-cases.md#replay-the-image-optimization-examples). |
| A frame spike has no known cause, or a proposed improvement needs proof | [Compare the same workload](references/measure-and-verify.md#compare-the-same-workload) |
