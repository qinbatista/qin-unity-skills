# Fourteen small draw call scenes

These scenes stand behind the [Scene & Camera](../../unity-performance-skill/assets/CaseLibrary/demos/batch/scene.html), [Batching](../../unity-performance-skill/assets/CaseLibrary/demos/batch/mesh.html), [2D Sprites](../../unity-performance-skill/assets/CaseLibrary/demos/batch/sprites.html) and [Passes](../../unity-performance-skill/assets/CaseLibrary/demos/batch/passes.html) stories. [SceneReplay.Views](SceneReplay.cs) records the first five and [SceneReplay.Batches](BatchReplay.cs) the other nine. Each scene is read twice from one 1040 × 660 player camera, with the method off and on. [Toy.cs](Toy.cs) builds every model and [Art.cs](Art.cs) paints every sprite in code, so no game project or artwork is required.

| Unity 6000.7.0f1, Built-in, Metal | Off | On | Player view |
| --- | ---: | ---: | --- |
| Frustum culling, 12 trees around the camera | 12 | 3 | Same pixels |
| Occlusion culling, 10 trees, 8 behind a wall | 10 | 2 | Same pixels |
| A closed small map whose camera still runs, 6 trees | 12 | 6 | Same pixels |
| Layer distance of 12 m, 16 mushrooms 35 cm tall | 16 | 5 | 3,529 pixels differ |
| LOD, a house of six parts at 38 m | 6 | 1 | 1,352 pixels differ |
| Static batching, eight different props with one material | 8 | 1 | Same pixels |
| GPU instancing, 12 copies of one tree | 12 | 1 | Same pixels |
| Mesh combining, a car of eight parts | 8 | 1 | Same pixels |
| Sprite color instead of eight materials, 8 balloons | 8 | 1 | Same pixels |
| Sprite order, 6 plates and 6 apples from two textures | 12 | 2 | Same pixels |
| One tile sheet instead of four textures, 160 tiles in Chunk mode | 4 | 1 | Same pixels |
| Core and ring of a glow in one shader pass, 4 lamps | 8 | 4 | One pixel differs by 1/255 |
| Shadows of a tree and 12 mushrooms, then the tree alone | 13 | 1 | 25,169 pixels differ |
| Four full-screen effects at strength 0, then disabled | 4 | 0 | Same pixels |

Each number is the reading with the models minus the reading without them, which leaves out the ground, the wall and other scenery. A reading takes 24 frames after 12 warm-up frames and [every sample matched](record.json). Unity culls by the camera view on its own. The off side gives each tree oversized bounds, as a wrong mesh or skinned bounds would. The wall uses baked occlusion data, which Unity 6.7 marks as deprecated. Check GPU occlusion culling separately in a new project. Layer distance, LOD and missing shadows change the picture, so choose them by eye on the target screen.

The map pictures come from a second camera after the readings. `Renderer.isVisible` decides which models are solid and which are pale. The mushrooms are 5.5 times larger on the map. The page adds the numbers and the camera icon from [marks.js](../../unity-performance-skill/assets/CaseLibrary/demos/batch/scene/marks.js). A frame on the page is one draw for everything inside it. This experiment does not measure frame time, URP or phones.

Trees, mushrooms and the denser props pass 300 vertices, which keeps dynamic batching out of the readings. Static batching keeps a joined copy of the vertices in memory. The car can no longer turn a wheel after its parts are joined. The apples never overlap a neighboring plate, so the new order keeps the picture. Bake turns off screen-space shadows, so a shadow costs one draw per model without an extra depth pass. The effects return the input unchanged at strength 0. Enable them again when the player is hit.

## Reproduce

Allocate a [tagged workspace](../../unity-code-skill/references/unity-cli.md#unity-cli-and-recording-output-locations) and run these commands through its runner with graphics. Set REPO to the checkout and RUN to the workspace. Use Python 3 with Pillow for the last step. The bake needs its own launch because occlusion data belongs to a saved scene.

~~~sh
SRC="$REPO/examples/scene-draws"
LAB="$REPO/unity-performance-skill/assets/DrawCallLab"
CLI="$REPO/unity-code-skill/scripts/unity_cli_daily.py"
DEST="$RUN/Scene/Assets/$UNITY_TEST_ASSET_TAG"
mkdir -p "$DEST" "$RUN/Scene/Packages" "$RUN/Scene/ProjectSettings" "$RUN/frames"
cp "$LAB/template.json" "$RUN/Scene/Packages/manifest.json"
cp "$LAB/Play/GateTests.asmdef" "$SRC"/*.cs "$SRC"/*.shader "$SRC"/*.cginc "$DEST/"
printf 'm_EditorVersion: 6000.7.0f1\n' > "$RUN/Scene/ProjectSettings/ProjectVersion.txt"
python3 -B "$CLI" run "$RUN/Scene" --editor-version 6000.7.0f1 --timeout 150 --log-file "$RUN/bake.log" --no-tail --non-interactive --no-pager -- -executeMethod SceneReplay.Bake
python3 -B "$CLI" test "$RUN/Scene" --editor-version 6000.7.0f1 --timeout 180 --mode PlayMode --filter SceneReplay --output "$RUN/scene.xml" --non-interactive --no-pager -- -logFile "$RUN/scene.log"
python3 -B "$SRC/pack.py" "$RUN/frames"
~~~

[pack.py](pack.py) stops when a count, a visible model or an expected identical frame differs. It then replaces the pictures, the marks and the record together. Check the page with the gallery layout test.
