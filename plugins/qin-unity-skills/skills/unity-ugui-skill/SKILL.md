---
name: unity-ugui-skill
description: Configure Button.onClick and other persistent events, test, fix or lightly optimize existing Unity uGUI Canvas screens and Prefabs in place, including RectTransform, CanvasScaler, UnityEngine.UI, TextMeshProUGUI, GraphicRaycaster and EventSystem. Prepare measured Canvas layout guides for UI image generation. Keep Canvas controls with uGUI in mixed scenes.
---

# Unity uGUI

**Project rules come first.** Follow the project's rules and registered workflows. Use the [standalone CLI gate](../unity-code-skill/references/unity-cli.md#standalone-cli) when permitted and no project or registered shared owner governs Unity CLI.

Codex, Claude Code and Gemini follow this same text. Where it names something a host provides, such as how to call a Skill, the rules file or the task ID, use [your host's column](../unity-code-skill/references/ai-hosts.md#find-your-host).

For a grouped or native plugin install, first run `python3 -IB "../unity-code-skill/scripts/skill_pack_update.py" use` from this Skill folder unless offline, read-only or updates are disabled. On `updated`, reopen this file. Continue locally on failure. Set `QIN_SKILLS_OFFLINE=1` for local-only companion commands.

Before running tools, [check the runtime and dependencies](../unity-code-skill/references/unity-cli.md#check-tools-and-dependencies). Use the newest compatible stable release for required installations and verify the operation after repair.

Keep uGUI in place. Do not convert it to UI Toolkit or change the user's hierarchy, Prefab structure or unrelated bindings. Testing and review are read-only. Limit requested changes to the existing owner.

Use [Unity Tech Explain](../unity-tech-explain-skill/SKILL.md) for explanations. [Review runtime costs](../unity-performance-skill/SKILL.md#review-every-unity-task) before finishing and [share reusable improvements](../unity-code-skill/references/contributing.md#submit-a-skill-change).

For a [missed or duplicate tap](../unity-code-skill/references/global-skill-routing.md#scope-and-review-a-change), record the first raycast hit and callback count at the same point with the modal open, closed and reopened. A decorative child can be the first hit while the correct parent still handles the event.

## Choose an operation

Check [native component settings](../unity-code-skill/references/unity-game-code-structure-design.md#use-unity-settings-first) on the existing Canvas first, including anchors, Selectable transitions and persistent event bindings.

For [color variants](../unity-assets-skill/references/texture-intake.md#reuse-art-for-color-variants), keep one sprite and tint the target Graphic or layer. Verify Selectable transitions and disabled states.

Automatically [check sprite atlases and draw calls](../unity-assets-skill/references/texture-intake.md#pack-sprites-that-load-together) when adding, editing or packaging 2D or UI images. Inspect package inputs even for a plain build request. Skip code-only work.

Trace the requested screen or control from its production opener. A `UnityEngine.Canvas` with `RectTransform` and `UnityEngine.UI` graphics or `TextMeshProUGUI` belongs here. In a mixed scene follow each control's actual renderer and input owner. A Toolkit panel elsewhere, an installed package or an Editor window does not determine the game's UI. If the scene, Prefab and runtime factory leave ownership unclear, keep the investigation read-only.

| Request | Procedure |
| --- | --- |
| A flowing icon halo with orbiting notes or runes | [Check the existing Canvas slot](references/canvas.md#check-existing-artwork-and-effects), then [bind the halo](../unity-ui-skill/references/frame-effects.md#orbit-symbols-around-an-icon) on its decorative RawImage. Preserve the hierarchy and input. |
| Use the mounted UI as a generation target, including portrait and modal states | [Bind art to a mounted Canvas](references/art-target.md#bind-art-to-a-mounted-canvas). Keep the visual brief and screen definitions in the game. |
| Split a UI screenshot or work with a reference art style | [Open Qin Artstation via Unity Assets](../unity-assets-skill/SKILL.md#admit-artwork-and-textures) for "UI拆分" or "画风". |
| An existing button misses taps, a label clips or a panel needs a small optimization | [Work within the existing Canvas](references/canvas.md#work-within-the-existing-canvas), then [verify the result](references/canvas.md#verify-the-mounted-control). |
| Test a screen, modal, scroll view or mixed input route | [Verify the mounted control](references/canvas.md#verify-the-mounted-control). |
| Review similar buttons, SpriteSwap states, shared frames or tiled fills across existing Canvas screens | [Unity UI Art Optimization](../unity-ui-art-optimization-skill/SKILL.md#choose-an-operation) for game-wide discovery and a measured comparison. |
| Review a sliced backing or a decorative frame | [Check existing artwork and effects](references/canvas.md#check-existing-artwork-and-effects). |
| Reproduce an input optimization without a game | [Replay the Canvas test](references/canvas.md#replay-the-canvas-test). |
| Bind a button or value change to an existing action | [Configure the persistent event](references/canvas.md#bind-an-existing-action), then [verify the mounted control](references/canvas.md#verify-the-mounted-control). |
