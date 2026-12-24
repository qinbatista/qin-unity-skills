# Offline case library

Open [index.html](../assets/CaseLibrary/index.html) locally. Each cover opens the first working method directly. Use the tabs for related functions and the grid icon to return. The arrow buttons and number picker follow the original case numbers across modules. The history icon resumes the last case if browser storage is available.

| Range | Content |
| --- | --- |
| 01–02 | Recorded 3D and 2D lighting |
| 03–11 | Independent comparisons with local source and measurements |
| 12–32 | Runtime cases including memory, loading, physics and effects |
| 33–45 | Delivery, WebGL, quality tiers and mobile performance |

Run the [launcher](../../unity-code-skill/scripts/optimization_link.py) with **site**. Add **--list**, a number, an ID or **--no-open** as needed. The books icon groups projects, citations by domain and file relationships by repository. Only external links require a connection. The car includes 46 matched 1280×720 stills. Motion checks use the pinned UnityLightingSystem recordings.

## Compare lighting in case 01

Open [light paths](../assets/CaseLibrary/projects/car/index.html) or run the launcher with **site car**. Lead with direct and bounced light at the same scale. Keep render scale, grading and frame rates in the [recorded experiments](../assets/CaseLibrary/projects/car/experiments.html). Explain one choice at a time with a benefit, cost, calculation and optional Unity setup.

- Follow the [lamp and receiver](../../unity-lighting-skill/references/illumination.md#choose-light-modes). Separate the route light travels from when it is evaluated. The opening comparison removes lightmaps, probe reception and ambient diffuse together. Emission and reflections remain.
- Contrast [reflection capture](../../unity-lighting-skill/references/reflections.md#choose-a-reflection-source) at a point with baked illumination on surfaces and in probes. Check a moving receiver before choosing a bake.
- Match each numbered exercise in **docs/local-cases/lighting.json** to the pinned **Assets/_Review** notes and their Unity 6.7 corrections. Use **methods.js** for the controls and **data.js** for each frame's recorded baseline. Mark illustrations separately. Read actual GPU times from the recording and keep first-capture costs separate.

## Maintain a case

### Gallery layout

Keep the upper left free of logos and titles. Align the directory and optional resume icons at the upper right. Use the shared dark gradient and one clickable cover per module. Show only the artwork, short title and arrow. Omit search, filters and secondary actions on the covers. Open the first method directly. Keep instructions, comparisons, calculations and function tabs inside the module. Preserve both lighting labs’ controls.

At each viewport, all modules share one width, height, artwork area, caption bar, type size and spacing. Apply this to lighting and future modules too. Change the column count for the whole grid. Leave unused cells empty and allow scrolling. Never feature a module, span cells or resize a partial row to fill space. Check rendered sizes on desktop, in the side panel and on a phone before delivery.

### Add a module

Pin each independent comparison in **docs/local-cases/projects.json** and keep Pages disabled. Ship regular files. Register each case ID exactly once in **docs/local-cases/modules.json** with a short function label and a concrete instruction for the detail view. Add a corresponding module icon in **artwork.js**. Keep existing numbers stable.

Run **docs/local-cases/build.py** with the Qin Optimization checkout. The generator reads the comparison registry and the measured runtime, water and WebGL examples. Separate measured inputs from scenarios. Check the extracted install for omitted paths. Case 38 retains the ID **cache** and uses **webgl-cache** on disk.
