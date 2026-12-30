# Optimization case evidence

Use the [current reproduction guide](https://github.com/qinbatista/qin-optimization-skill/blob/main/examples/performance-cases/README.md) for fresh runs. The gallery retains its recorded inputs and revisions. Measure the receiving game separately.

[Open the gallery](../assets/CaseLibrary/index.html) or [review cases by module](../assets/CaseLibrary/review.html). Each case link below opens its original local comparison. Use the directory in the gallery for the exact repository, source path and project revision.

Start with the largest visible use of an asset, its motion, transparency, sampling and target hardware. Keep composition, input, timing and output constant during a comparison. Report the unit measured. A smaller first mip, fewer submissions and a shorter frame time answer different questions.

| Evidence | Cases | What the page can establish |
| --- | --- | --- |
| Unity recording | 2 | Two independent lighting projects show which surfaces respond. The film establishes the visual result. |
| Unity project | 9 | A pinned project supplies before and after captures, source and measurements for a specific scene. |
| Unity measurement | 23 | The demo reads a captured counter, timing, resource identity or pixel observation. |
| Unity record + model | 7 | A recorded test supports the example. Alternate inputs or reference counts are calculated on the page. |
| Unity assertion | 4 | A test checked a behavior. It recorded no performance counters. |
| WebGL capture | 7 | The recorded build and browser conditions determine the figures. |
| Synthetic | 3 | Constructed inputs demonstrate an acceptance rule. |
| Formula | 7 | The output follows the inputs and assumptions. No benchmark backs the estimate. |

## Asset optimization

Use the original comparison to evaluate the change to the source asset. Use the platform dropdown to inspect compression of the resulting preview frame. The two measurements have different inputs.

| Case | Evidence | When to use it | Recorded result and rejection criteria |
| --- | --- | --- | --- |
| [03 · Import size](../assets/CaseLibrary/index.html#case=03) | Unity project | For the tree shown at up to 192 × 144 px, set Max Size to 256. The [replay](../assets/CaseLibrary/projects/texture/source/ImportAtlasExample.cs) sets 1,000 PPU and unit scale, then verifies the original world bounds. | [Texture object](../assets/CaseLibrary/projects/texture/evidence.json) fell from 3,539,952 to 394,224 B as 768 × 576 became 256 × 192. Outline overlap was 99.965%. Check the closest camera and alpha edge before accepting. |
| [04 · Sliced with fixed corners](../assets/CaseLibrary/index.html#case=04) | Unity project | Set `Image.Type.Sliced` with four borders just inside the corners. The corners stay fixed while the edge strips and center stretch. | [First mip](../assets/CaseLibrary/projects/slice/evidence.json) fell from 14,080 to 400 B. All eight views matched. Vertices rose from 4 to 36. The separate bundle saved only 105 B. Check the smallest button and dense lists. |
| [05 · Replace the ripple sheet with shader math](../assets/CaseLibrary/index.html#case=05) | Unity project | The [sheet shader](../assets/CaseLibrary/projects/ripple/source/RippleSheet.shader) samples a frame from a 4 × 4 grid. The [procedural shader](../assets/CaseLibrary/projects/ripple/source/RippleMath.shader) computes coverage from squared distance and `14 + 6 × frame` without a texture lookup. Keep authored frames for irregular silhouettes. | [LZ4 material bundle](../assets/CaseLibrary/projects/ripple/evidence.json) fell from 68,223 to 18,631 B. All 130 frames matched on the two backgrounds. Skipping frames changed 64. Profile fragment cost on the target GPU. |
| [06 · Reuse animation frames in reverse](../assets/CaseLibrary/index.html#case=06) | Unity project | The [crystal shader](../assets/CaseLibrary/projects/atlas/source/Crystal.shader) uses `min(frame, 15 − frame)`. Slots 0 through 7 play forward then 7 through 0 in reverse. Pixel orientation stays unchanged. | [Atlas](../assets/CaseLibrary/projects/atlas/evidence.json) shrank from 512 × 512 to 512 × 256. LZ4 material bundle size fell from 156,024 to 87,563 B. All 130 frames matched. Inspect highlights, handedness and the loop seam. |
| [07 · Repeat one gradient column](../assets/CaseLibrary/index.html#case=07) | Unity project | If every column is identical, store one 1 × 128 strip. Use `Image.Type.Simple`, set Wrap Mode U to Repeat and V to Clamp. Keep the original for horizontal detail, grain or varying alpha. | [First mip](../assets/CaseLibrary/projects/gradient/evidence.json) fell from 98,304 to 512 B. Eight views at four scales on dark and light backgrounds matched with four vertices. The bundle went from 5,313 to 4,607 B. Check both ends and banding. |
| [08 · Sliced with fixed ends](../assets/CaseLibrary/index.html#case=08) | Unity project | Keep `Image.Type.Sliced` with only left and right borders of 16 px. Stretch only the 4 px middle, aligned to the sample's ASTC 4 × 4 block. | [First mip](../assets/CaseLibrary/projects/caps/evidence.json) fell from 14,080 to 3,168 B as 160 × 88 became 36 × 88. Eight views matched with 12 vertices. Bundle savings were 82 B. Check end caps at the narrowest width. |
| [44 · Compression blocks](../assets/CaseLibrary/index.html#case=44) | Formula | Round each dimension up to whole blocks. Compare formats on the same width, height and alpha requirement. | A 1,024 × 1,024 RGBA32 base level costs 4,194,304 B. ASTC 4 × 4, 6 × 6 and 12 × 12 give 1,048,576, 467,856 and 118,336 B. Verify support and visual error separately. |
| [62 · Sprite Shape terrain](../assets/CaseLibrary/index.html#case=62) | Formula | Repeat a 64 × 32 edge along an open hill. Drag the summit and run the course. | At 96 px rise, the full edge needs 480 × 128 pixels. RGBA32 costs 240 KiB for the rectangle and 8 KiB for one reusable strip. Check seams and foot placement after changing the curve. |

The [browser model](../assets/CaseLibrary/shape.js) advances the grass pattern by distance along the curve. The whole edge has a 480 px width and a height of 32 px plus the rise. Both estimates count only the first mip. DXT5 and ETC2 RGBA use 4 × 4 blocks, ASTC uses 6 × 6 blocks, and each block occupies 16 bytes. Round each dimension up independently. Exclude common fill, props, geometry, collision and runtime allocations. For a receiving game, [test the edge](../../unity-assets-skill/references/texture-intake.md#fit-a-repeat-to-a-path) with its own [Sprite Shape Controller](https://docs.unity3d.com/Packages/com.unity.2d.spriteshape@17.0/manual/SSController.html) and measure its actual costs.

### Sliced, Tiled and Repeat

`Image.type` controls the UI geometry. `TextureWrapMode` controls sampling outside the texture coordinates. Check both the [case setup](https://github.com/qinbatista/qin-optimization-skill/blob/95c910ca0c69a0ab18dde09e30ec08d34a04963b/unity-ui-art-optimization-skill/scripts/replay.py) and the [Unity importer and Image binding](https://github.com/qinbatista/qin-optimization-skill/blob/95c910ca0c69a0ab18dde09e30ec08d34a04963b/unity-ui-art-optimization-skill/scripts/UiArtProbe.cs). The shared validator also checks tiled inputs. Only the selected case defines the active mode.

| Case | Image type | Wrap U / V | What changes when resized |
| --- | --- | --- | --- |
| 04 | Sliced | Clamp / Clamp | Stretches the edges and center while preserving all four corners. |
| 07 | Simple | Repeat / Clamp | A single column covers the width while the top and bottom stay distinct. |
| 08 | Sliced | Clamp / Clamp | Stretches only the horizontal band between the two caps. |

For repeating motifs at a fixed scale, evaluate `Image.Type.Tiled` with a suitable seamless tile separately. Check seams and partial tiles.

### Platform choices

| Target | Recorded preset | Other choices in case 44 | Before accepting |
| --- | --- | --- | --- |
| WebGL | DXT5 with alpha | DXT1 RGB for opaque assets or ASTC 6 × 6 for a compatible mobile browser | Verify S3TC or ASTC availability on the actual browser and the fallback format. Check alpha edges, transferred bytes and first draw. |
| Android | ETC2 RGBA8 | ETC2 RGB for opaque art or ASTC 6 × 6 on a compatible device | Verify the receiving graphics API and format support. Compare fine lines after decoding on a lower-tier device. |
| iOS | ASTC 4 × 4 for borders, 6 × 6 for other samples | Compare ASTC 4 × 4, 6 × 6 and 8 × 8 | Keep the smallest footprint that preserves the alpha edge, gradient and moving highlights at display scale. |

### Read the block preview

[Case 44](../assets/CaseLibrary/index.html#case=44) keeps the same tree from case 03 at 256 × 192. Unity composites it over a dark background so the RGB formats can use the same opaque input. Drag over the trunk to inspect edges. Each grid cell covers one encoded block. Check the [eight sample records](../assets/CaseLibrary/samples/blocks/records.js) for the actual first-mip payloads. Opaque RGB and RGBA images can look identical while using different byte counts.

The four panels show the default region at 4× magnification. From left to right, compare RGBA32, ASTC 4 × 4, ASTC 6 × 6 and ASTC 12 × 12. Follow the fork in the trunk.

![The same tree detail in four Unity decodes](../assets/CaseLibrary/samples/blocks/comparison.png)

The slider estimates a separate square texture. At 1,024 × 1,024, ASTC 4 × 4 needs 256 × 256 blocks of 16 B each. The first mip drops from 4 MiB to 1 MiB, a saving of 3 MiB or 75%. Larger blocks cover more pixels for the same 16 B and can lose fine detail. This calculation excludes other mip levels, driver overhead and download compression.

### All 18 Editor encodes

Each cell gives **first-mip bytes / changed pixels** from the [packaged records](../assets/CaseLibrary/formats/records.js). The Unity Editor encoded the same optimized sample frame for all three targets, decoded it, then compared premultiplied RGB and alpha. Count a pixel once when the maximum absolute channel difference exceeds 8/255. The difference view multiplies error by eight. A zero count allows differences up to that threshold.

| Case | Frame | WebGL DXT5 | Android ETC2 RGBA8 | iOS ASTC block and result |
| --- | --- | --- | --- | --- |
| 03 | 256 × 192 | 49,152 / 435 | 49,152 / 548 | 6 × 6 · 22,016 / 361 |
| 04 | 160 × 88 | 14,080 / 20 | 14,080 / 100 | 4 × 4 · 14,080 / 0 |
| 05 | 128 × 128 | 16,384 / 448 | 16,384 / 456 | 6 × 6 · 7,744 / 3 |
| 06 | 128 × 128 | 16,384 / 308 | 16,384 / 491 | 6 × 6 · 7,744 / 151 |
| 07 | 192 × 128 | 24,576 / 0 | 24,576 / 0 | 6 × 6 · 11,264 / 0 |
| 08 | 160 × 88 | 14,080 / 912 | 14,080 / 88 | 4 × 4 · 14,080 / 0 |

In case 07 the platform test compresses the **192 × 128 rendered frame**. The original optimization stores a **1 × 128 source strip**. The 512 B source result and the 11,264 B iOS sample describe different textures.

Calculate one level as `ceil(width / blockWidth) × ceil(height / blockHeight) × bytesPerBlock`. DXT1 RGB and ETC2 RGB use 8 B per 4 × 4 block in the calculator. DXT5 and ETC2 RGBA8 use 16 B per 4 × 4 block. Each ASTC block uses 16 B. For case 07 the 6 × 6 sample occupies 32 × 22 blocks. Mips beyond the first, row alignment, platform fallback, resident memory and download size require their own measurements. See the [capture procedure](local-cases.md#compare-asset-targets).

## Draw call reduction

The [backpack story](../assets/CaseLibrary/demos/batch/backpack.html) uses the readings from a uGUI inventory in Unity 6000.7.0f1 on Metal. In this scene, hiding the twelve icons leaves five draws. Separate textures take 17 draws total and one page takes 6, both before and after using the potion. Subtracting the control isolates **12 versus 1** for the icons. Both versions kept two SetPass calls, 34 triangles and identical captured pixels. The atlas uses 786,432 bytes of RGBA32 versus 602,112 bytes for the twelve loose textures. These readings cover drawing, not frame time.

Identify the camera and pass. Check out-of-view bounds, occlusion and unused camera outputs before batching visible objects. Match pixels and interactions, then measure submission counts, memory and frame time separately.

The [course](local-cases.md#reduce-draw-calls) pairs identical viewpoints. Its [measurements](../assets/CaseLibrary/demos/batch/course/records.json) cover 37 pairs on Unity 6000.7.0f1, Metal and the Built-In Render Pipeline. Count changes below refer to the whole rendered frame.

| Case | Evidence | Decision and verification |
| --- | --- | --- |
| [46 · Frustum culling](../assets/CaseLibrary/index.html#case=46) | Unity measurement | Oversized bounds versus ordinary bounds changed 3D calls from 10 to 9 and 2D calls from 2 to 1 outside the frame. Edge counts stayed at 9 and 2. Hiding by center alone lost 46,219 pixels. The [picture story](../assets/CaseLibrary/demos/batch/scene.html) uses a new scene, where 12 trees around the camera cost 12 draws with oversized bounds and 3 with ordinary bounds. The frame was identical. |
| [47 · Occlusion culling](../assets/CaseLibrary/index.html#case=47) | Unity measurement | The baked wall reduced 13 calls to 12. Beyond the doorway both views needed 7. The moving player still hit the barrier. This legacy path does not measure GPU occlusion. In the story a wall hides 8 of 10 trees and cuts 10 draws to 2 for the same frame. |
| [48 · Camera filtering](../assets/CaseLibrary/index.html#case=48) | Unity measurement | Disabling an unconsumed map changed 8 calls to 7. An 8 m layer limit kept the nearby barrier. A 1.5 m cutoff or masking the layer removed 58,684 visible pixels while the collider still blocked travel. Reject both. The story leaves the camera of a closed map on for 12 draws or off for 6 with the same frame. A 12 m limit on 35 cm mushrooms cuts 16 draws to 5 and changes 3,529 of 686,400 pixels. |
| [49 · LOD](../assets/CaseLibrary/index.html#case=49) | Unity measurement | Force six renderers and a single proxy at the same pose. The front matched at 12 versus 7 draws. The side dropped from 14 to 9 with two changed pixels. Review seams before use. In the story a house 38 m away switches from six parts to one and changes 1,352 pixels. |
| [50 · GPU instancing](../assets/CaseLibrary/index.html#case=50) | Unity measurement | Explicit draws versus one instanced command for 24 posts changed 31 calls to 8 with 372 triangles in both views. Six posts gave 13 versus 8. One post stayed at 8. In the story 12 equal trees cost 12 draws or 1. |
| [51 · Mesh combining](../assets/CaseLibrary/index.html#case=51) | Unity measurement | Joining the eight visible fences reduced 15 calls to 8. Keeping eight submeshes left 15 calls. Joining all 24 fences kept 8 calls but raised triangles from 180 to 372 by submitting two offscreen lanes. Keep the local group. In the story a car of eight parts cuts 8 draws to 1. |
| [52 · Sprite sorting](../assets/CaseLibrary/index.html#case=52) | Unity measurement | Grouping two textures on twelve separate sprites reduced 13 calls to 3. At an intersection that order changed 3,542 pixels. Preserve the covered gem behind the barrier for 4 calls and matching pixels. In the story six plates and six apples cost 12 draws in turn or 2 in two groups. |
| [53 · Rectangular clipping](../assets/CaseLibrary/index.html#case=53) | Unity measurement | Switching from Mask to RectMask2D reduced 6 calls to 4 before and after scrolling 39 px. Three of them draw the background on both sides, so the story shows 3 against 1. Center and outside raycasts matched. Rounded corners changed 3,024 pixels. Keep the shaped mask there. |
| [54 · Shadow casters](../assets/CaseLibrary/index.html#case=54) | Unity measurement | Disabling the rail caster over empty space reduced 18 calls to 16. The platform lost 16,588 pixels under the rail and 14,917 when the rail was offscreen. Retain the caster for both receiving poses. In the story a tree and 12 mushrooms cost 13 shadow draws. Keeping only the tree costs 1 and changes 25,169 of 686,400 pixels. |
| [55 · Full-screen blit](../assets/CaseLibrary/index.html#case=55) | Unity measurement | Skipping a neutral copy and damage flash reduced 4 calls to 2. At 75% strength this lost 268,806 pixels of feedback. Skip only the idle effect after tracing all copy consumers. In the story four effects at strength 0 cost 4 full-screen draws. Disabling them costs none and keeps every pixel. |
| [56 · Tile batching](../assets/CaseLibrary/index.html#case=56) | Unity measurement | Sharing a texture across 56 tiles in Chunk mode reduced 3 calls to 2 with 48 px cells. At 50 px the same trial changed 54 pixels. Changing only Individual to Chunk saved no calls. With two pages SetPass fell from 4 to 3. In the story an island of 160 tiles costs 4 draws from four textures and 1 from one sheet. |
| [09 · Static batching](../assets/CaseLibrary/index.html#case=09) | Unity project | The same 35 static cubes already share a material. Calling `StaticBatchingUtility.Combine` changed [draw calls](../assets/CaseLibrary/projects/draws/evidence.json) from 36 to 2. SetPass stayed at 2 and triangles at 422. Both views matched. Referenced mesh memory rose from 5,912 to 103,976 B. Profile frame time separately. The [picture story](../assets/CaseLibrary/demos/batch/mesh.html) uses a new scene, where eight different props cost 8 draws apart and 1 in a static batch. |
| [10 · Canvas](../assets/CaseLibrary/index.html#case=10) | Unity project | A temporary atlas changed [texture pages](../assets/CaseLibrary/projects/canvas/evidence.json) from 24 to 1 and calls from 25 to 2. Both orientations and eight raycast targets matched. The original images remained loaded. Verify real taps, overlap order and memory in the game. |
| [11 · Sprite atlas](../assets/CaseLibrary/index.html#case=11) | Unity project | Pack 15 shared badge images for 120 buttons. Keep 128 px for the orange edge. [Draw calls](../assets/CaseLibrary/projects/sprites/evidence.json) fell from 16 to 2 and textures from 32 to 18. The first packing added 18,252 B. The tuned build went from 4,921,513 to 4,919,645 compressed bytes. Zoom in and test the first button independently. |
| [17 · Shared tint](../assets/CaseLibrary/index.html#case=17) | Unity record + model | Two red and green sprites shared one material through SpriteRenderer.color. Retiring the red sprite preserved the green sprite’s binding. Per-renderer clone counts are a reference model. Measure actual draw calls and memory with the receiving shader. In the [story](../assets/CaseLibrary/demos/batch/sprites.html) eight balloons cost 8 draws with their own materials and 1 with a shared material and the sprite color. |
| [23 · Combined passes](../assets/CaseLibrary/index.html#case=23) | Unity record + model | Combine additive core and ring passes for eight impacts. Submissions went from 16 to 8. Check the 836 overlapping pixels. The maximum R/G error was about 1.79 × 10⁻⁷ and B/A passed separate checks. Doubling to 32 versus 16 is a projection. GPU time remains unmeasured. In the [story](../assets/CaseLibrary/demos/batch/passes.html) four lamps cost 8 draws in two passes and 4 in one. One pixel differs by 1/255. |

## 2D lighting

| Case | Evidence | Decision and verification |
| --- | --- | --- |
| [02 · Fox tea house](../assets/CaseLibrary/index.html#case=02) | Unity recording | Inspect the six recorded stages in order. Establish Global Light, place Point lights on visible emitters, use normals for lit foreground and background layers, mask independent or interactive highlights, then add emission. Check nearby receivers and the moving lantern in Final. Measure overdraw in the receiving scene. |

## 3D lighting

| Case | Evidence | Decision and verification |
| --- | --- | --- |
| [01 · Vehicle](../assets/CaseLibrary/index.html#case=01) | Unity recording | Inspect static receivers and moving spheres in 12 Player clips. Isolate direct lighting, retain it for indirect GI and probe checks, then compare baked reflections and live recapture. Check emission separately. Verify the complete result before profiling on the target hardware. The older timing archive used another rig. |

## Code Optimization

Start with the [measured cases](../assets/CaseLibrary/demos/code/costs.html). The [replay](https://github.com/qinbatista/qin-unity-skills/blob/master/examples/code-costs/README.md) runs both sides of all seven rows. Cases 12–16 compare writes, creations, allocation events and visits over identical inputs. Inspect cold starts separately.

| Case | Evidence | Decision and verification |
| --- | --- | --- |
| [12 · HUD refresh](../assets/CaseLibrary/index.html#case=12) | Unity record + model | An initial ammo sync at 7 and one change to 6 caused 2 writes versus 60 polling writes. Setting 6 again caused none. Reattaching at 5 and switching to a new source at 12 brought the cumulative total to 4. Ignore stale events. Compute other frequencies as one initial write plus changes. |
| [13 · Projectile pool](../assets/CaseLibrary/index.html#case=13) | Unity record + model | Eight bursts of two hits needed 16 transient creations or 2 prewarmed objects. Four- and eight-shot scenarios assume full returns between bursts. Test exhaustion and stale callbacks if bursts overlap. |
| [14 · Result buffer](../assets/CaseLibrary/index.html#case=14) | Unity measurement | Across 64 filters, the temporary list produced 128 main-thread GC.Alloc events and warm reuse produced 0. Both checksums were 1,658. One cold filter allocated once against an idle control of 0. Compare those runs separately. Measure bytes and time independently. |
| [15 · Active set](../assets/CaseLibrary/index.html#case=15) | Unity record + model | Visit active actors in stable order. Across 16 updates, visits fell from 2,048 to 45 with matching positions and order. At full occupancy the model predicts 2,048 visits either way. |
| [16 · Diagnostics](../assets/CaseLibrary/index.html#case=16) | Unity record + model | Check the flag before formatting. Disabled calls fell from 128 to 0. The test verified one enabled message. The full enabled call count is projected. |

<a id="content-delivery"></a>

## Resource loading

Compare the same map in a local bundle, a remote bundle and the disk cache. Use the [Addressables guide](local-cases.md#check-addressables-in-a-player) to identify the last owner. Track transfers, time to load, texture allocation and process footprint separately.

**Crystal Vault on iPhone Air.** The [45 measured visits](../assets/CaseLibrary/demos/assets/vault.json) used iOS 27.3, Unity 6000.7.0f1, Addressables 4.2.0 and an IL2CPP Release Player. A Mac served one LZ4 bundle over a private LAN. Each route ran three times in each of three launches. All visits collected three relics. A separate launch supplied the [game frame](../assets/CaseLibrary/demos/assets/vault-player.webp).

The 2048 × 2048 RGBA32 map used 16.125 MiB of Metal allocation in all four paths. Median load time was 133.3 ms locally, 216.7 ms with a direct fetch and 150.0 ms after either a lobby download or a disk revisit. Preloading took an additional 147.9 ms in the lobby. Each of the 18 uncached responses carried 165,936 B. A disk revisit transferred zero bytes. Holding a live reference brought the median same-key read on that route to 0.062 ms. The local 1024 variant used 4.031 MiB and loaded in 83.3 ms. Check image quality independently.

One of two handles kept the texture resident. The last release retired both the texture and bundle in all 45 visits. The process can retain allocations. Read the footprint samples independently of the texture's Metal allocation. LAN measurements establish no public CDN latency.

**Local prefab on Mac.** The [record](../assets/CaseLibrary/demos/assets/addressables.json) covers a game copy with three original pickups supplied by one local prefab. Unity 6000.7.0f1, Addressables 4.2.0, Apple M3 Max, macOS 27.3, Mono Player and Metal. The original game used direct scene references. These measurements compare states inside the Addressables path. They do not show that converting the original scene made it faster.

| Case | Evidence | Decision and verification |
| --- | --- | --- |
| [18 · Local, remote and retained loads](../assets/CaseLibrary/index.html#case=18) | Unity measurement | For the phone map see the five routes above. Across 27 desktop prefab pairs, the local read after bundle unload took 69.0662 ms at the median and a same-key read with a retained handle took 0.0179 ms. Cloning two inactive instances took 0.0686 ms and activating both took 0.013 ms. Background work varied. Unloaded reads spanned 9.7529–489.0088 ms. |
| [19 · Handle ownership](../assets/CaseLibrary/index.html#case=19) | Unity assertion | Two independent instance handles fell to one, then zero. B kept its sprite and light after A closed. The target bundle left the loaded set after B closed. Check memory with a separate measurement. |
| [20 · Late callbacks](../assets/CaseLibrary/index.html#case=20) | Unity assertion | Request 2 returned before 1. The stale instance was released once and its replacement survived. The failed handle was released. A corrected key succeeded. The alternate callback order is illustrative. |
| [21 · Optional dependencies](../assets/CaseLibrary/index.html#case=21) | Unity measurement | The direct directory brought in the target bundle. The key-only directory did not. On both visits selection changed the loaded target count from 0 to 1 and release returned it to 0 while the directory stayed live. The build-time dependency did not change. |
| [39 · First use](../assets/CaseLibrary/index.html#case=39) | WebGL capture | Disk ZIP size was 4,562,131 B. Runtime bodies totaled 4,543,714 B. HTML and loader brought first view to 4,601,287 B. The enhanced route added 269 B for configuration and 4,333 B for a bundle, reaching 4,605,889 B. Both slow-link cold runs used resident effects and added zero on first action. |
| [40 · Data saver](../assets/CaseLibrary/index.html#case=40) | Synthetic | Choosing one compatible tier takes 900 B versus the 1,200 B original. Fetching both costs 1,950 B with the shared shell. Inspect real requests for duplicate payloads. |

Internal release checks compare texture dimensions and animation key times before accepting byte savings. Reject incomplete or corrupt downloads even when the length matches. Discard failed data before retrying and launch only once. Run the [content checks](../scripts/web_content.py) and [delivery checks](../scripts/webgl_checks.py) outside the gallery.

The desktop test used nine pairs in each of three launches. Scripted inputs collected all pickups on steps 68, 199 and 318, docked on step 409 and reset the 40-second timer. The original, shared and restarted paths agreed on completion. At 1440 × 810, the largest observed color delta across matched initial and restart frames was 4/255. The separate iOS Simulator run verified behavior only. The Editor fixture's 0.468 ms value covers two clones together and does not enter the Player series.

## Effect reuse

Start with [Shader and VFX code](local-cases.md#simplify-shader-and-vfx-code). Use an existing draw or gameplay event when it covers the effect. The following records check separate fixtures. Preserve hit positions, expiry and overlap before comparing costs.

| Case | Evidence | Decision and verification |
| --- | --- | --- |
| [24 · Shared impacts](../assets/CaseLibrary/index.html#case=24) | Unity measurement | One VFX Graph host kept three distinct hit points. As the camera panned right, the blue impact appeared on the left. Visible blue coverage changed from 160 to 240 pixels, then to 0 on retirement. These counters establish visibility. |
| [25 · World-space bursts](../assets/CaseLibrary/index.html#case=25) | Unity record + model | Emit red at X = −1, move the host to X = 4, then emit green at X = +1 in world space. Verify both positions. The checks observed two particles, then zero after expiry and one after a new burst. Treat displayed counts as a behavior walkthrough. |
| [32 · Water resources](../assets/CaseLibrary/index.html#case=32) | Unity measurement | Across four casts, solver owners, film textures and particle buffers each fell from four identities to one. Idle solver steps stayed at zero. Release after the last consumer and test peer retirement. |

## Game Physics

Push a crate onto a lift, collect settled coins or fire into a rack of enemies. Compare contacts before changing the solver. The game and the measured workload have separate counts.

The [player](../assets/CaseLibrary/demos/physics.js) interpolates Unity 6000.7 positions sampled every four fixed steps for the lift, coin drop, three shots per 3D solver and three marble setups. The browser draws the scenery and resolves the pickup animation. The archery cases replay the crossing pair and box geometry from SimulationCases. The table reports the full query.

| Case | Evidence | Decision and verification |
| --- | --- | --- |
| [30 · Body type](../assets/CaseLibrary/index.html#case=30) | Unity assertion | Of 24 Dynamic bodies, keep zero for fixed terrain, one for a pushable and zero for a scripted Kinematic lift. Verify overlap, impulse response and the lift position. The GameObject Static checkbox does not choose a body type. |
| [28 · Settled drops](../assets/CaseLibrary/index.html#case=28) | Unity measurement | At 1,024 drops the M3 Max Editor took 55.248 µs per step with sleep, 65.269 with Static and 24.454 with simulation off and a grid. This includes one lookup. At 24 drops scanning took 0.399 vs 0.403 µs for the grid. In the behavior check, 24 sleeping or Static drops stayed queryable, disabling simulation left zero, two attempts awarded once and all 24 fell after reuse. |
| [26 · 3D ECS Physics](../assets/CaseLibrary/index.html#case=26) | Unity measurement | Compare Rigidbody and Unity Physics at fixed scale. On the M4 Editor, 1,000 moving balls took 0.7 vs 0.8 ms per step and 5,000 took 4.7 vs 2.3. The single-threaded WebGL Player reversed this through 10,000 (20.5 vs 23.2) and gained only at 20,000 (53.9 vs 49.0). Switch the table to the target. Keep Rigidbody when ECS costs more. Check contact response on the target. |
| [27 · PhysicsCore2D](../assets/CaseLibrary/index.html#case=27) | Unity measurement | Compare Rigidbody2D and PhysicsCore2D in separate worlds. At 5,000 moving bodies the M4 Editor recorded 6.6 vs 0.75 ms per step and the single-threaded WebGL Player 9.1 vs 1.5. Both self-contained game worlds kept ten marbles in bounds. With a Rigidbody2D floor and PhysicsCore2D marbles, seven fell through before the recording ended. |
| [31 · Swept grid](../assets/CaseLibrary/index.html#case=31) | Unity measurement | Two objects moved and 51 stayed still. Swept cells reduced 1,378 possible pairs to 70 candidates. Both exact tests confirmed the same 68 pairs. Check crossings and dense cells against the full reference set. |
| [29 · Depth alignment](../assets/CaseLibrary/index.html#case=29) | Unity assertion | The ray from X = −2 to 2 hit the test box at fraction 0.25 when Z = 0. The same XY path missed at Z = 0.5. Recheck actual depth and thickness for the receiving level. |

The [fixed-step timings](../../unity-code-skill/references/many-object-physics.md#measured-costs) use four recorded workloads without drawing, on the Editor and on the WebGL Player. The [native checks](../../unity-code-skill/references/many-object-physics.md#game-physics) cover roles, settled drops and 64 pairs per solver. [Settled pickup costs](../../unity-code-skill/references/many-object-physics.md#settled-pickup-cost) use their own clock samples and exclude transitions and index construction. Use SimulationCases for the grid and ray checks.

## Build size

Compare first-load response bodies with the same visible result. Verify individual file growth even when the total decreases.

| Case | Evidence | Decision and verification |
| --- | --- | --- |
| [33 · Minimum build](../assets/CaseLibrary/index.html#case=33) | WebGL capture | Unity 6.7 first-load response bytes for Built-in versus URP were 2,178,782 versus 3,270,307 for a clear, 2,179,850 versus 3,270,601 for one mesh, and 3,127,560 versus 3,777,639 for Canvas. Match the required output before comparing pipelines. |
| [34 · Editor version](../assets/CaseLibrary/index.html#case=34) | WebGL capture | On the one-mesh sample, Unity 6.3 to 6.7 changed Built-in from 2,079,030 to 2,179,850 B and URP from 4,716,879 to 3,270,601 B. Available settings also changed. Rerun the same scene before upgrading. |
| [35 · Individual switches](../assets/CaseLibrary/index.html#case=35) | WebGL capture | In separate Unity 6.7 URP pairs, removing unused post-processing variants saved 1,366,751 B. MaxLTO saved 92,951 B, a single-pass material saved 2,228 B and variant filtering saved 18,004 B. Explicit exceptions added 349 B. Never sum independent experiments. Repeat small differences and verify all required paths. |
| [42 · Per-file budget](../assets/CaseLibrary/index.html#case=42) | Synthetic | The candidate falls from 1,500 to 1,440 B. At a cap of 1,439 B the total fails. At 1,440 B it fits, but strict acceptance still blocks the unexplained 10 B Wasm increase. Supply a matching explanation and recheck the cap. |

## Game startup

Separate the first usable Camp from the first playable River action. Run login alongside Camp preparation. Gate only the operations that need server data. Check the [entry rules](local-cases.md#plan-game-startup) in a target Player.

| Case | Evidence | Decision and verification |
| --- | --- | --- |
| [57 · Online entry](../assets/CaseLibrary/index.html#case=57) | Formula | In Gold Panner, delay authentication while opening the local inventory. After binding, overlap coin and progress restoration. Try online-only admission, a timeout, a changed player and conflicting saves. |
| [58 · Content plan](../assets/CaseLibrary/index.html#case=58) | Formula | The current groups are local. For the proposed remote split, keep Camp installed, fetch only the selected river delta and defer unvisited content. Test a warm hit, metered consent and a damaged bundle. |
| [59 · Scene preload](../assets/CaseLibrary/index.html#case=59) | Formula | Prepare dependencies on selection. Confirm one accepted departure and try the first pan only after River input is bound. Check cancellation, denied entry and one failed load. |

The offline games illustrate scheduling with synthetic durations. They do not call a live provider or benchmark a device.

## WebGL startup

Control build, network, CPU and cache state. Measure first visibility and input acceptance as separate events. Each condition has one browser capture.

| Case | Evidence | Decision and verification |
| --- | --- | --- |
| [36 · Network](../assets/CaseLibrary/index.html#case=36) | WebGL capture | Hold the build and CPU fixed. Wi-Fi versus 3G first view took 2,522 versus 32,327 ms at normal CPU and 3,278 versus 33,327 ms with 4× throttling. Inspect first-load bytes and request ordering. |
| [37 · CPU](../assets/CaseLibrary/index.html#case=37) | WebGL capture | Hold the network fixed. With a 180 ms mouse hold and 4× CPU throttling, time to game.started changed from 222 to 362 ms on Wi-Fi and from 213 to 291 ms on 3G. Measure settlement separately. |
| [38 · Revisit](../assets/CaseLibrary/index.html#case=38) | WebGL capture | Warm first view took 460 and 879 ms on Wi-Fi and 907 and 1,390 ms on 3G at normal and throttled CPU respectively. The three compressed runtime files transferred zero bytes on revisit. The 3G route still fetched a 269 B profile with 569 B transferred including overhead. |

## fps reduce

Identify dropped frames in the real game first. Compare allocation bursts and GC pauses with frame times and check retained objects after repeated cleanup. Check the actual display cadence and rate owner. Compare the same action and build with only one variable changed. [Capture tools and optional policy](../../unity-testing-skill/references/fps-reduce.md#reuse-a-verified-response) are available offline in the gallery.

[Collect the game trace and verify suspected leaks](../../unity-testing-skill/references/fps-reduce.md#diagnose-frame-drops).

| Case | Evidence | Decision and verification |
| --- | --- | --- |
| [60 · Unassigned target](../assets/CaseLibrary/index.html#case=60) | Unity measurement | In the isolated iPhone Air receiver, disabling the stock controller restored the default target. The same 300 grains and 12 gems ran at 29.99 Update calls/s. Restoring that controller brought the sample to 59.98. Check the rate owner before tuning physics. |
| [61 · Heat and workload](../assets/CaseLibrary/index.html#case=61) | Unity measurement | The historical iPhone 13 mini game runs and the new iPhone Air test use different solvers. Compare 488 and 300 grains within the Air sample. Lower simulation cost alone does not establish smoother cadence or lower temperature. |
| [22 · Slow samples](../assets/CaseLibrary/index.html#case=22) | Unity measurement | Across 128 inventory sums, the active range covered all 4,096 slots every eighth tick and four on the others. The full and active scans visited 524,288 and 65,984 entries. P95 was 4.0 and 2.8 μs. Maxima of 8.1 and 3.6 μs occurred on different ticks. A zero median fell below timer resolution. Check frame timing separately. |
| [45 · Overload signal](../assets/CaseLibrary/index.html#case=45) | Formula | Compute 1,000 / target FPS × 1.2. The thresholds for 30, 60 and 120 FPS are 40, 20 and 10 ms. Adjust three consecutive one-second shares independently. A share below 50% breaks the streak. Exercise 49%, 50% and 51% above the threshold. Equality in duration never counts as slow. Verify thermal and memory signals on device before changing quality. |

### Interpret the two devices

- Gold Panner on iPhone 13 mini, iOS 27.2, Debug, 60 FPS, PhysicsCore2D, three workers, 12 other dynamic bodies, power saving off. Two six-minute rotations at 300 grains stayed nominal with 8 of 43,198 intervals at least 25 ms. A 325-grain run reached fair at 196 s. Both 350-grain runs reached fair at 275–334 s. An extended 488-grain run reached serious at 306 s. These are historical observations under different starting conditions. Do not infer a universal count or time limit.
- The [iPhone Air trace](../assets/CaseLibrary/demos/triage/pan.js) comes from an isolated Unity 6000.7.0f1 IL2CPP Player on iOS 27.3, with one Physics2D step per Update. Three independent launches reproduced the rate change. [Download all three numeric exports](../assets/CaseLibrary/demos/triage/iPhoneAir.zip). The chart for the first launch compares two windows of 120 frames plus three matched pairs of 300 frames each, after 60 warmup steps per window. The step P95 moved from 5.23 to 3.93 ms. The two 900-frame samples each averaged 59.98 Updates/s. Counts over 20 ms were zero and one respectively. The device stayed nominal. The smaller load trades away grains. Recheck rewards, input and thermal state over long sessions before adoption.

## Recheck the evidence

Use the [catalog](../assets/CaseLibrary/catalog.js) for the stable ID, local path and source. The review list records personal decisions. Keep the pass criteria and observed data in this guide.

- For cases 02–11, compare the pinned Qin Optimization folder with the packaged image, clip or JSON. The [3D recordings](local-cases.md#compare-lighting-in-case-01) and [2D walkthrough](local-cases.md#explore-the-sprite-maps-in-case-02) have separate owners.
- For cases 12–31, read the named test and observations in the local rule page. The [Unity verification records](https://github.com/qinbatista/qin-optimization-skill/blob/8a7058a58c1b0c46af51af2e542746ad20944c03/examples/performance-cases/Verification.json) identify Editor 6000.6.7f1. Case 32 uses [water resource identities](https://github.com/qinbatista/qin-optimization-skill/blob/8a7058a58c1b0c46af51af2e542746ad20944c03/examples/performance-cases/WaterReuse.json).
- For cases 33–39, compare the [build pairs](https://github.com/qinbatista/qin-optimization-skill/blob/8a7058a58c1b0c46af51af2e542746ad20944c03/examples/webgl-floor/README.md) and [browser runs](https://github.com/qinbatista/qin-optimization-skill/blob/8a7058a58c1b0c46af51af2e542746ad20944c03/examples/webgl-delivery/README.md). Each browser condition has one recorded run. Repeat on the target before claiming a gain.
- For cases 40–45, verify the inputs, boundary conditions and rejection paths. Attach a separate capture if a game needs a measured performance claim.
