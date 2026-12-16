---
name: unity-ugui-skill
description: Test, repair or optimize existing Unity uGUI Canvas controls in place, including RectTransform, CanvasScaler, TextMeshProUGUI, raycasts and mixed input.
---

# Unity uGUI

**Project rules come first.** Follow registered workflows. Use the [standalone CLI gate](../unity-code-skill/references/unity-cli.md#standalone-cli) when permitted and no project or registered shared owner governs Unity CLI.

Keep uGUI in place. Do not convert it to UI Toolkit or change the user's hierarchy, Prefab structure or bindings. Testing and review are read-only. Limit requested fixes and optimizations to small, reversible changes on the existing owner.

Use [Unity Tech Explain](../unity-tech-explain-skill/SKILL.md) for explanations. [Review runtime costs](../unity-performance-skill/SKILL.md#review-every-unity-task) before finishing and [share reusable improvements](../unity-code-skill/references/contributing.md#submit-a-skill-change).

## Choose an operation

Follow the production opener to the control. A `UnityEngine.Canvas` with `RectTransform` and `UnityEngine.UI` graphics or `TextMeshProUGUI` belongs here. In mixed scenes verify the renderer and input owner per control. A Toolkit panel elsewhere cannot identify this control. Stay read-only if the scene, Prefab and runtime factory leave ownership unclear.

| Request | Procedure |
| --- | --- |
| An existing button misses taps, a label clips or a panel needs a small optimization | [Work within the existing Canvas](references/canvas.md#work-within-the-existing-canvas), then [verify the result](references/canvas.md#verify-the-mounted-control). |
| Test a screen, modal, scroll view or mixed input route | [Verify the mounted control](references/canvas.md#verify-the-mounted-control). |
| Review a sliced backing or a decorative frame | [Check existing artwork and effects](references/canvas.md#check-existing-artwork-and-effects). |
| Reproduce an input optimization without a game | [Replay the Canvas test](references/canvas.md#replay-the-canvas-test). |
