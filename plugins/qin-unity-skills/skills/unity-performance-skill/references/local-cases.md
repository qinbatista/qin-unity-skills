# Offline case library

Open [index.html](../assets/CaseLibrary/index.html) locally. Code Optimization opens its [measured cases](../assets/CaseLibrary/demos/code/costs.html) under two categories, followed by its performance rules. Code Style opens the [rule guide](../assets/CaseLibrary/demos/runtime.html). Draw Call Reduction opens [Sprite Atlas](../assets/CaseLibrary/demos/batch/backpack.html) under five categories. Each category is one page that scrolls through its examples. Other covers open the first working method directly and group its examples in one scrolling view. Arrow keys follow the visible methods. The back arrow returns to the gallery. Omit counters, duplicate dropdowns and paging buttons. Keep catalog IDs stable for links and CLI use. Keep the full inventory in the directory and the [review list](../assets/CaseLibrary/review.html), grouped by module. The history icon resumes the last case if browser storage is available.

On Windows, run the Python commands on this page with `py -3` in place of `python3`.

| Range | Content |
| --- | --- |
| 01–02 | Recorded 3D and 2D lighting |
| 03–11 | Independent comparisons with local source and measurements |
| 12–32 | Runtime cases including memory, loading, physics and effects |
| 33–40, 42, 44–45 | Delivery, WebGL, quality tiers and mobile performance |
| 46–50 | View bounds, walls, cameras, LOD and instancing |
| 51–56 | Mesh sections, sprite order, UI clipping, shadows, full-screen copies and tiles |
| 57–59 | Gold Panner startup, delivery and scene preparation |
| 60–61 | Mobile frame ownership, thermal history and grain workload |
| 62 | Sprite Shape terrain and edge reuse |

Run the [launcher](../../unity-code-skill/scripts/optimization_link.py) with **site**. Pass a module title or ID after **site** to open its cover destination, for example `site batch`. A case number, ID, title or alias opens that case directly. Use **--list** for cases or **--no-open** for the local URL. The books icon lists cases by module, citations by domain and file relationships by repository. Only external links require a connection. Case 01 ships 12 Unity Player recordings with matching stills. The original 46 performance experiments have a separate archive.

