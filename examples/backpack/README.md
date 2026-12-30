# Backpack draw comparison

The [recording](../../unity-performance-skill/assets/CaseLibrary/demos/batch/backpack.mp4) behind the [gallery story](../../unity-performance-skill/assets/CaseLibrary/demos/batch/backpack.html) uses one 1440 × 810 Screen Space Camera canvas. The scene is the still from [Teahouse](../../unity-shader-skill/assets/LightingLab/preview/plates/final.webp). The board, health and quantity layers are fixed inputs. The twelve original items come from [items.png](items.png). No game project is required.

[BackpackReplay.Compare](BackpackReplay.cs) samples each item at its display size, 112 × 112, once. It binds twelve loose textures or twelve regions of the same 512 × 384 page. Both use point filtering, clamp, eight transparent pixels per atlas edge and no mips. The atlas spends 184,320 extra RGBA32 bytes on padding. This fixture holds both sets to switch between them. Do not allocate or repack icons during gameplay.

| Unity Play Mode, M4 Metal | Loose textures | Shared page |
| --- | ---: | ---: |
| Icons disabled | 5 | 5 |
| Backpack visible | 17 | 6 |
| After using one potion | 17 | 6 |
| Increment for icons | 12 | 1 |

Each state has 12 warm-up frames and [24 readings](record.json). Both clicks hit the first button, raised health from 2 to 3 and reduced stock from 2 to 1. All 38 pairs of native PNGs matched byte for byte. Numbered outlines, the diagram of the packed page, the pointer and +1 mark are film overlays. The order of the highlights illustrates grouping. This experiment does not measure elapsed time, WebGL, phone performance or other canvases.

## Reproduce

