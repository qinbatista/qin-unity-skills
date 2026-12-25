# The lantern courier

![A fox at a woodland tea shop under turquoise and amber lamps](Final.jpg)

The reopened Unity scene uses two independent sprites and one contact shadow. The courier's light follows its paw. Look at the stones under the lantern, the wood grain beside the door and the unlit fur on the tail.

| [Base Map](../../unity-shader-skill/assets/LightingLab/BaseMap.jpg) | [Global Light 2D](Global.jpg) |
| --- | --- |
| ![Diffuse art and character](../../unity-shader-skill/assets/LightingLab/BaseMap.jpg) | ![Cool ambient light](Global.jpg) |
| [Point lights and HDR, Bloom off](Light2D.jpg) | [Final, Bloom on](Final.jpg) |
| ![Direct light with neutral tonemapping](Light2D.jpg) | ![Bloom around the lamps and window](Final.jpg) |

## 2D Lighting Lab

Open the scene in your [installed Skill](../../unity-shader-skill/references/lighting-lab.md#use-the-skill-in-codex). In Point Light drag vertically on the fox for intensity or on the surrounding scene for radius. Drag horizontally for comparison. Select Final to watch the recorded lantern swing and lightning. Drag again to return to your settings. [Build the scene and maps](../../unity-shader-skill/references/lighting-lab.md).

### Carried Point Light 2D

After the reveal, compare the same four seconds of [the swing](../../unity-shader-skill/assets/LightingLab/preview/point.mp4). Compare the face and road with the distant door. [Follow the lamp](../../unity-shader-skill/references/lighting-lab.md#follow-the-carried-point-light) before enabling the maps.

| Light Off | Light On |
| --- | --- |
| ![Fixed moonlight](../../unity-shader-skill/assets/LightingLab/preview/plates/base.webp) | ![One point at the wick](../../unity-shader-skill/assets/LightingLab/preview/plates/point.webp) |

### Review both lighting layers

![The courier and tea house lit during the strike](LayerFinal.jpg)

Run [OptimizeLantern](../../.agents/skills/testing-skill/tests/Editor/CommonShaderOptimization.cs) with `replay_common_shader.py --optimize-lighting` in a fresh [tagged workspace](../../.agents/skills/testing-skill/references/test-cases.md). It uses the [original artwork](#original-artwork) and the [game lighting workflow](../../unity-shader-skill/references/common-shader-2d.md#add-2d-lighting). The courier and carried lantern receive light on Front. The shop receives light on Background. Keep the contact shadow unmasked.

| Far | Near |
| --- | --- |
| ![Lantern away from the fox](LayerFar.jpg) | ![Lantern lighting the fox at the paw](LayerNear.jpg) |

In Unity 6000.7.0f1 with URP 17.7 on macOS, the Point stage had one active point. Final also enabled the bell, window and door lamp. The [scene audit](../../unity-shader-skill/assets/Editor/QinLight2DAudit.cs) found three missing normal bindings and two missing independent masks at Point. All five checks cleared with the maps active.

| Isolated change at the same camera pose | Measured response in the sampled regions |
| --- | --- |
| Flatten one normal at a time | 24,414 changed pixels on the fox and 76,817 at the shop |
| Flash the R channel with the visible bolt hidden | 10,446 on the fox, 206 at the bell and zero on the sheltered shelf |
| Move the carried light on G, targeting Front only | 24,546 on the fox, zero on the ground and zero on the fox with Mask off |
| Disable the idle flash instead of leaving intensity at zero | Visible lights fell from 6 to 5 and distinct blend styles from 2 to 1. The resting frame was identical. The next strike restored all six lights. |

The test counts pixels with summed absolute linear RGB differences above 0.01, or 0.0001 for the full idle frame. It restores normal light targets and Bloom for Final. The counts describe this camera's visible lights and styles. Measure frame time on the target device separately.

### Separate reference rig

| **Normal · two point lights** | **Mask · lightning** | **HDR · emission** |
| --- | --- | --- |
| ![Two lights reveal relief](../../unity-shader-skill/assets/LightingLab/preview/normal-0-6.webp) | ![Upper edges of the fox and left lamp lit by lightning](../../unity-shader-skill/assets/LightingLab/preview/mask-0-4.webp) | ![The tree house and paving emit](../../unity-shader-skill/assets/LightingLab/preview/hdr-0-4.webp) |
| ![Both lights on the scene](../../unity-shader-skill/assets/LightingLab/preview/normal-1-6.webp) | ![Lightning on the scene](../../unity-shader-skill/assets/LightingLab/preview/mask-1-4.webp) | ![Emission with Bloom](../../unity-shader-skill/assets/LightingLab/preview/hdr-1-4.webp) |
| [Shop](../../unity-shader-skill/assets/LightingLab/preview/maps/TeaHouseNormal.png) · [Courier](../../unity-shader-skill/assets/LightingLab/preview/maps/CourierNormal.png) | [Lamp](../../unity-shader-skill/assets/LightingLab/preview/maps/TeaHouseMask.png) · [Courier](../../unity-shader-skill/assets/LightingLab/preview/maps/CourierMask.png) · [Bolt](../../unity-shader-skill/assets/LightingLab/preview/maps/TeaHouseBolt.png) | [Ground](../../unity-shader-skill/assets/LightingLab/preview/maps/TeaHouseGround.png) · [Shop](../../unity-shader-skill/assets/LightingLab/preview/maps/TeaHouseEmission.png) |

[LightingLab](../../.agents/skills/testing-skill/tests/Editor/CommonShaderLab.cs) isolates individual channels. The sky bolt and [masked flash](../../unity-shader-skill/assets/LightingLab/preview/storm-compare.gif) share a clock. The window, door lantern and paving emit. [RecordLantern](../../.agents/skills/testing-skill/tests/Editor/CommonShaderLantern.cs) captures the six progressive films separately.

## Reproduce the lighting

Use the [packaged Common Shader](../../unity-shader-skill/references/common-shader-2d.md#add-2d-lighting) and [native replay](../../.agents/skills/testing-skill/tests/replay_common_shader.py) in a fresh tagged graphics-enabled workspace. The [scene case](../../.agents/skills/testing-skill/tests/Editor/CommonShaderShowcase.cs) imports the two original PNGs as separate sRGB sprites. It creates the contact shadow, materials, lights, Volume and camera in the disposable Unity project. Run through the [test map](../../.agents/skills/testing-skill/references/test-cases.md) and inspect all four images before replacing these figures. The game owns its settings and assets.

The reference uses Unity 6000.7.0f1, URP 17.7, Renderer 2D, linear rendering and an orthographic 1672 × 941 view. Background pixels map one to one. The 1254 × 1254 courier spans a 285-pixel square including transparent padding, with mipmaps for the reduction. Use the same view for every comparison. The two lit images share Neutral tonemapping. Only Bloom changes.

| Source | Center in pixels from top left | Intensity | Outer radius in pixels | Normal distance in pixels |
| --- | --- | ---: | ---: | ---: |
| Global, cool dusk | Full frame | 0.42 | — | — |
| Mint glass bell | 231, 422 | 4.5 | 355 | 188 |
| Attic window | 1283, 256 | 2.45 | 462 | 225 |
| Door lantern | 1520, 398 | 5.0 | 435 | 230 |
| Counter fill | 1030, 520 | 1.34 | 385 | 220 |
| Carried lamp | 662, 693 | 4.6 | 349 | 175 |

The light radii and distances use 1000 pixels per unit. Points have Accurate normals, 12% inner radius and 0.58 falloff. The ambient and point lights use unmasked Multiply. Reserve Additive with Mask for the lightning event. Generated normals use relief 1.7 on the shop and 1.1 on the courier.

The automatic HDR pass also picks up the fox's white muzzle. The final material uses an aligned emission map derived from the glass locations and brightness in each sprite. This keeps reflected light on the muzzle while the glass emits. The shop uses emission strength 3.5 and the courier uses 5. The camera and pipeline enable HDR. Assign Renderer 2D Post Process Data and a global Volume with Bloom threshold 1.05, intensity 0.56, scatter 0.75 and high quality filtering.

The test reads linear half-float camera pixels before JPEG encoding. The path at (674, 808) gets brighter when the carried light turns on. The lamp exceeds 1 before tonemapping. The green channel just outside the left bell at (278, 427) rises with Bloom while the path stays almost unchanged. The saved scene must produce the same readings after reopening. These checks cover an Editor demonstration. Measure GPU time, overlap, light buffers and post-processing separately on each target device.

## Original artwork

[Tea house](../../unity-shader-skill/assets/LightingLab/TeaHouse.png) · [Courier with transparent background](../../unity-shader-skill/assets/LightingLab/Courier.png)

The built-in ImageGen tool produced only the two diffuse inputs. Unity renders the lighting, sprite placement, contact, emission and post-processing. The illustrations belong to this source example and stay out of the installed pack.

<details>
<summary>Tea house prompt</summary>

Create one original, polished, widescreen 16:9 full bleed raster base-color background sprite for a gorgeous 2D side-scrolling storybook adventure game. It is the passive, unlit art for a real Unity lighting demo. Wide landscape, almost front-on as if playing. A cosy whimsical woodland tea shop built into the trunk of an enormous tree on the RIGHT HALF, at forest dusk. A curved mossy shingle roof, chunky honey-oak beams with elegant hand-painted wood grain, a round-topped plank door, iron hinges and big round leaded-glass lattice window. Wood counter stacked with pottery and teacups, a very small sleeping orange cat, short stone steps, a muted red awning, teapot silhouette hanging sign with no letters. Near the door one gorgeous golden paper lantern. LEFT THIRD a separate crooked wood post holding a smaller pale turquoise bell-shaped glass lamp. Beyond it a deep cool blue-green forest valley of layered conifers and pale mist, rambling cobbles across the lower quarter, fern silhouettes and little red mushrooms framing the foreground corners. Arrange a clear walkable open space on the path just left of center for a character to be added later. Keep big readable shapes, graceful tapering contours, enticing detailed texture, painterly cel shading, crisp edges, rich teal greens and cinnamon colors, enchanting theatrical composition. Maintain a clear side view for a game level and a cinematic sense of depth. Unlit diffuse artwork under soft, even, medium-bright neutral ambient light with contact shadows. Use opaque light creamy apricot yellow only for the window panes and amber paper lantern, pale bright mint only for the left lamp core. These three small areas should be the brightest, everything else comfortably midtone. Absolutely no baked light spill, no halos, bloom, god rays, particles, sparkling stars, sun, moon or white sky. No people, no player character. No text, numbers, letters, logo, UI, frame, swatches or border. Just one continuous 2D game background.

</details>

<details>
<summary>Courier prompt</summary>

One original, charming, small 2D hand-painted side-scrolling game PLAYER SPRITE, fully isolated on real TRANSPARENT alpha. A single young adult anthropomorphic little red fox forest courier with two large ears, ivory muzzle and fluffy white-tipped tail, wearing a teal hooded travelling cloak thrown back around its shoulders, bright looping vermilion scarf swept back to the left, a small tan leather mail satchel with brass buckle, dark brown boots. It stands upright in a confident walking pose on two feet in side view facing RIGHT, one paw holds a little brass lantern out ahead to the right with opaque pale yellow glass. Clearly separate the lantern and the fox's body. Strong cute silhouette, warm cinnamon and teal palette, big expressive dark brown eye, gentle smile, crisp dark tapered contour, simple chunky graceful shapes and lovely ink and gouache cel shading with subtle painterly texture, handcrafted storybook indie RPG game art. Neutral even diffuse lighting for a Unity shader. Show the whole fox, entire scarf, tail, both boot soles and the lantern with 6% transparent breathing room all around. Square sprite, clean alpha cutout. No shadow underneath, no background, floor, environment, glowing aura or bloom, no floating debris, no border, logo, text or UI, no other pose or characters.

</details>

## Tideglass

![Same Unity tick before and after generating surface maps in Tideglass](Tideglass.jpg)

Pilot the submarine through the arches. Collect three cores before the air runs out, then enter the lock. Move with WASD or arrow keys, press Space to send a sonar pulse, L to compare both setups, N for normals, M for masks and R to restart.

[Rebuild the game](../../.agents/skills/testing-skill/tests/replay_tideglass.py) in a fresh tagged Unity workspace with the [focused test procedure](../../.agents/skills/testing-skill/references/test-cases.md). The [level and Play Mode test](../../.agents/skills/testing-skill/tests/Editor/TideglassCase.cs) use the installed [lighting tools](../../unity-shader-skill/references/common-shader-2d.md#generate-2d-normal-maps-and-mask-maps). Add `--record` to save 450 paired ticks, 90 normal-only comparisons and 90 mask-only comparisons. Each side uses the same simulation state, camera, crop and exposure.

The automatic pass finds the kinematic pilot and four scripted triggers, leaving the mapped tile floor and unlit artwork alone. It binds five unique normal textures across 22 draws and three interaction masks across five actors. The level declares six stone arches for sonar separately. They share one additional R-only mask. G controls proximity highlights. Check pickup, docking, timeout, restart, source hashes and a second bake after reload.

On Unity 6000.7.0f1 and URP 17.7, the 450-tick route recorded 1,568 visible Point Light 2D instances before idle culling and 1,015 afterward. With maps held fixed, four sampled poses matched byte for byte with culling on and off. These counts measure the renderer's light list. Use a device profiler for frame time.
