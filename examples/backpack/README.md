# Backpack draw comparison

The [gallery film](../../unity-performance-skill/assets/CaseLibrary/demos/batch/backpack.html) uses one 1440 × 810 Screen Space Camera canvas. The scene is the still from [Teahouse](../../unity-shader-skill/assets/LightingLab/preview/plates/final.webp). The board, health and quantity layers are fixed inputs. The twelve original items come from [items.png](items.png). No game project is required.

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
