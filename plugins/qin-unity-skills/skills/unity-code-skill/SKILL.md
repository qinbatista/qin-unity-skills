---
name: unity-code-skill
description: Choose Unity component settings before custom scripts. Write and review C# or implement Unity gameplay, Jobs, ECS, mass spawning (大量生成), many objects (大量物体), 3D physics (3D物理, 石头弹开) and 2D physics (2D物理, PhysicsCore2D), ScriptableObject saves and SDK integrations. Trace incorrect state to its writer and route mixed Unity tasks or Skill pack changes.
---

# Unity Code

**Project rules come first.** Follow the project's rules and registered workflows. Use the [standalone CLI gate](references/unity-cli.md#standalone-cli) for Unity work when permitted and no project or registered shared owner governs Unity CLI.

Codex, Claude Code and Gemini follow this same text. Where it names something a host provides, such as how to call a Skill, the rules file or the task ID, use [your host's column](references/ai-hosts.md#find-your-host).

For a grouped or native plugin install, first run `python3 -IB "scripts/skill_pack_update.py" use` from this Skill folder unless offline, read-only or updates are disabled. On `updated`, reopen this file. Continue locally on failure. Set `QIN_SKILLS_OFFLINE=1` for local-only companion commands.

Before running tools, [check the runtime and dependencies](references/unity-cli.md#check-tools-and-dependencies). Use the newest compatible stable release for required installations and verify the operation after repair.

Use [Unity Tech Explain](../unity-tech-explain-skill/SKILL.md) for explanations. Adapt the method to the project and [share reusable improvements](references/contributing.md#submit-a-skill-change). [Review runtime costs](../unity-performance-skill/SKILL.md#review-every-unity-task) before delivery.

For a mixed or unfamiliar Unity task open the [pack task menu](references/global-skill-routing.md#choose-by-task) first. For C# read the selected headings by link or [section reader](scripts/read_topic.py). Audit any Unity image touched via [Assets](../unity-assets-skill/SKILL.md#admit-artwork-and-textures).

For a performance request or a cost found in code, [match the operation to a measured trial](references/global-skill-routing.md#optimize-by-cost). Run `python3 -B scripts/read_topic.py --task "<brief and observed signals>"` from this Skill even when no Skill is named. Preserve the feature's own tests.

Before packaging any player, [announce Data Saver and measure the smallest compatible package](../unity-performance-skill/SKILL.md#review-every-unity-task). Apply this to all targets, game assets, content bundles and release jobs.

When creating a 3D game or level, optimizing a 3D scene or changing lights, automatically follow the [Unity 3D Lighting route](references/global-skill-routing.md#choose-by-task). Inspect the actual content before choosing a bake. Recheck when representative objects and motion first exist.

For every new 2D game and any 2D lighting integration, follow the [Common Shader route](references/global-skill-routing.md#choose-by-task) from the first scene through runtime spawns.

Use the [mobile game setup](references/global-skill-routing.md#choose-by-task) to create a new iOS or Android game with frame pacing enabled, or to check and install it during existing mobile game runtime work.

For linked gameplay use `explain game-code-logic`, or `explain yofa-plugin` for the provider integration. Bind the owning type, callers and supported C# version. For ordinary C# outside Unity use the style and checker with the project's own runtime.

For a [mixed defect or review](references/global-skill-routing.md#scope-and-review-a-change), start at the first incorrect value a caller sees. Trace its writer and the next lifecycle transition. For example, compare the wallet after pickup, after the save receipt and after reload before changing the HUD.

## Choose an operation

For every component change, [use Unity settings first](references/unity-game-code-structure-design.md#use-unity-settings-first). Configure existing components, including project scripts, through their fields, references and events. Write only the missing behavior in the receiving game's structure.

For a color change, [reuse the same art](../unity-assets-skill/references/texture-intake.md#reuse-art-for-color-variants). Set the receiver's color when state changes and keep simultaneous instances independent.

Automatically [check sprite atlases and draw calls](../unity-assets-skill/references/texture-intake.md#pack-sprites-that-load-together) when adding, editing or packaging 2D or UI images. Inspect package inputs even for a plain build request. Skip code-only work.

| Operation | Read for this task |
| --- | --- |
| Choose component settings or a script | [Check defaults, Inspector settings and event bindings](references/unity-game-code-structure-design.md#use-unity-settings-first). For a button, find the mounted UI and reuse its existing action. Verify the saved object after initialization and reuse. |
| Change background, focus, resume or quit behavior for saved data | [Per-domain SO events](references/so-data-controller.md#configure-application-events). Check the bound player before a delayed refresh. |
| Plan daily rewards, offline income, promotions, ad timing or subscription benefits | [Game publishing strategy](references/game-publishing-strategy.md#choose-the-owner). Keep one decision per class and place fulfillment with the game's data owner. |
| Fix or extend this Skill pack, including findings from a local test | [Submit a Skill change](references/contributing.md#submit-a-skill-change). |
| Check first-use updates or remove a legacy session hook | [Automatic updates in Codex](references/skill-pack-updates.md#automatic-updates-in-codex). The same check serves Claude Code and Gemini. |
| Set up every AI host on this computer at once, compare the three AI hosts or write Skill text that works in each | [Codex, Claude Code and Gemini](references/ai-hosts.md#find-your-host), then [install for each host](references/ai-hosts.md#install-for-each-host). |
| Open a Skill, write debug code or run a real test the way your AI host allows | [Work, debug and test in your host](references/ai-hosts.md#work-debug-and-test-in-your-host). |
| Take a screenshot or video, or drive Play Mode, without opening a window | [Work without opening a window](references/background-only.md#choose-the-command). |
| Control a running Editor through MCP, or use Unity's official Skill beside this pack | [Unity MCP and the Editor channel](references/unity-mcp.md#choose-the-channel) and [Unity's official Skill](references/official-unity-skill.md#open-an-official-guide). |
| Look up the size of an empty player or how much a Unity package adds | [Look up a package size](references/package-size.md#look-up-a-package-size), then [each package](references/package-size.md#size-added-by-each-package) on iOS, Android and WebGL. |
| Install Unity or add Build Support for a platform | [Install only required Unity packages](references/unity-cli.md#install-only-required-unity-packages). |
| Plan folders for a new or existing game | [Choose project folders](../unity-assets-skill/references/project-folders.md#choose-project-folders) within the game's rules and shared engine boundaries. |
| Write a whole game, a minigame or a new gameplay system | [Name every owner first](references/unity-game-code-structure-design.md#a-complete-small-game): enums, value records, the three ScriptableObjects, the Managers, the Job and the Controllers. Then write it to the [runtime cost rules](references/unity-csharp-rules.md#runtime-cost-rules) and verify it in Play Mode. |
| Design a feature in an existing game | [Existing-game architecture](references/unity-cli.md#existing-game-architecture), then [Controller, Manager and data ownership](references/unity-game-code-structure-design.md#ownership) for a code design. |
| Run Unity CLI, stage test-only assets, or capture a replay | [Launch from a tagged project Cache workspace](references/unity-cli.md#unity-cli-and-recording-output-locations). [Verify cleanup and review interrupted runs](references/unity-cli.md#close-a-unity-task-and-recover-interrupted-runs). |
| Design or audit ScriptableObject fields, shared state, keyed records or local and online schema changes | Follow the [ten data ownership and compatibility checks](references/scriptableobject-data-contracts.md#design-and-review-a-data-owner) and the [spell and wallet examples](references/scriptableobject-data-contracts.md#spell-catalog-and-player-wallet). For production asset registries, use the [enum-keyed Addressables format](references/scriptableobject-data-contracts.md#enum-keyed-addressables-catalogs). |
| Connect or replace a server, change an endpoint, or handle a server data update | [Find the owner of the value](references/so-data-controller.md#choose-the-owner-for-server-data). Extend the game's existing owner, or use SODataController when the data has no owner. |
| Route an SO property to storage, audit startup or per-view sync, or implement optimistic transactions | [Restore server-backed SOs once per binding](references/so-data-controller.md#restore-server-backed-sos-once-per-binding) and [reconcile writes by outcome](references/so-data-controller.md#reconcile-writes-by-their-outcome). See [Gold Panner](references/so-gold-panner-case.md), [storage modes](references/so-data-controller.md#choose-one-mode-per-domain), [mode costs](references/so-data-controller.md#audit-storage-cost-by-mode), [whole-file checkpoints](references/so-data-controller.md#batch-whole-file-saves) and the [pickup walkthrough](references/so-data-controller.md#run-the-pickup-walkthrough). |
| Define a scene Singleton or maintain a legacy ScriptableObject save | Use the [Singleton definition and Manager example](references/unity-game-code-structure-design.md#singleton-managers) and the [local save base and data example](references/unity-lifecycle-and-serialization.md#scriptableobject-local-files). Both include portable C# source. |
| Save ScriptableObject data for an offline-capable game with optional cloud sync | [Local-first ScriptableObject cloud saves](references/local-first-cloud-saves.md#implement-a-local-first-save) pairs the local JSON with a replaceable cloud adapter. |
| Write or review C# | [Runtime cost rules](references/unity-csharp-rules.md#runtime-cost-rules), [logs and exceptions](references/unity-csharp-rules.md#logs-and-exceptions), [style and method boundaries](references/unity-csharp-rules.md#c-style) and the [source check](#c-source-checks). Call the real owner directly. |
| Choose a callback, handle reentry or edit serialized state | [Frame cadence](references/unity-lifecycle-and-serialization.md#frame-callbacks), [async ownership](references/unity-lifecycle-and-serialization.md#async-and-main-thread-safety) or [serialization](references/unity-lifecycle-and-serialization.md#serialization-and-authored-data), according to the change. |
| Game Physics, Static, Dynamic, Kinematic or a settled drop | [Check motion and contacts](references/many-object-physics.md#game-physics) before changing body types, disabling simulation or comparing solvers. |
| Many objects, a crowd or swarm, 3D physics, 2D physics, 大量物体, 3D物理, 2D物理 or 石头弹开 | [Choose the object model](references/many-object-physics.md#choose-the-object-model) before coding. Check that a thrown rock moves its neighbor and leaves distant rocks still. |
| Spawn many bullets, enemies or units, use ECS or Entities, or decide on baking | [Choose how to create objects](references/entity-creation.md#choose-how-to-create-objects) after the ownership decision, then [create a batch in code](references/entity-creation.md#create-a-batch-in-code). Creating entities one component at a time was nine times slower. |
| Schedule Jobs or move Controllers in batches | [Jobs and Burst](references/many-object-physics.md#jobs-and-burst) and [scheduling and reuse](references/runtime-resources-and-gc.md#schedule-data-and-bound-reuse). For centralized movement the Job writes root positions and the Manager publishes one read-only batch after completion when Controllers consume it. [Completed Job batches](references/unity-game-code-structure-design.md#completed-job-batches) |
| Reduce hot-path allocations or retire assets and pools | For GC use [recurring operations](references/allocation-and-ownership-patterns.md#recurring-managed-work) and [calibrated measurement](references/runtime-resources-and-gc.md#measure-a-recurring-path). For leaks use [acquisition and release](references/runtime-resources-and-gc.md#own-acquisition-and-release). |
| Integrate an SDK or handle a purchase | For login stalls, unavailable products or changing prices, use [first frame and shop recovery](references/unity-service-integration.md#first-frame-and-shop-recovery). Keep the [Provider boundary](references/unity-service-integration.md#stable-boundary), then [dependencies](references/unity-service-integration.md#transfer-into-a-receiving-game) for a transfer or [durable side effects](references/unity-service-integration.md#purchase-and-durable-side-effects) for transactions. |

Preserve serialized fields, public contracts and execution order. Verify the actual entry and affected failure, teardown or ordering case.

## C# source checks

Follow the [runtime cost rules](references/unity-csharp-rules.md#runtime-cost-rules) in every Unity C# file, even when the request does not mention performance. In per-frame code write no loop, text building, routine log, `try`/`catch`, component lookup or allocation.

After writing or changing any `.cs` file, always run the [packaged C# checker](references/unity-csharp-rules.md#run-the-source-checker) on it. Fix the findings in the added lines and rerun until they are gone. Review the rest against compiler and runtime behavior.