For HTTP previews use `site --serve` or `site 02 --serve`. The launcher serves the gallery and the adjacent [2D lighting preview](../assets/CaseLibrary/index.html#case=02) on one loopback origin. Serving only CaseLibrary breaks both the cover and the scene. Check the fox cover, six steps, Final playback and gallery return. The server stops after two idle hours. Use `--port` to reuse a specific available port.

## Diagnose frame loss

Open **site frames** for the [controller replay and trace reader](case-evidence.md#fps-reduce). **site heat** separates Gold Panner thermal history from a shorter change in per-step cost. Open each page on one measured pair. Keep the symptom list and the protection rules collapsed below it. Keep the 22 and 45 links available for callers and thresholds. Use the [test kit](../../unity-testing-skill/references/fps-reduce.md#reuse-a-verified-response) to record the receiving game.

## Plan game startup

Open **site startup** on mobile, desktop and web. The [Gold Panner examples](case-evidence.md#game-startup) illustrate order. Use [WebGL captures](case-evidence.md#webgl-startup) only for browser costs.

### Set the entry conditions

| Trigger | Concurrent work | Release condition |
| --- | --- | --- |
| Bootstrap loads configuration and player templates | Open bundled Camp behind the curtain, read the device save and start login. | Paint early. Enable Camp when its UI and bound local save are ready. |
| Authentication completes | Bind player, environment and slot durably. Read gameplay coins and progress concurrently once per binding. Share work across views. | Apply results only to the current generation. Gate online-only actions on required data and paid actions on the verified wallet. |
| Select a river | Check content and prefetch dependencies while checking departure. | Keep Camp active. Cancel stale requests and release their handles on reselection. |
| Confirm departure | Recheck account state, admission, equipment and stamina. Reject duplicate taps. | After required loads, cover Camp and activate once. Reveal only after River UI binding, paint and input readiness. |

Ordinary local play can proceed while cloud sync runs. Without a valid save offer an approved local start or reconnect. Protect pending edits and conflicts. Never reuse another account's data. Block sign-out and deletion races. Limit each service wait independently. Retry only transient failures with bounded backoff and jitter. Reuse the operation ID after a lost acknowledgement.

### Decide what to deliver

Gold Panner uses local Addressables. For remote delivery and selection-time prefetch apply these extensions.

- Install configuration, fallback text, the save reader, Camp, transition and recovery UI. Defer shops, ads, analytics and event art. Respect provider consent.
- Pin a compatible catalog. Deduplicate the selected river's dependencies, check cache, free space and metered consent, then transfer only missing bytes. Verify before publishing. Keep a compatible previous version during recovery.
- [Cache and residency](#check-addressables-in-a-player) differ. Budget scene overlap. Preload dependencies before acquiring the destination scene. Recover failed activation behind the curtain. Release instances and handles once after their last use.

### Verify a player entry

Compare cold, warm and updated runs on the same build and device. Record sample count, median, tail latency, payload, peak memory and activation stalls. Hold login, open the backpack twice, switch accounts mid-read, corrupt a bundle, cancel preload and double-tap departure. Require preserved progress, one admission, no double charges and no leaked handles.

Use [startup_trace.py](../scripts/startup_trace.py) on a redacted JSON object for one successful attempt. Supply elapsed milliseconds in `marks` for `paint`, `device`, `campInput`, `select`, `preload`, `dependencies`, `confirm`, `admit`, `activate`, `boundUI` and `riverInput`. Set `admissions` to the accepted departure count and `downloadBytes` to newly transferred river payload bytes.

- Set `account` to `local` for approved local-only play, `background` for local play with a completed background restore, or `online` for the example requiring both domains. For either network route add `auth`, `binding`, `coinsStart`, `coinsEnd`, `progressStart` and `progressEnd`. Require successful results before emitting end marks. Check overlapping requests on a controlled cold run with sufficient clock resolution.
- Set `content` to `builtIn`, `cache` or `remote`. For a cache hit add `catalog` and `cacheHit`. For a transfer add `catalog`, `download` and `verified`. Keep failures and provider receipts separate. The checker verifies event order and reported payloads only.

## Read a comparison

Use [the same calculation](../assets/CaseLibrary/costs.js) for matching workloads. Name the original and proposed methods, show both values in one unit, and report the absolute difference and its percentage of the original. Label increases and ties explicitly. Omit the percentage for a zero baseline. Show every pair on the same card: the signed percentage first, the amount beside it, then both values as bars on one scale. Color an increase and a tie differently from a saving. Where a page holds several pairs, pick one with a row of buttons and show one card at a time. Keep thresholds, lifecycle states and failed visual matches separate from savings. For [Crystal Vault](../assets/CaseLibrary/index.html#case=18), compare entry delay separately from lobby download time.

## Game Physics

Open **site physics** for the six [game cases](case-evidence.md#game-physics). Keep each route stable. Show one [playfield](../assets/CaseLibrary/demos/physics.js) with controls beneath it and one short decision beside the results. Keep test conditions collapsed. Stack the results below the game on narrow screens.

Keep the recorded Unity trajectories separate from measurements. Compare the four M4 solver workloads together, including the 1,000-body ECS regression. Cases 26 and 27 switch the same four workloads between the Editor and the single-threaded WebGL Player with two buttons above the result card. Pick the body count in a second row and open on the Editor at the largest count. Keep the full table with the test conditions. State the target in the method line when the result reverses. Case 28 uses both M3 Max pickup workloads from the [five native probes](../../unity-code-skill/references/many-object-physics.md#game-physics). Pick the drop count above the card and compare it against the same awake baseline. Update the card when the pickup mode changes and keep all five policies in the test conditions. Use SimulationCases for swept collisions, depth, claim recovery and world isolation.

## Read the original C# examples

Use **site runtime** or **site Code Optimization** to open the [measured cases](../assets/CaseLibrary/demos/code/costs.html). Each row shows the cost as cells above the code that causes it, before and after, with the result in the title bar. Copy every excerpt from the [replayed source](https://github.com/qinbatista/qin-unity-skills/blob/master/examples/code-costs/README.md). Show only methods that reduce a measured cost. Add `&view=original` for the earlier comparisons.

Keep the two code modules apart. A rule that lowers a runtime cost belongs to Code Optimization: measured cases first, then the rules on frame updates, caching, allocation, logs and exceptions, Jobs and pooling. Take each rule from the [C# rules](../../unity-code-skill/references/unity-csharp-rules.md#logs-and-exceptions), the [frame callbacks](../../unity-code-skill/references/unity-lifecycle-and-serialization.md#frame-callbacks) or the [allocation patterns](../../unity-code-skill/references/allocation-and-ownership-patterns.md#recurring-managed-work), and show every rule there that lowers a cost. Every rule without a runtime cost belongs to Code Style, opened with **site style**: Full Game, C# Conventions, Architecture, Lifecycle, Data & Persistence, Async & Resources and SQLite. Full Game comes first and shows one whole game, the [Star Catch sample](https://github.com/qinbatista/qin-unity-skills/tree/master/examples/star-catch), as verbatim excerpts of its enums, value record, ScriptableObjects, Managers, Job and Controllers. List both sets under `sections` in the module registry. Add no topic that Qin has not named. Particles, shaders and render textures do not belong there. Write each title and description as a precise technical statement.

**Keep every statement of a case on one row.** Never wrap a call, condition, initializer or single-statement body in a source excerpt or in the page style. Name a long argument first when the row gets too long to read. The page shrinks a long example to fit and then scrolls it sideways. Where a pinned companion source wraps a statement, join it on the page and list the original row numbers in `lines`.

The [rule guide](../assets/CaseLibrary/demos/runtime.html) serves both modules and shows the title and tabs of the one that owns the open section. Show the purpose, filename and copyable code. Keep checks and references in the case data. The Job System rules switch among five scenes. GameObjectPool shows how each Projectile owns a GameObject in an ObjectPool. The SQLite examples use the local Charge Pulse ledger.

Keep rule IDs and excerpt line numbers stable. Align both panels on desktop. Start the right panel with the rule list and end the left panel with the code. Omit search, paging, source links and validation rows. Scroll each panel independently to reveal the selected rule and highlighted line. On phones, use one rule picker above the example. Copying and navigation work offline.

## Check Addressables in a Player

Open **site Addressables** for [resource loading](case-evidence.md#resource-loading). The same module accepts **site assets**, **site Asset Loading** and the former **site delivery** and **site Content Delivery** names. Show six examples under Local & Remote (18), Release Handles (19 and 20) and On Demand (21, 39 and 40). Open 18 directly. Pair the Player frame with the transfer, entry and texture table. Place the game on the left and the action, result and evidence label on the right. Stack related examples without extra captions, code drawers or download links. Distinguish WebGL transfers and synthetic tiers from native Player readings. Keep process readings and code in the records and guide.

### Compare local and remote maps

[Crystal Vault](../assets/CaseLibrary/index.html#case=18) follows a player into a cave to collect three relics. The [device record](../assets/CaseLibrary/demos/assets/vault.json) and [captured frame](../assets/CaseLibrary/demos/assets/vault-player.webp) use the [same map](../assets/CaseLibrary/demos/assets/vault-map.png). Compare local installation, an uncached remote load, a lobby download, a disk revisit and a smaller local texture. Show the lobby download, the disk revisit and the smaller texture as three picked results. Use one group per key. Keep the same format, sampling, mip settings and route. Check pickup completion and inspect detail at the largest display size before choosing the smaller variant.

Measure the transfer and the wait to enter separately. Release the download operation and inspect the loaded textures before opening the cave. Keep two handles to the same texture and close them one at a time. Check both the texture and the bundle after the last release. Record the texture allocation independently from process footprint. On a receiving device, repeat three rounds in each of three fresh launches. Clear only the test key before each uncached request. Capture the image outside the timed launches.

The [desktop record](../assets/CaseLibrary/demos/assets/addressables.json) covers local prefab lifetime, independent instances, late callbacks and optional dependencies. Keep its timing series and the companion Editor replay separate from the physical phone runs.

### Choose a lifetime

Keep a small required object in the scene when deferring it has no benefit. In a game copy, identify the source key, its group, the owning scope and its last consumer. Separate initialization, waiting for a local bundle, reusing the same key, constructing objects and activating them. A hit requires retaining the source and its dependencies. Release it when the last consumer leaves. Check graphics and process memory separately.

**18 · Repeated spawns.** Use one asset handle for a pool. Count inactive clones too. The parent below starts inactive. The retirement code runs only when all consumers have finished.

```csharp
// Coroutine. The parent starts inactive.
var source = Addressables.LoadAssetAsync<GameObject>(key);
if (!source.IsDone) yield return source;
if (source.Status != AsyncOperationStatus.Succeeded)
{
    Addressables.Release(source);
    yield break;
}
var a = Instantiate(source.Result, parent.transform);
var b = Instantiate(source.Result, parent.transform);
parent.SetActive(true);

// At retirement, after the last consumer:
Destroy(a);
Destroy(b);
yield return null;
Addressables.Release(source);
```

**19 · Independent spawns.** Keep each instance handle until that instance closes. These two close operations can run at different times. Never release a successful instance twice.

```csharp
// Each successful operation owns one instance.
var a = Addressables.InstantiateAsync(key);
var b = Addressables.InstantiateAsync(key);
yield return a;
yield return b;
if (a.Status == AsyncOperationStatus.Succeeded)
    Addressables.ReleaseInstance(a);
else
    Addressables.Release(a);

// B can still use the shared sprite.
if (b.Status == AsyncOperationStatus.Succeeded)
    Addressables.ReleaseInstance(b);
else
    Addressables.Release(b);
```

**20 · Late results.** The view owns the version, open flag and current object. Closing invalidates pending requests even when a replacement has already opened. Handle failure before touching the result. Correct the missing key before a retry.

```csharp
// Close also increments version and releases the shown instance.
int ticket = ++version;
Addressables.InstantiateAsync(key).Completed += op =>
{
    if (op.Status != AsyncOperationStatus.Succeeded)
    {
        Addressables.Release(op);
        return;
    }
    if (!open || ticket != version)
    {
        Addressables.ReleaseInstance(op);
        return;
    }
    if (current != null)
        Addressables.ReleaseInstance(current);
    current = op.Result;
};
```

**21 · Optional content.** Keep the directory in a different group from its optional prefab. Verify that other serialized properties, materials and atlases do not retain it. The example delegates display and teardown to the view.

```csharp
// The directory stores a string key, no prefab reference.
// The selected prefab lives in its own Addressables group.
var item = Addressables.LoadAssetAsync<GameObject>(entry.key);
if (!item.IsDone) yield return item;
if (item.Status == AsyncOperationStatus.Succeeded)
{
    // Wait until the view no longer uses this prefab.
    yield return ShowUntilClosed(item.Result);
}
Addressables.Release(item);
```

### Repeat the comparison

1. Follow [isolated test packaging](../../unity-testing-skill/references/runtime-and-artifact-evidence.md#isolated-test-packaging). Copy a level with repeated pickups and save a separate scene with those sources removed. Preserve the placement, materials, sensors, lighting, gameplay and restart rules. Build local Addressables content for the target and verify the bundles in the exported Player.
2. After initialization, wait until the target bundle is absent from `AssetBundle.GetAllLoadedAssetBundles()`. Time the load through completion with a monotonic clock. On the next frame, hold the first handle and time the same key again. Wait only when the operation is pending. Verify reference equality. Time two inactive clones and the single parent activation separately. Destroy both, release both acquisitions, verify unload and repeat. Record all nine pairs for each of three desktop launches. Never describe this as clearing the OS cache.
3. Instantiate two peers independently. Release one and check the surviving sprite and light. Release the second and wait for bundle retirement. Start an unloaded request, replace it with a warm one, and record completion order, not an assumed delay. Verify one stale release and one live result. Test an invalid key, release its failure handle and retry with the corrected key.
4. Compare a directory holding the prefab with one holding its key. For two visits keep the key-only directory open and check the target bundle before selection, after loading and after release. Follow the same input rule through all pickups, docking and restart. Compare captures at matching steps and report any differences. Do not publish private game files or device identifiers.

## Explore the sprite maps in case 02

Use **site lighting-2d** or **site 02**. The [fox scene](../../unity-shader-skill/references/lighting-lab.md#2d-lighting-lab) teaches texture inputs. Keep the first five steps manual. Final loops the full Unity shot. Drag across the image to compare or vertically to adjust. Keep the six steps and divider free of captions, badges and footer controls. The [Qin Optimization lighting folder](https://github.com/qinbatista/qin-optimization-skill/tree/main/examples/unity-labs/lighting-2d) supplies the original art, shader and evidence. Unity Shader owns the offline walkthrough, cut lines and recordings.

## Compare lighting in case 01

Open [3D Lighting](../assets/CaseLibrary/projects/car/index.html) with **site car**. Use the [lighting lesson](../../unity-lighting-skill/references/illumination.md#compare-lighting-and-play-the-final-shot). The vehicle, camera and key stay still. Three spheres move on matching trajectories.

1. **Direct Light** opens on Realtime versus Baked with all later contributions off. Use one comparison, without a method row.
2. **Indirect Light** keeps direct illumination. Offer Realtime GI, Baked GI and Light Probes. The Emission switch selects matched recordings of the three doors on or off. It starts on so that the colored bounce is easy to see.
3. **Cubemap** adds baked reflections to the static scene, then to the spheres. Compare the shared bake with per-frame recapture.
4. **Final** plays the optimized **bothCube** capture across the entire frame. Keep playback and seeking available. Omit the wipe, comparison labels and method list.

Center the four bilingual tabs. Reserve the right edge for Back. Keep brief comparisons below the first three views and link each to its recording. Store the Unity settings and calculations in the method data. The archive shows all 46 experiment summaries below the comparison. Name A as the reference and B as the candidate. Use recorded precision for all differences, distinguish percentage points from relative changes and treat higher FPS as a gain. Do not pad rows with diagrams or reversed pairs. The original [measurements](../assets/CaseLibrary/projects/car/experiments.html) use a different rig. Never attribute those GPU timings to the new films.

### Rebuild the lesson

The source pack owns **docs/local-cases/LessonScene.cs**, **MovingReceivers.cs** and **encode_lighting.py**. Use the pinned UnityLightingSystem input from **projects.json**. Follow the encoder's header to build an isolated receiver. Preserve the original game, all twelve cited notes and the timing archive. Inspect the first and last states, compare the decoded crops with the inputs and verify the shadow, door and reflection changes. Reject missing shader variants or a realtime probe that never updates.

[Video layout](../assets/CaseLibrary/projects/car/motion.js) keeps each pair on one decoded frame at 30 fps for three seconds. Use the matching first-frame fallback, file URLs offline and a local HTTP Blob on hosts without byte ranges. Keep the timeline independent of the divider and check both layouts with reduced motion.

## Reduce draw calls

Open `site batch` or `site "Sprite Atlas"` for the [picture story](../assets/CaseLibrary/demos/batch/backpack.html). Twelve images fill the bag in twelve numbered draws, one item at a time. One sheet fills it in a single draw. The separate `atlas` ID retains animation frame reuse in case 06. Keep the [icon counts](case-evidence.md#draw-call-reduction) separate from full-frame draws.

Choose a category at the top and scroll. All its examples share one page, without a second row of tabs. The categories stay in one row at every width.

| Category | Cases | Try it |
| --- | --- | --- |
| UI & Atlases | Sprite Atlas, 53 | Count the numbered bags, 12 against one. [Compare clipping](../assets/CaseLibrary/index.html#case=53) for the same picture at three draws or one. |
| Scene & Camera | 46, 47, 48, 49 | Read each row from the player's view to the two maps. A number marks one draw and a pale model is not drawn. The five rows skip [trees outside the camera](../assets/CaseLibrary/index.html#case=46), trees behind a wall, a closed map's camera, tiny distant props and the parts of a distant house. |
| Batching | 09, 50, 51 | A frame marks one draw for everything inside it. [Eight props that never move](../assets/CaseLibrary/index.html#case=09) share one batch, 12 equal trees share one instanced draw and eight car parts become one mesh. |
| 2D Sprites | 17, 52, 56 | Eight balloons share one material and keep their colors. [Draw all plates, then all apples](../assets/CaseLibrary/index.html#case=52). An island uses one tile sheet instead of four textures. |
| Passes | 23, 54, 55 | A lamp draws its core and ring together. Only the tree keeps a shadow. [Turn off effects](../assets/CaseLibrary/index.html#case=55) that wait at strength 0. |

**Show pictures, names, numbers and working controls on every page of this module.** Leave out captions, tips, trade-offs, conditions and drawers. Put the use and the check in `aria-description` for screen readers and the measurements in [the evidence guide](case-evidence.md#draw-call-reduction). Write a word beside a number only for changed pixels, a larger download or an estimate.

Use the backpack story as the only Sprite Atlas example. The directory and saved links still open the original [Canvas](../assets/CaseLibrary/index.html#case=10) and [badge](../assets/CaseLibrary/index.html#case=11) measurements in its place, with clipping below.

Build both stories from [story.css](../assets/CaseLibrary/demos/batch/story.css) and [story.js](../assets/CaseLibrary/demos/batch/story.js). Stack the two atlas lanes with the same columns and give every draw one numbered picture of what it adds. Put the clipping modes side by side. Describe each picture in `aria-label`. Add no player, slider, caption or tag. Before delivery show the screenshot to a fresh agent without context. It must name the problem, the replacement and the draws saved from the picture alone.

[Case 53](../assets/CaseLibrary/index.html#case=53) shows a list spilling out of its frame, then the same clipped picture under Mask with three draws and RectMask2D with one. Leave the stencil steps off the page. Mask adds a draw before and after the items. The totals leave out the three background draws both sides share. Rounded corners still need Mask, as the static comparison shows. The page leaves out the [recording](../assets/CaseLibrary/demos/batch/scroll.mp4) of both bags scrolling. All 97 pairs matched at six versus four draws. Add `&view=original` for the static comparison.

Give every case one panel with a title bar. Put the technical name in Chinese and English on the left, such as GPU 实例化 with GPU Instancing, and the measured result on the right as `Draw Call 12 → 1` with the reduction. Label the pictures with the state they show, such as 逐个提交 and 实例化提交. Avoid conversational titles and repeat no number under a picture.

Build the other four categories from [rows.js](../assets/CaseLibrary/demos/batch/rows.js), with one row per method and the same three columns. The [recording guide](https://github.com/qinbatista/qin-unity-skills/blob/master/examples/scene-draws/README.md) explains the scenes and their limits. Add `&view=original` for the earlier poses and controls.

In a static comparison the changed pixel count is a button that rings each location when they were recorded. Matching pictures need no words.

The optional [flight game](../assets/CaseLibrary/demos/batch/flight.html) opens from the project directory or with `&view=flight`. Compare a frozen state before and after the change. Count only the selected WebGL draws, label Canvas fallback counts as groups and keep Unity measurements separate. Show the requested record first in the expanded evidence. Drag or use the arrow keys to dodge fire and shoot down six planes. A hit costs a heart and keeps both full-screen passes until the flash clears.

Find the camera, renderer and pass submitting the work. Check [the measured comparisons](case-evidence.md#draw-call-reduction). The legacy batching aliases retain case 09.

| Scope | Signal and method | Acceptance |
| --- | --- | --- |
| 2D and 3D | 46, oversized bounds on a sprite or mesh | Restore tight bounds. Check fully outside, partially visible and centered poses. Never deactivate collision or simulation from screen position alone. |
| 3D opaque geometry | 47, a wall inside the frustum hides a barrier | Check both sides of a doorway. Unity 6.7 [deprecates baked occlusion](https://docs.unity.com/en-us/engine/6000.7/manual/cameras/occlusion-culling). Verify GPU occlusion separately on supported pipelines. Transparent sprite ordering cannot establish a solid wall. |
| 2D and 3D cameras | 48, idle map, excluded layer or distance | Check all consumers and near visibility. An orthographic side-scroller often shares one depth. Compare shadow and reflection passes separately. |
| Mesh renderers | 09, static geometry. 49, fewer renderers in an LOD. 50, repeated meshes and one instanced material | Inspect submeshes, memory, silhouette, per-group bounds and target timing. Fewer triangles alone can leave draws unchanged. |
| Sprites and uGUI | 10, Canvas. 11, packed badges. 17, independent tint | Check texture switches, masks, ordering, clicks and atlas memory. A shared material alone does not prove a combined draw. |
| 3D geometry and lights | 51, compatible static meshes. 54, realtime shadows | Compare per-lane and whole-level merging. Check submeshes and triangle counts. Follow the light to the receiving surface even after the caster leaves the frame. |
| 2D sprites and Tilemap | 52, alternating texture order. 56, tiles with different pages | Hold the overlapping pair in order. Change tile mode and sheet layout separately. Retest at another pixel scale. |
| uGUI | 53, a rectangular scrolling mask | Test a coplanar RectMask2D at rest and after scrolling. Keep curved masks. Verify pointer targets at the center and outside the viewport. |
| Camera effects | 55, a full-screen color copy and flash | Measure both idle and damaged views. Skip the copy only if every downstream consumer can do without it. This case uses a 2D camera. |
| Compatible 2D and 3D shaders | 23, compatible additive color passes | Preserve overlap and blending. Keep distinct depth, normals and shadow outputs. SRP Batcher CPU savings need a separate measurement. |

Use [the background workspace](../../unity-code-skill/references/unity-cli.md#unity-cli-and-recording-output-locations). With Pillow, Unity CLI and Editor 6000.7.0f1 installed, run **python3 -B unity-performance-skill/scripts/replay_visibility.py --run "<tagged-run>"** once from the pack root for cases 46–56. The [course](../assets/DrawCallLab/Play/GateViews.cs) uses an isolated project with a legacy bake and a separate orthographic sprite layer. Never import its fixture into a receiving game.

For up to 64 differing pixels, toggle the location markers on the two readbacks. Each ring marks one measured pixel center. Changing the view resets the markers. Read **draw-reduction/play.xml**, **results.json**, logs and paired RGB frames. Check camera equality, 12 warm frames, 24 samples and correct negative controls. The layer test compares the main output only. Forced LOD isolates geometry, leaving distance transitions untested. Record target-specific differences and GPU time separately. To refresh approved fixture evidence, run **docs/local-cases/pack_course.py** on the replay directory, verify the RGB digests and rebuild the gallery.

## Maintain a case

### Gallery layout

Use [theme.css](../assets/CaseLibrary/theme.css) for the page background, width, type, spacing and controls. Keep the upper left clear and the directory and optional resume icons at the upper right. Show starred modules first, followed by the remaining modules. Preserve registry order inside each group. Use this display order for keyboard focus on return. Keep the directory, review list and case numbers in their original order. Begin the grid directly below the toolbar. Give each module one clickable cover with artwork, a short title and an arrow. Omit search, filters and extra actions.

Show one gold star at the top right of a cover only after Qin personally approves that module. Set `ownerApproved` to `true` on its entry in `docs/local-cases/modules.json` and rebuild the navigation. Omit the flag for unapproved modules. A visit, rename, passing test or approval of one example grants no module approval. Keep the star passive and independent of local history. Check the approved covers in the packaged gallery after each rebuild. The installed launcher and browser both use the generated module registry, including on first use offline.

Center the whole method row on the viewport. Give both sides equal space regardless of their content. Keep the title or platform picker flush left and Back flush right. Preserve reading and keyboard order. Use the same margins and bar height in [theme.css](../assets/CaseLibrary/theme.css) throughout. Show every method in one row at every width and never replace it with a dropdown. In narrow panels drop the English line, then wrap the Chinese label. On phones the row slides sideways to the selected tab. Code and the two lighting players render this row themselves. Other modules inherit it from the gallery. [Individual files](../assets/CaseLibrary/case-page.js) mount the same bar when opened directly. Keep illustration colors inside the evidence. Share [capture.css](../assets/CaseLibrary/capture.css) across the nine Unity comparisons. The gallery builder copies the theme into the standalone 2D player.

Open the first working method directly. Show the effect first, the controls that change it and one key observation. Keep source files in the project directory. Omit source and data drawers from image comparisons. Preserve the manual comparisons and final motion in both lighting labs.

At each viewport, all modules share one width, height, artwork area, caption bar, type size and spacing. Apply this to lighting and future modules too. Change the column count for the whole grid. Leave unused cells empty and allow scrolling. Keep covers in single cells and preserve the cell size in a partial row. Check rendered sizes on desktop, in the side panel and on a phone before delivery.

### Recheck a module in a game

Follow one repeatable action through a playable scene. Record the caller, platform, game state and workload. Choose a method only after locating its cost. Compare the same action and output before and after one isolated change. Retain the game settings and original assets. Revert regressions or unproven changes. Record existing optimizations, missing evidence, gaps and inapplicable cases in the private review. Keep separate rows for the actual game result, the packaged example and any projection.

Use a new cover only for a distinct area of work. An existing operation with another input, target or lifecycle event belongs in its method selector. A missing test or unsupported scenario stays in the review until a reproducible comparison is ready. Keep the active selector, evidence label, one action and result visible. Group supporting checks in one disclosure where needed.

### Review individual cases

Open the [review page](../assets/CaseLibrary/review.html) from the books icon in the gallery. It defaults to assets. Each row links to the case and shows one short goal, evidence type and decision. Put the complete comparisons and trade-offs in [Optimization case evidence](case-evidence.md). Consult the directory for sources. Only an explicit selection changes a verdict. The browser keeps decisions locally when storage is available. They never set module approval.

Keep independent Unity recordings and measured comparisons distinct from recorded tests. Mark assertion-only tests as behavior checks. Label models based on test results separately from measurements, WebGL captures, synthetic inputs and formula-only examples. Keep the six captured asset comparisons, the compression calculator and the Sprite Shape example under Asset Optimization. The calculator combines a fixed Editor preview with a separate first-mip estimate. Device measurements require a target build.

### Illustrate each case

Show the operation before the numbers. Use synchronized recordings for the two lighting cases. For the nine image comparisons, keep the divider clear and put a small diagram next to the result. Mark what stays fixed, what stretches, which frame is reused or what gets batched. For the other rules, show two illustrated states with explicit labels and units. Keep the title, the controls, one result and one action line on the card. Put the acceptance check, the three-step breakdown, formula and records in one disclosure. Label a drawn panel as an illustration. Mark a projected or synthetic value as not measured beside its number. Changing a condition must update both figures, the result and its evidence label together. A diagram explains the scenario. Only a captured counter supports a measured value.

### Compare the same work

Read the original assertion or capture before choosing the labels. For equivalent work, show the measured difference with its unit and preserve the cost paid elsewhere. For lifecycle steps, show what remains alive. For different units, render separate quantities without a shared scale or subtraction. For a threshold, exercise equality and both sides. Keep unrecorded inputs visibly modeled. A passing behavior assertion cannot establish a performance gain.

Keep the 52 scenes and checks in **docs/local-cases/comparisons.json**. For the three batching projects, compare the Unity captures with the divider and inspect the [submission or atlas costs](../assets/CaseLibrary/demos/batch/captures.js). Preserve the selected view and its associated measurements. Coverage follows case IDs even after a module earns a star.

For each of the 38 paired examples, load `demos/<module>.js` from the module registry before [the controls](../assets/CaseLibrary/comparison.js). `window.qinCaseDemo(state)` returns [two complete SVGs](../assets/CaseLibrary/comparison-scenes.js) in left and right order. Use `id`, `index`, `choice`, `x` and `portion` for conditions and `a` and `b` for readings. Bind playback or inspection in `window.qinCaseMounted(state)` after insertion. Release old controls and listeners before remounting. Keep drawings visibly identified as illustrations. Reset must restore the same opening option, playback and readings. Missing artwork or scripts must fail verification.

In [case 44](../assets/CaseLibrary/index.html#case=44), drag the selection or use the arrow keys. Compare the same 48 × 48 region across formats. Keep the grid aligned to the texture origin. The slider changes only the [square texture estimate](case-evidence.md#read-the-block-preview). Check desktop and narrow layouts, all targets and all methods offline.

Open `site shape` for [Sprite Shape](../assets/CaseLibrary/index.html#case=62). Move the summit or use the height slider. The runner follows the same path as the repeated grass edge. Keep the sampled edge, arc length, platform estimate and game inside one panel. Compare the first mip of a full edge with one segment. Check geometry and seams in the [receiving game](../../unity-assets-skill/references/texture-intake.md#fit-a-repeat-to-a-path) before adopting the change.

### Preserve the badge captures

For case 11, use `examples/draw-calls/sprites` in the pinned Qin Optimization checkout. Keep the PNG hashes in [the original receipt](../assets/CaseLibrary/projects/sprites/source/evidence.json). Use **cwebp -z 9 -exact** for the two default boards under **projects/sprites/**, the ordinary board, three selected states and both atlas previews under **demos/batch/**. Require equal dimensions and identical decoded RGBA bytes for all eight images. The grouped installer downloads the full repository archive, including both source and plugin copies.

### Name methods by their action

Name each tab for the implementation and its effect. Check the replay plan, importer and shader. Preserve Inspector spelling and distinguish [Sliced, Tiled and Repeat](case-evidence.md#sliced-tiled-and-repeat). Keep catalog titles in the standalone lessons and comparison headings. Preserve numeric routes, IDs and the original evidence files.

Define names once in `docs/local-cases/modules.json`. In each module's `names` map, supply English for `module`, each case ID, `category:<ID>` where applicable, `group:<first ID>` and `option:<variant ID>`. For a mixed legacy label, use a Chinese and English pair to avoid repeating a Unity term. Keep the old label as a lookup alias. Set `page` on a module that opens its own guide, and leave its `items` empty. Regenerate [modules.js](../assets/CaseLibrary/modules.js) with `write_modules`. The gallery, directory, review and CLI share this registry. Show Chinese first, followed by lighter English on the same line where possible. Stack intact names in narrow controls. Verify each language and the combined name open the same offline entry.

Group by the operation that saves work. Changes to border values, axis, source artwork or platform alone belong inside that method. A different operation gets a separate tab. For example, [04](../assets/CaseLibrary/index.html#case=04) and [08](../assets/CaseLibrary/index.html#case=08) both use `Image.Type.Sliced`. Give each case one panel. Place the game UI inside the wipe, with the diagram and frame cost beside it. Show 12 and 24 inventory slots in 04 and short and long health bars in 08. Use the original sliced sprites for the base demonstration. The byte counts apply to the frame texture alone. The platform difference view shows the raw sample. [07](../assets/CaseLibrary/index.html#case=07) uses `Image.Type.Simple` with horizontal Repeat and stays separate.

In Draw Call Reduction, `categories` lists visible `cases` and maps saved `records` to their tab. Include each ID exactly once. Keep `methodGroups` for flight scenarios and legacy names. Use the Sliced pattern for memory reuse (13 and 14), instance release (19 and 20), build baselines (33 and 34) and startup bottlenecks (36 and 37). Put optional dependencies, first use and tier selection together under On Demand (21, 39 and 40). Keep content integrity and interrupted download recovery in the release tools. Reserve 41 and 43 for old links to 18. Leave 24, 25 and 32 unused. Keep world isolation separate from ray depth.

When adding a variant, keep its own entry in `items` and add its ID and short label to the method's ordered `variants` in `methodGroups`. The first variant defines the tab position and default case. Flight, Sliced and Addressables render their own examples. Every case states its scene, action and result on its own card, so add no caption between stacked cases. [Draw Call Reduction](#reduce-draw-calls) shows them in pictures only. [Open all examples](../assets/CaseLibrary/library.js) with the requested ID first, followed by its siblings. Size each frame to its contents, including expanded evidence. Preserve a single scrolling area. Passes opens 23 with 54 and 55 below it. Keep each case in at most one group in its module. Use matching variant labels and detail titles. Keep former command names in `aliases` in `projects.json`. Check direct links, resume, platform selection and separate verdicts for every variant. Single examples open directly.

### Compare asset targets

Open case 03. Keep one asset cover. Keep one platform dropdown on the left across all seven asset cases. Use the same button colors for every target and update every visible example together. Show the active icon and name. List the original view and three platforms on demand. On phones shorten the method label and keep both selectors on one row. Keep standalone pages usable without the gallery. Align the top and bottom of both panels on desktop and their side edges when stacked. For original captures, show the method diagram and byte comparison. Keep the instruction in the accessible description. Switching between WebGL, Android and iOS keeps the current comparison position and magnification. Keep the selected platform across methods. Use the image divider and compact zoom and recenter icons. Omit the text toolbar below the image. Show only the format, frame size, first-mip savings, byte bars and a manual difference toggle in the platform panel. Use the [platform tables](case-evidence.md#platform-choices) for all format choices and recorded sample errors.

Use device capabilities to pick candidates. Try DXT5 on desktop WebGL with S3TC, ETC2 RGBA on Android with GLES 3, and ASTC on compatible iOS devices. Start with 4×4 for delicate edges and 6×6 for larger images. In the block calculator compare opaque alternatives or mobile Web formats. Check support, fallback, alpha and visible quality in the receiving build. See [Web compression](https://docs.unity3d.com/6000.0/Documentation/Manual/webgl-texture-compression.html) and [GPU formats](https://docs.unity3d.com/6000.0/Documentation/Manual/texture-formats-reference.html).

The Editor encodes the same optimized frame per case and reads back the first mip and decoded pixels. Keep these examples separate from the original asset measurements, download sizes and device memory. The difference view shows eight times the largest premultiplied RGB or alpha error. Count a pixel once above eight levels out of 255.

To refresh the examples in the source repository, copy `docs/local-cases/CaptureAssetFormats.cs` into `Assets/Editor/` of a disposable Unity 6 project. Set `QIN_CASE_LIBRARY` to the absolute CaseLibrary folder and `QIN_FORMAT_OUTPUT` to a fresh private run directory. Execute `CaptureAssetFormats.Run` via the Unity CLI. Run `python3 docs/local-cases/pack_formats.py OUTPUT` with that output directory, then check all six source hashes. Check the eight opaque tree decodes and their block sizes in `samples/blocks/`. Ship the reference tree, decoded images, error maps and records. Leave raw capture buffers in the disposable run.

The diagrams for cases 05 and 06 use `Full.png`, `Keys.png` and `Ripple.png` from [the pinned flipbook source](https://github.com/qinbatista/qin-optimization-skill/tree/95c910ca0c69a0ab18dde09e30ec08d34a04963b/unity-procedural-art-skill/assets/flipbook). Copy the original sheets into `CaseLibrary/samples/` and match the highlight order to the shader when updating the source.

### Add a module

Pin [cases 02–11](https://github.com/qinbatista/qin-optimization-skill/tree/main/examples/unity-labs) to the same Qin Optimization commit in **docs/local-cases/projects.json**. Use each case’s full source directory and keep the 3D car on its own revision. Keep Pages disabled. Ship regular files. Register each case ID exactly once in **docs/local-cases/modules.json** with a short function label and a concrete instruction for the detail view. Put one short goal under the same ID in [review-data.js](../assets/CaseLibrary/review-data.js). Record the conditions, evidence, limits and case link in the [case guide](case-evidence.md). Supply artwork for each new module. The home grid, directory and review list share the module registry. Check that every module opens from the grid and each of its methods is reachable. Keep existing numbers stable.

Run **docs/local-cases/build.py** with the Qin Optimization checkout. The generator reads the comparison registry and the measured runtime, water and WebGL examples. Separate measured inputs from scenarios. Check the extracted install for omitted paths. Case 38 retains the ID **cache** and uses **webgl-cache** on disk.