1. Allocate a [tagged workspace](../../unity-code-skill/references/unity-cli.md#unity-cli-and-recording-output-locations). Use the workspace runner with graphics for the commands below. Set REPO to the absolute checkout and RUN to the tagged working directory. Use Unity 6000.7.0f1, Node 24 with @napi-rs/canvas 1.2.1, Hiragino Sans GB and Avenir Next on macOS, and FFmpeg with x264 and WebP. Resolve Node dependencies from a temporary copy of the film script in the run.
2. From the run, stage the sample files and project under the tag, then run the test in Play Mode. Set CLI to the Unity CLI daily launcher.

~~~sh
SRC="$REPO/examples/backpack"
LAB="$REPO/unity-performance-skill/assets/DrawCallLab"
DEST="$RUN/Backpack/Assets/$UNITY_TEST_ASSET_TAG"
mkdir -p "$DEST" Backpack/Packages Backpack/ProjectSettings input
cp "$LAB/template.json" Backpack/Packages/manifest.json
cp "$LAB/Play/GateTests.asmdef" "$SRC/BackpackReplay.cs" "$DEST/"
printf 'm_EditorVersion: 6000.7.0f1\n' > Backpack/ProjectSettings/ProjectVersion.txt
cp "$SRC"/*.png input/
ffmpeg -i "$REPO/unity-shader-skill/assets/LightingLab/preview/plates/final.webp" input/scene.png
python3 -B "$CLI" test "$RUN/Backpack" --editor-version 6000.7.0f1 --mode PlayMode --filter BackpackReplay.Compare --output "$RUN/result.xml" --non-interactive --no-pager -- -logFile "$RUN/test.log"
~~~

3. Verify the test passed. Render the eleven seconds from the two independent click sequences. The renderer stops on a capture mismatch or an unexpected count.

~~~sh
cp "$SRC/film.mjs" .
set -o pipefail
node film.mjs | ffmpeg -f rawvideo -pix_fmt rgba -s 1440x810 -framerate 30 -i pipe:0 -an -c:v libx264 -threads 5 -crf 16 -g 45 -preset fast -pix_fmt yuv420p -movflags +faststart backpack.mp4
ffmpeg -i frames/loose-ready.png -vf scale=960:540 -c:v libwebp -quality 84 backpack.webp
node -e "const fs=require('fs'),r=require('./record.json');r.video=require('crypto').createHash('sha256').update(fs.readFileSync('backpack.mp4')).digest('hex');fs.writeFileSync('record.json',JSON.stringify(r,null,2)+'\\n')"
~~~

Review the cut, compare its record to the raw readings and replace the gallery film, poster and source record together. Keep the full inputs here, outside the installed package. The clip is silent. Check both layouts and the return link with the gallery layout test.

## Record the scrolling backpack

The [recording](../../unity-performance-skill/assets/CaseLibrary/demos/batch/scroll.mp4) behind [case 53](../../unity-performance-skill/assets/CaseLibrary/index.html#case=53) is a 12-second loop. [MaskReplay.Scroll](MaskReplay.cs) moves a real vertical ScrollRect over seven rows of four slots, with three rows visible. Each side uses the same 688 × 584 camera target, art, content and 97 positions across 552 pixels. Enable only rows whose 126 px slots intersect the viewport, accounting for the six-pixel gutter on each edge. Both paths reject clicks above a partially visible row and accept clicks inside.

| Apple M4, Metal, Unity 6000.7.0f1 | Mask | RectMask2D |
| --- | ---: | ---: |
| Full-frame draws, all 97 samples | 6 | 4 |
| Items hidden | 5 | 3 |
| Items and clipping, without the shared background | 3 | 1 |
| Pop materials on the viewport | 1 | 0 |
| Inventory pages | 1 | 1 |

The unshaped viewport Image writes the stencil with color writes off. A pop material clears the stencil after the items. RectMask2D uses rectangular bounds instead. Three draws outside the scrolling list are the same on both sides, so the picture story counts 3 against 1. The two extra draws apply to this single, non-nested mask. Submitting offscreen rows can also change batching. Keep the active rows identical to isolate the stencil work. The single point-filtered 824 × 232 RGBA32 page holds twelve 112 px icons and one 126 px slot at native size with no mipmaps. Keep the full background and frame separate. No sprite packing occurs during scrolling.

Use the tools and tagged setup in [Reproduce](#reproduce) in a fresh run. Replace Backpack with Scroll in the project paths, copy MaskReplay.cs instead of BackpackReplay.cs and filter on MaskReplay.Scroll. Create the frames directory before the test. Decode the same scene to a 1440 × 810 PNG. Use the release's Node canvas decoder for a matching source.

~~~sh
node --input-type=module -e 'import {loadImage,createCanvas} from "@napi-rs/canvas";import {writeFileSync} from "node:fs";const c=createCanvas(1440,810);c.getContext("2d").drawImage(await loadImage(process.argv[1]),0,0);writeFileSync("input/scene.png",c.toBuffer("image/png"))' "$REPO/unity-shader-skill/assets/LightingLab/preview/plates/final.webp"
mkdir -p frames
python3 -B "$CLI" test "$RUN/Scroll" --editor-version 6000.7.0f1 --mode PlayMode --filter MaskReplay.Scroll --output "$RUN/scroll.xml" --non-interactive --no-pager -- -logFile "$RUN/scroll.log"
cp "$SRC/scroll.mjs" .
set -o pipefail
node scroll.mjs | ffmpeg -f rawvideo -pix_fmt rgba -s 1440x810 -framerate 30 -i pipe:0 -an -c:v libx264 -threads 5 -crf 16 -g 45 -preset fast -pix_fmt yuv420p -movflags +faststart scroll.mp4
node -e "const fs=require('fs'),r=require('./scroll-record.json');r.video=require('crypto').createHash('sha256').update(fs.readFileSync('scroll.mp4')).digest('hex');fs.writeFileSync('scroll-record.json',JSON.stringify(r,null,2)+'\\n')"
~~~

[The editor](scroll.mjs) compares all PNG pairs, including the empty bag, before rendering. It plays both recordings forward, illustrates one frame with gold hatching, then plays the samples in reverse. The hatching, rails, labels and counters are explanatory overlays. The [record](scroll-record.json) includes the native readings and one digest per matching pair. Publish it with the MP4 and WebP poster. Check the [original comparison](../../unity-performance-skill/assets/CaseLibrary/index.html#case=53&view=original) separately for rounded corners and the 39 px test.
