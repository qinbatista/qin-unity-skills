# Optimization case evidence

[Open the gallery](../assets/CaseLibrary/index.html) or [review cases by module](../assets/CaseLibrary/review.html). Each case link below opens its original local comparison. Use the directory in the gallery for the exact repository, source path and project revision.

Start with the largest visible use of an asset, its motion, transparency, sampling and target hardware. Keep composition, input, timing and output constant during a comparison. Report the unit measured. A smaller first mip, fewer submissions and a shorter frame time answer different questions.

| Evidence | Cases | What the page can establish |
| --- | --- | --- |
| Unity recording | 2 | Two independent lighting projects show which surfaces respond. The film establishes the visual result. |
| Unity project | 9 | A pinned project supplies before and after captures, source and measurements for a specific scene. |
| Unity measurement | 6 | The demo reads a captured counter, timing, resource identity or pixel observation. |
| Unity record + model | 11 | A recorded test supports the example. Alternate inputs or reference counts are calculated on the page. |
| Unity assertion | 4 | A test checked a behavior. It recorded no performance counters. |
| WebGL capture | 7 | The recorded build and browser conditions determine the figures. |
| Synthetic | 3 | Constructed inputs demonstrate an acceptance rule. |
| Formula | 3 | The output follows the inputs and assumptions. No benchmark backs the estimate. |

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

## Rendering and batching

