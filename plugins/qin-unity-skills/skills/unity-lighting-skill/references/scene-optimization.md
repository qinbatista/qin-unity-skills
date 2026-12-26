# Optimize a 3D scene

## Inspect the scene before changing lighting

Use the receiving project's startup rules and the [Unity 3D Lighting entry](../SKILL.md#choose-an-operation). Start on new 3D scenes, whole-scene optimization or lighting changes. Confirm the scene type from its renderer and content. For a review, report findings and trials without editing the game. Keep the [car lesson](illumination.md#compare-lighting-and-play-the-final-shot) separate from the target. Choose the lowest cost that preserves the required image and gameplay on the chosen device.

1. **Find the rendered level.** Follow the entry scene, additive loads, spawned prefabs, pools, inactive variants, day and night states and camera stack. [Resolve the active quality tier and camera](rendering.md#trace-the-camera-and-frame). Record the device, resolution, render scale, frame and memory budgets. If the scene is empty, keep a simple preview light and defer baking, probe placement and performance claims until representative content exists.
2. **Inventory before edits.** Keep a clean baseline. On Unity 6.7 URP 17.7, [inspect a trusted copy](rendering.md#read-a-scene-in-unity) with `-qinInventory`. On other pipelines read equivalent data with the project's own tools. Record each hierarchy path or prefab family, its motion owner, active states, shadow casting and receiving, diffuse source, reflection use and cost. List lights, emissive surfaces and reflection captures separately.
3. **Verify motion.** Trace parent transforms, animation clips, skinning, physics, scripts, Timeline, material property blocks and shader deformation. Observe world transforms, bounds, visibility and light changes through a representative cycle, including spawn, travel and reset. Check external controllers even if the object has no components. Treat an unobserved or conflicting case as **Unknown** and exclude it from a permanent bake until resolved.

| Evidence | Classification and action |
| --- | --- |
| Fixed geometry, material and visibility across supported states | **Static** candidate. Check UVs, occlusion, `Contribute GI`, receive mode and `Reflection Probe Static` independently. |
| Moving, deforming, destructible, pooled or toggled object | **Dynamic**. Avoid permanent shadows, bounce and cubemap imprints. Test direct lighting and sample diffuse probes along the complete path. |
| Fixed fixture with animated emission or intensity | **Changing light**. Separate the stable housing from its varying contribution. Bake only the part that remains valid when it switches off. |
| No trustworthy runtime evidence, missing scripts or unknown spawn path | **Unknown**. Identify the owner, show the gap and use a reversible trial. Never mass-toggle Static. |

## Choose the cheapest acceptable combination

Write down the visible requirements first. Examples include wheel contact shadows, legible characters at both ends of a tunnel, an opening door without a ghost and a moving object visible in a mirror. Keep each accepted contribution active as the next stage is tested. Disable later contributions only in a controlled copy.

1. **Direct Light.** Cull redundant lights and unnecessary casters by range, layers and visibility. For fixed sources test [Baked, Mixed and Realtime](illumination.md#choose-light-modes). If no moving shadow is required, try baked lighting with probes first. If one is required, try one live key with static fills baked. Keep changing lamps realtime. Reduce [shadow distance, cascades and resolution](illumination.md#budget-shadows) where the target view allows. Mixed still pays for live direct work.
2. **Indirect Light.** Retain the selected direct light. Try [lightmaps on stable receivers and probes on movers](illumination.md#bake-and-check-receivers). Check texel density, memory and probe coverage, including the highest and lowest poses. Use the active probe system. Test emissive spill on another surface. Rebake changed static states. Trial dynamic GI only when changing bounce matters and the pipeline supports it.
3. **Cubemap.** Retain direct and diffuse lighting. For matte surfaces test reflections off. For glossy receivers try [shared baked probes](reflections.md#compare-capture-and-reception) on static and dynamic renderers. A moving receiver alone does not require recapture. If reflected content must change, compare a masked event-driven refresh with time slicing and live updates. Check the quality switch, texture creation and update counter in the Player before crediting any savings.

## Verify the choice

Compare the original, the cheapest credible trial and a quality-preserving alternative in a [matched Player run](rendering.md#verify-a-candidate). Fix the camera, route, quality, exposure, resolution, AA and frame cap. Warm up, repeat in alternating order and measure CPU and GPU p50/p95 in milliseconds apart from capture. Report bake bytes, memory, refresh spikes and missing evidence. Attribute a gain to an individual feature only with a one-change pair.

Reject failed visual or gameplay checks even when the timing is lower. Among passing trials minimize the bottleneck within budget. Where timings overlap, prefer the simpler setup with lower memory and fewer spikes. Keep the baseline if no trial wins. Report the object counts, required effects, chosen settings, rejected option and measured trade-off with matching frames. Scope the decision to the tested device. Recheck after content, lighting, quality or camera changes.
