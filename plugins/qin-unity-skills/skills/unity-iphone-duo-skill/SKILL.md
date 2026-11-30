---
name: unity-iphone-duo-skill
description: Diagnose, adapt, and test Unity games on iPhone Duo. Use for outer or inner display layout, safe areas, cold launch, live folding, gameplay HUD or dialog fit, physical touch verification, and recording foldable regressions.
---

# Unity iPhone Duo

**Project rules come first.** Follow the game's registered workflows. Use the [standalone CLI gate](../unity-code-skill/references/unity-cli.md#standalone-cli) when permitted and no project or registered shared owner governs Unity CLI.

For a linked game, start at its registered YoFaAssets task entry. Use `ui-screen-adaptation` for layout, `ui-button-test` for navigation and touch, and `unity-game-testing` for device acceptance as applicable. Open [Unity Tech Explain](../unity-tech-explain-skill/SKILL.md) for technical explanations.

Use the game's [layout rules](../unity-ui-skill/SKILL.md#adapt-an-existing-screen) and [packaging owner](../unity-testing-skill/SKILL.md#test-packaging). For registered local iOS tests, follow the project's selected destination and Duo default when it has one. Preserve the approved package identity, assets, saved profile and user data.

## Choose an operation

| Symptom or request | Start here |
| --- | --- |
| The unfolded app looks phone-sized, letterboxed or split across the wrong pane | [Identify the actual game window](#identify-the-actual-game-window). |
| The avatar, Back or Settings crowds the glass in Split View | [Clear rounded window corners](../unity-ui-skill/references/screen-adaptation.md#clear-rounded-window-corners). |
| Controls drift, overlap, shrink, clip or respond in the wrong place after folding | [Repair layout and touch together](#repair-layout-and-touch-together). |
| Test both displays, rotation, an open popup or a live gameplay flow | [Run the device sequence](#run-the-device-sequence). |
| Repeat a known failure or preserve a new lesson | [Regression and lesson reference](references/regression-and-lessons.md). |

Review [runtime costs](../unity-performance-skill/SKILL.md#review-every-unity-task) for affected Unity work and [share verified improvements](../unity-code-skill/references/contributing.md#submit-a-skill-change).

## Identify the actual game window

1. Identify the project's formal scene, mounted UI host, build or installed revision, supported orientations and expected window mode. Use the current foreground game's window during capture. Record the lit display, window rectangle and orientation, Player viewport, safe area, cutouts and screenshot raster. Keep window points, Player pixels and panel units distinct.
2. Confirm the active panel before every capture. On a compatible Mac, query the authorized device's current displays through the registered CoreDevice runner. Use an app-window capture for layout and the active panel capture when checking full-pane coverage or an OS overlay. Compare both with the expected scene. A split window, lock screen, permission prompt or stale portrait raster invalidates a full-screen touch plan. [Capture the active display](../unity-testing-skill/references/runtime-and-artifact-evidence.md#capture-the-active-display).
3. If the native window is already wrong at cold launch, inspect the actual exported SDK, scene resizing and compatibility settings through the packaging owner. When the window is correct and mounted UI is wrong, trace the game's runtime layout, canvas or panel scale, and input coordinate owner. Compare the first failing layer before changing a shared rule. [Apple's iPhone Duo preparation guide](https://developer.apple.com/iphone-duo/prepare/).

## Repair layout and touch together

- Derive the composition from the active usable pane and the real obstructions. Re-evaluate after rotation, fold, focus recovery, or an inset or window-origin change even when width and height stay the same. Convert from Player-window geometry to panel coordinates once. An already applied inset should contribute zero additional offset. Preserve the mounted page, modal, selection and return target when supported. [Unity Player safe area](https://docs.unity3d.com/6000.0/Documentation/ScriptReference/Screen-safeArea.html) · [UI Toolkit geometry event](https://docs.unity3d.com/6000.0/Documentation/ScriptReference/UIElements.GeometryChangedEvent.html).
- Keep full-bleed scenery, gameplay framing, the HUD, bottom actions and the modal region independently anchored. Apply the game's authored uniform scale, positive gaps and minimum readable sizes. Inspect the painted edge, transparent trim and hit bounds of neighboring groups. Reflow when the space cannot fit both controls and text. [Foreground spacing](../unity-ui-skill/references/layout-and-input.md#keep-visible-ui-groups-separated).
- Keep a declared edge-anchored tool shelf at its intended bottom position. Move its compact, centered row as a group only for a relevant obstruction. Observe equal painted heights and actual spacing, then tap each slot. Fit the gameplay subject into the area between HUD and tools, and verify its edge can still be dragged. Center action text within the painted button face, preserve round caps, and check icon proportions and tint in both enabled and disabled states. [Protect the gameplay subject](../unity-ui-skill/references/screen-adaptation.md#protect-the-subject-when-the-window-changes-shape).
- Give a modal's title, close button, scroll viewport and fixed actions their own room. Preserve at least one fully visible actionable row in a scroller and allow the last row to be reached. Exercise the close action, nested return and modal input shielding. Use real localized copy, empty states, and available loading and error states. [Native button and return checks](../unity-ui-skill/references/layout-and-input.md#check-buttons-and-destination-pages).

## Run the device sequence

For a corner report, keep the same page open in the left and right split positions, then restore full width. Inspect the exposed glass edge, divider side, complete hit target and neighbor in each position. Record the smallest visible gap and the action reached. Use the [corner procedure](../unity-ui-skill/references/screen-adaptation.md#clear-rounded-window-corners) for the repair and its fallback.

With a genuine alpha-masked capture, run [check_corner_clearance.py](scripts/check_corner_clearance.py) with Python and Pillow. Pass the PNG, `--paint x,y,width,height`, `--hit x,y,width,height` and `--gap pixels`. Project both boxes into that capture's top-left pixel coordinates, including the split-window origin and scale. The tool measures how far each rectangle can expand on all four sides inside fully visible pixels. A negative result means the rectangle already crosses the mask. Check divider clearance and gestures separately.

1. Reproduce on the real mounted flow. Replay the affected profiles through the game's Unity runner before packaging a fix. For device acceptance, use the authorized physical Duo when available. Identify a compatible Simulator or Editor geometry replay separately and leave physical transfer pending when it cannot be observed. Verify the exact installed package before accepting a device result. [Package identity](../unity-testing-skill/references/runtime-and-artifact-evidence.md#preserve-and-verify-package-identity).
2. Check a folded cold launch and an already-unfolded cold launch in the supported configurations. Compare the game's native pane against the intended window mode before inspecting layout. Use the [Duo profile details](../unity-ui-skill/references/screen-profiles.md#capture-each-iphone-duo-display-separately) for the supported orientations and localized obstructions.
3. With a real page or modal still open, transfer outer to inner and back within the same running session. Capture the state before and after each supported transition. Preserve the test route without relaunching to make the geometry settle. Re-read the foreground window, stable geometry and current target immediately before touch. Use the game's existing native harness or supported XCTest and verify the destination, gesture or return. [Apple XCTest screenshot evidence](https://developer.apple.com/documentation/xcuiautomation/xcuiscreenshot).
4. Repeat the failed action and a nearby unaffected action on both relevant surfaces. Bind each result to the exact installed build, runtime, pose, orientation, window mode and evidence. Report unavailable account data, unavailable services and unexercised transactions at their actual scope. Use the [case matrix and lesson record](references/regression-and-lessons.md#record-the-regression-and-the-lesson) for closeout.
