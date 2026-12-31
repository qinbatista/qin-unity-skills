---
name: unity-lighting-skill
description: Use automatically when creating a Unity 3D scene, level or game, or optimizing an existing 3D scene, even when lighting is implicit. Match new scenes, 3D lighting optimization, baking, GI, light probes, shadows and cubemaps. Inspect motion first. Also use for URP migration, SSR, Volumes, rendering paths, UnityCar recordings and FPS or GPU comparisons.
---

# Unity 3D Lighting

**Project rules come first.** Follow the game's lighting workflow and supported targets. Use the [standalone CLI gate](../unity-code-skill/references/unity-cli.md#standalone-cli) when permitted and no project or registered shared owner governs Unity CLI.

Codex, Claude Code and Gemini follow this same text. Where it names something a host provides, such as how to call a Skill, the rules file or the task ID, use [your host's column](../unity-code-skill/references/ai-hosts.md#find-your-host).

For a grouped or native plugin install, first run `python3 -IB "../unity-code-skill/scripts/skill_pack_update.py" use` from this Skill folder unless offline, read-only or updates are disabled. On `updated`, reopen this file. Continue locally on failure. Set `QIN_SKILLS_OFFLINE=1` for local-only companion commands.

Before running tools, [check the runtime and dependencies](../unity-code-skill/references/unity-cli.md#check-tools-and-dependencies). Use the newest compatible stable release for required installations and verify the operation after repair.

Automatically [inspect the actual scene first](references/scene-optimization.md#inspect-the-scene-before-changing-lighting) for new 3D levels, 3D scene performance work and changes to lighting, shadows, GI or reflections. Apply this even without a named Skill or an explicit lighting request. Revisit an empty scene when representative content arrives. Respect read-only work and exclusions. Open the car lesson only for a teaching or example request.

For a [corridor review](../unity-code-skill/references/global-skill-routing.md#scope-and-review-a-change), move a character through a doorway and turn the reflected lamp out of view. Check the character's diffuse light, the static wall's shadow, the floor's off-screen fallback and the camera's blended overrides separately. A brighter floor alone cannot verify any of the other three.

## Choose an operation

Inspect [native light, probe and Volume settings](../unity-code-skill/references/unity-game-code-structure-design.md#use-unity-settings-first) before scripting a lighting change.

| Question | Procedure |
| --- | --- |
| How do I light a new 3D scene or optimize an existing one as far as possible? | [Inventory the scene](references/scene-optimization.md#inspect-the-scene-before-changing-lighting), then [choose the cheapest acceptable combination](references/scene-optimization.md#choose-the-cheapest-acceptable-combination) and [verify the choice](references/scene-optimization.md#verify-the-choice). Apply Direct Light, Indirect Light and Cubemap in order. |
| How do direct light, indirect light, a cubemap bake and a lightmap bake differ? | Run `python -B "<pack>/unity-code-skill/scripts/optimization_link.py" site car`. Follow the [lighting comparisons and final shot](references/illumination.md#compare-lighting-and-play-the-final-shot). Isolate [light modes](references/illumination.md#choose-light-modes), then diffuse GI, then [reflection capture](references/reflections.md#choose-a-reflection-source). Open Final for the full optimized replay. |
| How do I record the car or compare lighting in a changing game? | [Record a lighting comparison](references/recording.md#record-a-lighting-comparison), [choose controlled pairs](references/recording.md#choose-controlled-pairs) and [check the current inputs](references/recording.md#check-the-current-inputs). |
| Which settings actually drive this frame, including an older project? | [Trace the camera and frame](references/rendering.md#trace-the-camera-and-frame). For URP 17.7 use the [Editor audit](references/rendering.md#read-a-scene-in-unity) and [portable source](assets/Editor/QinLightingAudit.cs). |
| Should this camera use Forward, Forward+, Deferred or Deferred+? | [Choose a rendering path](references/rendering.md#choose-a-rendering-path) using the lit receivers and target hardware. |
| Which lights, shadows and bounces must change? | [Choose light modes](references/illumination.md#choose-light-modes) and [budget shadows](references/illumination.md#budget-shadows). |
| What needs a bake, Light Probes, APV or real-time GI? | [Bake and check receivers](references/illumination.md#bake-and-check-receivers) or [evaluate dynamic bounce](references/illumination.md#evaluate-dynamic-bounce). |
| Which reflections need to update? | [Choose a reflection source](references/reflections.md#choose-a-reflection-source) and [set up URP screen space reflections](references/reflections.md#set-up-urp-screen-space-reflections). |
| Where do I set Global Volume, exposure, ambient occlusion or reflection range? | [Find the control](references/reflections.md#find-the-control), then [configure the camera volumes](references/reflections.md#configure-the-camera-volumes). |
| What is obsolete, or which configuration wins? | [Audit a migration](references/rendering.md#audit-a-migration) and [verify a candidate](references/rendering.md#verify-a-candidate). |

Use [Unity Tech Explain](../unity-tech-explain-skill/SKILL.md) to trace one control to its result. Keep 2D lights and shader implementation with Unity Shader and gameplay cues with Unity Effects. Finish changes with the [runtime cost review](../unity-performance-skill/SKILL.md#review-every-unity-task). [Share a verified correction](../unity-code-skill/references/contributing.md#submit-a-skill-change).
