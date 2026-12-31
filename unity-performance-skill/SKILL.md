---
name: unity-performance-skill
description: Measure and reduce Unity CPU, GC, memory, physics and rendering costs. Include lighting automatically for 3D scene optimization. Automatically optimize atlases for 2D/UI image edits and builds. Compare Draw Call, DrawCall, SetPass and 合批 with matched views. Use fps reduce for dropped frames, GC pauses, leaks, 掉帧, 越玩越卡, 内存泄漏 and GC 卡顿. Tune mobile frame pacing and compare WebGL downloads or CI artifacts. Select platform packaging and tests for 包体, 弱网, 强网, 弱CPU and 强CPU. Use for WebGL 极限压缩 and 无损瘦身 with game content preserved. Package game artwork with Data Saver by default. Open offline cases by module name. Use the bundled gallery for starred modules, deployment lessons, 优化网站, 看优化案例 or 优化前后对比.
---

# Unity Performance

**Project rules come first.** Follow the project's rules and registered workflows. Use the [standalone CLI gate](../unity-code-skill/references/unity-cli.md#standalone-cli) when permitted and no project or registered shared owner governs Unity CLI.

Codex, Claude Code and Gemini follow this same text. Where it names something a host provides, such as how to call a Skill, the rules file or the task ID, use [your host's column](../unity-code-skill/references/ai-hosts.md#find-your-host).

For a grouped or native plugin install, first run `python3 -IB "../unity-code-skill/scripts/skill_pack_update.py" use` from this Skill folder unless offline, read-only or updates are disabled. On `updated`, reopen this file. Continue locally on failure. Set `QIN_SKILLS_OFFLINE=1` for local-only companion commands.

Before running tools, [check the runtime and dependencies](../unity-code-skill/references/unity-cli.md#check-tools-and-dependencies). Use the newest compatible stable release for required installations and verify the operation after repair.

For a [performance claim](../unity-code-skill/references/global-skill-routing.md#scope-and-review-a-change), match the target, workload, warm-up and frame limits. Report both measurements and any missed budget. If asked only whether existing evidence supports a gain, identify any mismatch and stop at that assessment.

## Select a platform

Choose the [platform procedure](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-performance-skill/references/platform-delivery.md) before configuring a package. Follow the matching build and [Unity Testing](../unity-testing-skill/SKILL.md#test-packaging) path. Keep unrelated targets untouched.

For a quick size answer, or before adding a package, [look up the measured sizes](../unity-code-skill/references/package-size.md#look-up-a-package-size) of an empty player and of 41 packages on iOS, Android and WebGL.

For WebGL read [release and network checks](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-performance-skill/references/webgl-validation.md). Use one verified ZIP for strong and weak links crossed with host and throttled CPU. Record first visible draw, action, frame intervals, return visit, optional requests and fallback. Report separate totals for the archive, compressed runtime, initial page and first use. Keep simulated slowdown separate from physical hardware results.

~~~sh
python3 -B "<pack>/unity-code-skill/scripts/read_topic.py" performance "references/platform-delivery.md#choose-the-platform-before-packaging"
python3 -B "<pack>/unity-code-skill/scripts/read_topic.py" performance "references/webgl-validation.md#match-network-and-cpu-independently"
python3 -B "<pack>/unity-performance-skill/scripts/webgl_checks.py" --suite full
python3 -B "<pack>/unity-performance-skill/scripts/webgl_checks.py" "$ZIP" --sha256 "$EXPECTED" --suite full --stress "$EVIDENCE/stress"
~~~

The first launcher command lists the plan. Run the project's registered browser adapter before reconciling stress receipts with the last command. Verify each fault group and the actual game result separately. Keep shared profiles and probes in Qin Optimization. If the checkout predates these entries, update the clean companion through `optimization_link.py update`.

## WebGL release and verification

Use the [Qin Optimization player adapter](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-performance-skill/references/web-player.md) for build copies, compression, stripping, startup recovery, payload inspection and matched visual comparisons. Keep game events, labels and ledger assertions with the receiver.

For WebGL size work, follow [Preserve game content](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-performance-skill/references/webgl-size.md#preserve-game-content) before changing anything. Hold the same quality, art, animation, lighting, audio, languages and features. Trace actual use before trimming a shader or library. Compare lossless encodings per file on the target host.

~~~sh
python3 -B "<pack>/unity-performance-skill/scripts/web_content.py" "$candidate" --before "$current"
~~~

Use matching Unity 6 build directories or ZIPs. If an older companion lacks this entry, use `optimization_link.py update` on its clean main branch. Without a baseline, omit `--before` and report an inventory only. Investigate changed content and repeat matched visual, interaction, cold network and first-use checks including external assets before accepting savings.

For recorded 3D lighting, [select the controlled pairs](../unity-lighting-skill/references/recording.md#choose-controlled-pairs) and [check the live inputs](../unity-lighting-skill/references/recording.md#check-the-current-inputs). The [lighting results launcher](scripts/lighting_results.py) dispatches to the Qin Optimization verifier.

## Compare draw calls

For an obstacle outside the screen, behind a wall or still visible at the edge, [check camera visibility](references/local-cases.md#reduce-draw-calls) before batching. Match the renderer to 2D, 3D or UI and compare live pixels and collision at the same viewpoints. The standalone course also checks LOD, layers, instancing, mesh section boundaries, sprite order, Tilemap textures, uGUI clipping, shadow casting and idle full-screen copies. Test both a quiet view and an interaction that requires the effect.

Audit the whole frame for every request. Trace models, materials, textures, sprites, uGUI, UI Toolkit, fonts, VFX, cameras, lights, features and generated draws. Separate file references, active objects, submitted passes and reversible trials. Compare both UI orientations and preserve interactions. Keep isolated prefabs separate from game totals.

For 2D/UI image changes or packages, use [the automatic atlas procedure](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-performance-skill/references/draw-calls.md#optimize-sprite-atlases) and its WebGL replay. Run [the comparison checker](scripts/atlas_check.py) on the matching sample folders.

Read the [Draw Call procedure](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-performance-skill/references/draw-calls.md#compare-draw-calls). Follow the [native URP example](https://github.com/qinbatista/qin-optimization-skill/tree/main/examples/draw-calls) for a controlled comparison in a disposable tagged receiver. Use the same original and turned views. Report any missing baseline, changed pixels, additional mesh memory and remaining device checks.

~~~sh
python3 -B "<pack>/unity-code-skill/scripts/read_topic.py" performance "references/draw-calls.md#compare-draw-calls"
python3 -B "<pack>/unity-code-skill/scripts/read_topic.py" performance "references/draw-calls.md#audit-the-whole-frame"
python3 -B "<pack>/unity-code-skill/scripts/read_topic.py" performance "references/draw-calls.md#compare-a-canvas"
python3 -B "<pack>/unity-code-skill/scripts/read_topic.py" performance "references/draw-calls.md#run-the-urp-replay"
python3 -B "<pack>/unity-performance-skill/scripts/draw_calls.py" "<run>/review/<id>" --assets "Game=<project>/Assets"
~~~

## Choose an operation

Check whether [saved component settings](../unity-code-skill/references/unity-game-code-structure-design.md#use-unity-settings-first) already cover a scripted update. Compare the same workload before removing a writer.

For UI, artwork and effects, [require one source for color variants](../unity-assets-skill/references/texture-intake.md#reuse-art-for-color-variants). Confirm zero color-only copies, independent tints and measured draw and memory costs.

For performance work, automatically [route the brief and observed costs](../unity-code-skill/references/global-skill-routing.md#optimize-by-cost) with `python3 -B "<pack>/unity-code-skill/scripts/read_topic.py" --task "<brief and signals>"`. Follow the matched guide, test one change and compare the same game path on the target. Keep a measured gain only when behavior and budgets hold. Revert regressions. Report missing evidence and link the closest local case with `optimization_link.py site <id> --no-open`. Keep demo calculations, behavioral assertions and game measurements separate.

For **fps reduce**, [device heat and rate ownership](references/local-cases.md#diagnose-frame-loss), suspected memory leaks or GC hitches, [diagnose frame drops](../unity-testing-skill/references/fps-reduce.md#diagnose-frame-drops) first. Match slow frame IDs to allocation stacks, collection pauses and memory after repeated cleanup. Keep limits fixed and verify the cause on the same workload.

For 2D lighting, [inspect the gameplay camera and Point Lights](../unity-shader-skill/references/common-shader-2d.md#add-2d-lighting). Verify normals across lit layers, test masks on independent receivers and measure idle and event frames separately.

For 3D lighting optimization in a new or existing scene, [inventory the scene first](../unity-lighting-skill/references/scene-optimization.md#inspect-the-scene-before-changing-lighting). Compare the [lowest-cost candidates](../unity-lighting-skill/references/scene-optimization.md#choose-the-cheapest-acceptable-combination) on the actual camera and device. Reject missing moving shadows, stale reflections and unlit receivers before ranking frame times.

Trace every draw request through [assets, meshes, UI, particles and passes](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-performance-skill/references/draw-calls.md#audit-the-whole-frame). [Compare a Canvas](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-performance-skill/references/draw-calls.md#compare-a-canvas) separately if it was absent from the captured view.

| Simulation | Start here |
| --- | --- |
| Game Physics, Static, Dynamic, Kinematic or a settled drop | [Check motion and contacts](../unity-code-skill/references/many-object-physics.md#game-physics) before changing body types, disabling simulation or comparing solvers. |
| Many similar objects or 3D and 2D physics | [Choose the object model](../unity-code-skill/references/many-object-physics.md#choose-the-object-model) before comparing costs. Match the count, solver, drawing and target. |

For Draw Call, DrawCall, SetPass, static batching, 合批 and shadow costs, [compare draw calls](#compare-draw-calls).

For game startup on any platform, [plan entry, content delivery and scene preloading](references/local-cases.md#plan-game-startup). Use [Gold Panner](references/case-evidence.md#game-startup) to separate local readiness, authentication, background restore and the first accepted action.

For platform packaging, WebGL network or CPU classes, [select a platform](#select-a-platform) first.

For sheets, [audit unused transparent margins](../unity-game-assets-list-skill/SKILL.md#inspect-transparent-atlas-margins) separately from Max Size. Default to full review for artwork optimization and follow-ups. Run `python -B "<pack>/unity-code-skill/scripts/read_topic.py" procedural-art "references/image-review.md#work-through-the-whole-game"`. Open all sheets before individual trials. On any image or importer addition or edit, automatically compare against the full library and recheck that asset and its consumers with `--asset` or `--changed`. Verify all eight methods and finish with `--check`. Respect explicit scope and preserve the code framework.

For case browsing, open the [offline case library](assets/CaseLibrary/index.html). For the optimization site, 优化网站, 看优化案例 or 优化前后对比, use this entry even on a fresh installation. Follow the [gallery layout](references/local-cases.md#gallery-layout). Show equal covers with starred modules first. Reserve the top-right star for modules Qin personally approved. Start each detail with a concrete scene and one action. Show the paired result, a check and only the controls that change the comparison. Compare like workloads before claiming savings. Separate counters, behavior checks and projected inputs as the selection changes. [Illustrate each case](references/local-cases.md#illustrate-each-case) with a comparison, recording or diagram that explains the selected operation. To open a named module, pass the cover title to the [offline launcher](references/local-cases.md#offline-case-library) after `site`. For approved modules, read `ownerApproved` from the bundled [module registry](assets/CaseLibrary/modules.js). Preserve direct case links and resume. Keep private asset reviews separate.

For a per-case audit, open the [offline review list](assets/CaseLibrary/review.html) from the gallery directory. Keep the gallery at the module level. Give each optimization method one tab. Stack examples under the method. Show the inventory and health bars in separate Sliced panels, each with its game preview and result together. Give straight Repeat and [Sprite Shape terrain](assets/CaseLibrary/index.html#case=62) separate tabs. Align the back arrow, platform picker and content with the shared page margins. Preserve individual case links and reviews. Omit duplicate navigation and counts. [Name methods by their action](references/local-cases.md#name-methods-by-their-action) after checking the implementation. Use [case evidence](references/case-evidence.md) for detailed results, limitations and platform comparisons. Start with the requested module or assets. Report what changes and the supporting evidence for each case. Separate independent Unity projects, recorded tests, WebGL captures and simulations. Leave decisions to the reviewer. Show every module on the home screen with one equal cover. Keep the individual methods and audit details inside their respective views.

Run `python -B "<pack>/unity-code-skill/scripts/optimization_link.py" site` to open the library. Add a number or ID, such as `site 12` or `site cache`. Use `site --list` to look up a case. For a local website or the in-app browser, use `site --serve` and open the printed loopback URL. This includes the 2D lighting cover and demo. The local site command needs no game, network, Git or companion checkout. Use the [local guide](references/local-cases.md) to inspect records or add a case.

For an [interactive comparison](references/local-cases.md#illustrate-each-case), change one condition and check both readings. Use the divider for Unity captures. Treat illustrated playback as a model even when its counters come from a recording. Reset before repeating the opening comparison.

For an explicit 3D lighting lesson or demo, open [case 01](assets/CaseLibrary/projects/car/index.html) with **site car**. [Open Direct Light, Indirect Light, Cubemap and Final](references/local-cases.md#compare-lighting-in-case-01) in order. Give Final a separate tab with uninterrupted playback of the optimized shot. Show Chinese above English in the tabs. Teach cost through settings and verified work avoided. Keep archived timings separate from new footage.

Choose a comparable workload for CPU, GC, pooling, rendering, physics, memory, mobile pacing, Data Saver or WebGL delivery.

Run `python -B "<pack>/unity-code-skill/scripts/read_topic.py" performance` before selecting a procedure. Here `<pack>` is the directory containing this Skill folder. The [topic reader](../unity-code-skill/scripts/read_topic.py) and existing script names automatically clone [Qin Optimization](https://github.com/qinbatista/qin-optimization-skill) on first use and reuse its Git checkout at `~/.agents/skills/qin-unity-skills/Cache/remote-qin-optimization-skill/` on every platform. Use `~/.agents/skills/qin-unity-skills/Cache/remote-qin-optimization-skill/unity-performance-skill/` as `<skill>` for its live instructions, scripts, templates and evidence. Maintain the optimization there. Keep using installed Qin Unity for shared Unity guides and the receiving project’s workflow for builds and tests.

Read [the complete operation menu](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-performance-skill/GUIDE.md#choose-an-operation) or pass its selected link as the next reader argument. Finish with the [runtime cost review](#review-every-unity-task).

[Open performance cases](references/performance-cases.md).

[Open mobile content review](references/mobile-content-review.md).

## Integrate mobile frame pacing

Check the project for an existing frame policy before installing or tuning one. Read the current procedure with `python -B "<pack>/unity-code-skill/scripts/read_topic.py" performance "#integrate-mobile-frame-pacing"`.

## Default game delivery

Explain the default Data Saver policy and expected detail tradeoff before building. Honor the requested quality. Read the current procedure with `python -B "<pack>/unity-code-skill/scripts/read_topic.py" performance "#default-game-delivery"`.

## Review every Unity task

Reject new color-only assets. Verify the [shared source and per-instance color](#choose-an-operation) on the actual draw, including partial recolors.

For Addressables, [compare local and remote loads](references/local-cases.md#check-addressables-in-a-player) with the same content. Measure download bytes, disk reuse, live texture memory and process footprint separately. Check same-key reuse, instance release, stale callbacks and optional bundle residency in the target Player. Use the [case records](references/case-evidence.md#resource-loading) as a reference.

On new 3D levels, whole-scene optimization and lighting changes, [verify the lighting choice](../unity-lighting-skill/references/scene-optimization.md#verify-the-choice) against static, moving and unresolved objects. Select by measured cost and required visible effects. For an empty scene defer the bake and check again when representative content arrives.

Automatically [check sprite atlases and draw calls](../unity-assets-skill/references/texture-intake.md#pack-sprites-that-load-together) when adding, editing or packaging 2D or UI images. Inspect package inputs even for a plain build request. Skip code-only work.

For oversized or blurry assets, [try Sprite Shape and straight repeats](../unity-assets-skill/references/texture-intake.md#fit-a-repeat-to-a-path) on long world art first. Then [check every scene and both sizing directions](../unity-game-assets-list-skill/SKILL.md#check-sprite-size-in-every-scene) under the same import-size method. Verify the closest draw before trading detail for memory.

If this work adds or changes textures or importers, automatically [review the changed art](../unity-procedural-art-skill/SKILL.md#choose-an-operation) with `--asset` or `--changed` and verify the final consumers before handoff.

Trace the changed path through its callers, resource lifetime and teardown. Review applicable frame work, allocations, rendering, physics, peak memory and delivery. Give each relevant cost a reproducible workload, baseline, alternative and failure case. Fix evidenced waste while preserving behavior. Verify with matched inputs and report what was measured. For an optimization, use the full domain review and publish reproducible evidence. Read the current procedure with `python -B "<pack>/unity-code-skill/scripts/read_topic.py" performance "#review-every-unity-task"`.
