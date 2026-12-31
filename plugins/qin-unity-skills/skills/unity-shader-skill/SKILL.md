---
name: unity-shader-skill
description: Generate and bind Normal Maps and Mask Maps for Unity 2D games. Add or optimize 2D lighting. Find Point Light 2D sources, map every lit layer and isolate interactive masks. Teach 2D lighting with the interactive offline fox scene, sprite layers, Base Map, Global Light 2D, moving Point Light 2D, Normal Map, Mask Map and Emission. Install each new Unity 2D game’s editable shader, generate Normal, Mask and HDR maps, wire player switches and add Light 2D. Author or debug Shader Graph, ShaderLab, HLSL, Sprite Lit, mesh shading, UI frames, VFX surfaces, dissolve and distortion.
---

# Unity Shader

**Project rules come first.** Follow the project's rules and registered workflows. Use the [standalone CLI gate](../unity-code-skill/references/unity-cli.md#standalone-cli) when permitted and no project or registered shared owner governs Unity CLI.

Codex, Claude Code and Gemini follow this same text. Where it names something a host provides, such as how to call a Skill, the rules file or the task ID, use [your host's column](../unity-code-skill/references/ai-hosts.md#find-your-host).

For a grouped or native plugin install, first run `python3 -IB "../unity-code-skill/scripts/skill_pack_update.py" use` from this Skill folder unless offline, read-only or updates are disabled. On `updated`, reopen this file. Continue locally on failure. Set `QIN_SKILLS_OFFLINE=1` for local-only companion commands.

Before running tools, [check the runtime and dependencies](../unity-code-skill/references/unity-cli.md#check-tools-and-dependencies). Use the newest compatible stable release for required installations and verify the operation after repair.

Use [Unity Tech Explain](../unity-tech-explain-skill/SKILL.md) for explanations. Before delivery [review the affected runtime costs](../unity-performance-skill/SKILL.md#review-every-unity-task) and [share reusable improvements](../unity-code-skill/references/contributing.md#submit-a-skill-change).

Start at the visible draw. Bind the actual renderer, material slot, pipeline and property owner. A static repair needs that draw and its consumers. For a moving effect, take the [subject and clock](../unity-effects-skill/SKILL.md#scope-one-subject) from Unity Effects. Hand particle birth, travel and contacts to [Unity VFX](../unity-vfx-skill/SKILL.md#choose-an-operation).

For linked work use the game's registered library interface to [check cases by visible mechanism](../unity-effects-skill/references/effect-cases.md#select-a-case-for-each-job). Adapt verified, compatible parts. With no usable case or in a standalone project, [build from the renderer](references/materials.md#build-from-the-renderer) using the game's own inputs. Run the [native draw checks](references/materials.md#verify-the-active-draw) for changes.

When a shared material changes, [check its consumers](../unity-code-skill/references/global-skill-routing.md#scope-and-review-a-change) at the same camera and property values. Compare the affected draw with an unchanged renderer that shares the material. A graph preview cannot show an override applied at runtime.

## Choose an operation

Try [material settings and built-in graph controls](../unity-code-skill/references/unity-game-code-structure-design.md#use-unity-settings-first) before writing a custom function or a runtime property driver.

For [color variants](../unity-assets-skill/references/texture-intake.md#reuse-art-for-color-variants), keep the same source and shared material. Select only the affected region when a whole-surface tint would change other colors.

| Intent | Procedure |
| --- | --- |
| Shade a flowing icon halo with orbiting notes or runes | [Bind the halo pass](../unity-ui-skill/references/frame-effects.md#orbit-symbols-around-an-icon). Verify flow with the symbols stopped. |
| Ship a gameplay material with a WebGL fallback | [Plan both renderers](../unity-vfx-skill/SKILL.md#prepare-both-renderers). Pair the material and mask with a supported pass. Verify depth, clipping, alpha, keywords and shader stripping in the actual WebGL build. |
| Generate procedural artwork from a reference or verify a texture-free alternative | [Unity Procedural Art](../unity-procedural-art-skill/SKILL.md#choose-an-operation) for material presets and full motion comparison. |
| Compare shader quality, GPU cost, particle budgets or 30 simultaneous casts | [Run the standalone player comparison](../unity-effects-skill/references/spell-lab.md#compare-player-load-and-shader-alternatives). |
| Reproduce the same Shader Graph and VFX Graph brief or diagnose frame hitches | [Compare clocks, particles, pixels and measured frame times](../unity-effects-skill/references/spell-lab.md#verify-timing-and-repeatability). |
| Find a shader case or carry a fix forward | [Select a case](../unity-effects-skill/references/effect-cases.md#select-a-case-for-each-job) and [record a tested technique](../unity-effects-skill/references/effect-cases.md#extend-the-right-casebook). |
| Create a 2D game or change a world sprite or tile | [Install and bind the game’s Common Shader](references/common-shader-2d.md#set-up-a-2d-game). Start with Base Map only. For each of Normal, Mask and HDR, Off suppresses the effect. On uses a supplied texture or computes the missing input. [Generate editable maps and wire player controls](references/common-shader-2d.md#generate-and-replace-maps). |
| Generate 2D Normal Maps or Mask Maps, add or optimize game lighting | [Inspect the playable scene](references/common-shader-2d.md#add-2d-lighting). Locate Point Lights, cover every lit layer with normals, mask independent objects and test proximity and lightning in Unity. |
| Show the Common 2D Shader, adjust the fox lighting, explain sprite maps or record a moving Point Light 2D | [Open the local 2D Lighting Lab](references/lighting-lab.md#2d-lighting-lab) using [the installed Skill](references/lighting-lab.md#use-the-skill-in-codex). Start in manual mode. Preserve each adjustment through Global Light, Point Light, Normal Map, Mask Map, Emission and Final. Use `--case point` for the lamp. Drag across the scene to compare and vertically to adjust. Show only the gallery return, six equal bilingual steps, scene and divider. Loop only the full Unity shot in Final. A drag restores manual adjustment. Never auto-advance or publish the case. |
| Author a custom Sprite Lit graph within the Common Shader contract | [Use the receiving Sprite Lit target](../unity-effects-skill/references/sprite-lit-graphs.md#start-with-the-renderer), [wire the editable tint](../unity-effects-skill/references/sprite-lit-graphs.md#wire-a-minimal-lit-tint) and [test Light 2D response](../unity-effects-skill/references/sprite-lit-graphs.md#verify-the-rendered-shader). |
| Separate sprite, mesh and UI coverage, including visibility behind a surface | [Choose the effect space](../unity-effects-skill/references/effect-space.md#choose-the-effect-space) and [verify the mesh pass](references/materials.md#author-a-3d-mesh-material). |
| Shade a fire, frost, lightning, gleam, countdown or warning frame | [Shade a UI frame](references/materials.md#shade-a-ui-frame) and [bind to the control](../unity-ui-skill/references/frame-effects.md#attach-a-frame-to-a-control). |
| Shade a mesh, particle output or fullscreen pass | [Select the executing pass](references/materials.md#build-from-the-renderer) and check the [VFX output binding](../unity-effects-skill/references/graph-and-shader.md#author-the-live-graphs) when applicable. |
| Reveal a ring, propagate a hit or dissolve a surface | [Drive coverage and transport separately](references/materials.md#reveal-a-surface-from-a-contact). |
| Keep an emissive outline on a fading body | [Separate line coverage from opacity](references/materials.md#fade-the-body-and-keep-the-line). |
| Share HLSL with Shader Graph or compare a migration | [Bind the same calculation to both callers](references/materials.md#share-a-calculation-across-passes). |
| Check a lit surface in an existing scene | [Follow the actual draw](../unity-effects-skill/references/lighting-acceptance.md#follow-the-draw-before-changing-it) and prove local response in the full Player. |
| Debug missing, pink or misplaced pixels, lighting or overdraw | [Verify the active draw](references/materials.md#verify-the-active-draw) and [trace unintended cuts](../unity-effects-skill/references/rendering-and-verification.md#trace-an-unexplained-straight-edge). |
| Recreate an editable graph from declared inputs | [Generate and compare Sprite Lit Tint three times](../unity-effects-skill/references/sprite-lit-graphs.md#generate-the-same-shader-three-times). |