| Case | Evidence | Decision and verification |
| --- | --- | --- |
| [09 · Static batching](../assets/CaseLibrary/index.html#case=09) | Unity project | Batch stationary meshes sharing a material. [Draw calls](../assets/CaseLibrary/projects/draws/evidence.json) fell from 36 to 2 per frame. SetPass stayed at 2 and triangles at 422. Both views matched. Referenced mesh memory rose from 5,912 to 103,976 B. Check the memory budget and frame time together. |
| [10 · Canvas](../assets/CaseLibrary/index.html#case=10) | Unity project | Group icons by visibility and material without changing UI order. [Texture pages](../assets/CaseLibrary/projects/canvas/evidence.json) fell from 24 to 1 and calls from 25 to 2. Both orientations and eight hit targets matched. Check the temporary atlas footprint and overlapping UI. |
| [11 · Sprite atlas](../assets/CaseLibrary/index.html#case=11) | Unity project | Pack the 15 badges that appear together. Keep 128 px for the fine orange edge. [Draw calls](../assets/CaseLibrary/projects/sprites/evidence.json) fell from 16 to 2, textures from 32 to 18 and compressed bytes from 4,921,513 to 4,919,645. The first packing attempt added 18,252 B. |
| [17 · Shared tint](../assets/CaseLibrary/index.html#case=17) | Unity record + model | Two independently tinted sprites shared one material. Removing one preserved the other. The one-clone-per-sprite baseline is modeled. Check batching for the actual shader. |
| [23 · Combined passes](../assets/CaseLibrary/index.html#case=23) | Unity record + model | Eight objects submitted 16 draws in two passes and 8 when combined. Compare the 836 overlapping pixels. Doubling the count to 32 versus 16 is a projection. GPU duration was unmeasured. |

## 2D lighting

| Case | Evidence | Decision and verification |
| --- | --- | --- |
| [02 · Fox tea house](../assets/CaseLibrary/index.html#case=02) | Unity recording | Inspect the six recorded stages in order. Establish Global Light, place Point lights on visible emitters, use normals for lit foreground and background layers, mask independent or interactive highlights, then add emission. Check nearby receivers and the moving lantern in Final. Measure overdraw in the receiving scene. |

## 3D lighting

| Case | Evidence | Decision and verification |
| --- | --- | --- |
| [01 · Vehicle](../assets/CaseLibrary/index.html#case=01) | Unity recording | Inspect static receivers and moving spheres in 12 Player clips. Isolate direct lighting, retain it for indirect GI and probe checks, then compare baked reflections and live recapture. Check emission separately. Verify the complete result before profiling on the target hardware. The older timing archive used another rig. |

## Scripts and memory

| Case | Evidence | Decision and verification |
| --- | --- | --- |
| [12 · HUD refresh](../assets/CaseLibrary/index.html#case=12) | Unity record + model | Write on health changes and resync on attachment. Over 60 visible frames, writes fell from 60 to 2, or 4 with two attachments. Other change frequencies use the slider model. |
| [13 · Projectile pool](../assets/CaseLibrary/index.html#case=13) | Unity record + model | Eight bursts of two hits needed 16 transient creations or 2 prewarmed objects. Four- and eight-shot scenarios assume full returns between bursts. Test exhaustion and stale callbacks if bursts overlap. |
| [14 · Result buffer](../assets/CaseLibrary/index.html#case=14) | Unity measurement | Reuse a preallocated buffer. Across 64 filters, main-thread GC.Alloc events fell from 128 to 0. Cold growth still caused one event. Checksum 1,658 matched. Measure bytes separately. |
| [15 · Active set](../assets/CaseLibrary/index.html#case=15) | Unity record + model | Visit active actors in stable order. Across 16 updates, visits fell from 2,048 to 45 with matching positions and order. At full occupancy the model predicts 2,048 visits either way. |
| [16 · Diagnostics](../assets/CaseLibrary/index.html#case=16) | Unity record + model | Check the flag before formatting. Disabled calls fell from 128 to 0. The test verified one enabled message. The full enabled call count is projected. |

## Resource loading

| Case | Evidence | Decision and verification |
| --- | --- | --- |
| [18 · Cold and warm reads](../assets/CaseLibrary/index.html#case=18) | Unity measurement | In Editor Play Mode, cold load took 100.958 ms, warm read 0.379 ms, cloning 0.468 ms and activation 0.062 ms. Time these phases separately on device before deciding what to preload. |
| [19 · Handle ownership](../assets/CaseLibrary/index.html#case=19) | Unity record + model | Give each instantiated peer its own release path. Two retirements leave one live peer then zero. Check the surviving instance after the first release and verify idle cleanup. |
| [20 · Late callbacks](../assets/CaseLibrary/index.html#case=20) | Unity record + model | Match callbacks to the live request. A stale result was released once, its replacement stayed active and a missing key could be retried after catalog registration. The diagram counts retained instances. |
| [21 · Optional dependencies](../assets/CaseLibrary/index.html#case=21) | Unity record + model | Load a thin catalog and selected prefab. First and repeat visits left the optional bundle unloaded. Loading one bundle on explicit demand is modeled. Inspect the real dependency graph. |

## Effect reuse

| Case | Evidence | Decision and verification |
| --- | --- | --- |
| [24 · Shared impacts](../assets/CaseLibrary/index.html#case=24) | Unity measurement | One Metal VFX host displayed independent hits. Blue coverage changed from 160 to 240 pixels as the camera panned and dropped to zero at retirement. This tests visibility and cleanup. |
| [25 · World-space bursts](../assets/CaseLibrary/index.html#case=25) | Unity record + model | Keep old particles in world space when moving the emitter. Two colored positions survived movement, both expired and a new burst succeeded. Check object-relative effects separately. |
| [32 · Water resources](../assets/CaseLibrary/index.html#case=32) | Unity measurement | Across four casts, solver owners, film textures and particle buffers each fell from four identities to one. Idle solver steps stayed at zero. Release after the last consumer and test peer retirement. |

## Actors and collision

| Case | Evidence | Decision and verification |
| --- | --- | --- |
| [26 · Chunk updates](../assets/CaseLibrary/index.html#case=26) | Unity record + model | Group 3,000 actors into 24 chunks. Two follower ticks used two player snapshots. The 6,000 individual reads are a modeled baseline. Verify positions against the scalar path. |
| [27 · Physics world](../assets/CaseLibrary/index.html#case=27) | Unity assertion | Query the world that owns the collider. A matching world finds the target and an isolated world misses it. Check the component and low-level paths independently. |
| [28 · Pickup ownership](../assets/CaseLibrary/index.html#case=28) | Unity assertion | Allow one winner for a contested pickup. Cancel a missing target and reject the prior generation after reuse. Check one credit per successful pickup. |
| [29 · Depth alignment](../assets/CaseLibrary/index.html#case=29) | Unity assertion | The ray from X = −2 to 2 hit the test box at fraction 0.25 when Z = 0. The same XY path missed at Z = 0.5. Recheck actual depth and thickness for the receiving level. |
| [30 · Independent actors](../assets/CaseLibrary/index.html#case=30) | Unity assertion | Move the selected actor while preserving its peer's transform and presentation. Moving their parent affects both. Keep group transforms for group actions. |
| [31 · Swept grid](../assets/CaseLibrary/index.html#case=31) | Unity measurement | For 53 moving objects, the grid reduced 1,378 possible pairs to 70 candidates. All 68 confirmed hits matched the full scan. Check fast crossings and dense cells. |

## Build size

| Case | Evidence | Decision and verification |
| --- | --- | --- |
| [33 · Minimum build](../assets/CaseLibrary/index.html#case=33) | WebGL capture | Unity 6.7 first-load response bytes for Built-in versus URP were 2,178,782 versus 3,270,307 for a clear, 2,179,850 versus 3,270,601 for one mesh, and 3,127,560 versus 3,777,639 for Canvas. Match the required output before comparing pipelines. |
| [34 · Editor version](../assets/CaseLibrary/index.html#case=34) | WebGL capture | On the one-mesh sample, Unity 6.3 to 6.7 changed Built-in from 2,079,030 to 2,179,850 B and URP from 4,716,879 to 3,270,601 B. Available settings also changed. Rerun the same scene before upgrading. |
| [35 · Individual switches](../assets/CaseLibrary/index.html#case=35) | WebGL capture | The five separate URP comparisons changed download bytes by −1,366,751 for post-processing, −92,951 for LTO, −2,228 for material replacement, −18,004 for variants and +349 for safety settings. Compare each pair independently. Preserve required features and safety checks. |
| [42 · Per-file budget](../assets/CaseLibrary/index.html#case=42) | Synthetic | A 1,500 B package falls to 1,440 B while Wasm grows by 10 B. Apply the total cap and each required file limit before accepting. |

## WebGL startup

| Case | Evidence | Decision and verification |
| --- | --- | --- |
| [36 · Network](../assets/CaseLibrary/index.html#case=36) | WebGL capture | Hold the build and CPU fixed. Wi-Fi versus 3G first view took 2,522 versus 32,327 ms at normal CPU and 3,278 versus 33,327 ms with 4× throttling. Inspect first-load bytes and request ordering. |
| [37 · CPU](../assets/CaseLibrary/index.html#case=37) | WebGL capture | Keep the network fixed. At 4× CPU throttling, click acceptance changed from 222 to 362 ms on Wi-Fi and 213 to 291 ms on 3G. Inspect main-thread work before changing transport. |
| [38 · Revisit](../assets/CaseLibrary/index.html#case=38) | WebGL capture | Warm first view took 460 and 879 ms on Wi-Fi and 907 and 1,390 ms on 3G at normal and throttled CPU respectively. Only the three compressed runtime files transferred zero bytes on revisit. Initialization remained. |

## Content delivery

| Case | Evidence | Decision and verification |
| --- | --- | --- |
| [39 · First use](../assets/CaseLibrary/index.html#case=39) | WebGL capture | The ZIP was 4,562,131 B. Three runtime bodies totaled 4,543,714 B. HTML and loader brought first view to 4,601,287 B. First use added 269 B of configuration and a 4,333 B dependency for 4,605,889 B. Compare equivalent request scopes. |
| [40 · Data saver](../assets/CaseLibrary/index.html#case=40) | Synthetic | Choosing one compatible tier takes 900 B versus the 1,200 B original. Fetching both costs 1,950 B with the shared shell. Inspect real requests for duplicate payloads. |
| [41 · Content parity](../assets/CaseLibrary/index.html#case=41) | Synthetic | A 900 B source can pass content checks at 800 B. Reject the 700 B variant if texture dimensions or animation keys changed without approval. |
| [43 · Interrupted download](../assets/CaseLibrary/index.html#case=43) | Formula | Reject a 600 B response when expecting 1,000 B. On retry require matching length and content integrity before launch. A corrupt 1,000 B response must still fail. Exercise actual server and browser behavior separately. |

## Frame pacing

| Case | Evidence | Decision and verification |
| --- | --- | --- |
| [22 · Slow samples](../assets/CaseLibrary/index.html#case=22) | Unity measurement | Across 128 matching outputs, active-range scanning reduced visits from 524,288 to 65,984. Target-operation P95 went from 4.0 to 2.8 μs and maxima from 8.1 to 3.6 μs. A zero median fell below timer resolution. Check full frame times separately. |
| [45 · Overload signal](../assets/CaseLibrary/index.html#case=45) | Formula | Compute 1,000 / target FPS × 1.2. The thresholds for 30, 60 and 120 FPS are 40, 20 and 10 ms. Simulate three consecutive one-second windows with at least half the frames strictly over threshold. Verify thermal and memory signals on device before changing quality. |

## Recheck the evidence

Use the [catalog](../assets/CaseLibrary/catalog.js) for the stable ID, local path and source. The review list records personal decisions. Keep the pass criteria and observed data in this guide.

- For independent projects, inspect the pinned repository and the packaged image, clip or JSON. The [3D recordings](local-cases.md#compare-lighting-in-case-01) and [2D walkthrough](local-cases.md#explore-the-sprite-maps-in-case-02) have separate owners.
- For cases 12–31, read the named test and observations in the local rule page. The [Unity verification records](https://github.com/qinbatista/qin-optimization-skill/blob/8a7058a58c1b0c46af51af2e542746ad20944c03/examples/performance-cases/Verification.json) identify Editor 6000.6.7f1. Case 32 uses [water resource identities](https://github.com/qinbatista/qin-optimization-skill/blob/8a7058a58c1b0c46af51af2e542746ad20944c03/examples/performance-cases/WaterReuse.json).
- For cases 33–39, compare the [build pairs](https://github.com/qinbatista/qin-optimization-skill/blob/8a7058a58c1b0c46af51af2e542746ad20944c03/examples/webgl-floor/README.md) and [browser runs](https://github.com/qinbatista/qin-optimization-skill/blob/8a7058a58c1b0c46af51af2e542746ad20944c03/examples/webgl-delivery/README.md). Each browser condition has one recorded run. Repeat on the target before claiming a gain.
- For cases 40–45, verify the inputs, boundary conditions and rejection paths. Attach a separate capture if a game needs a measured performance claim.
