# Scene and camera draws

Five small scenes behind the [Scene & Camera stories](../../unity-performance-skill/assets/CaseLibrary/demos/batch/scene.html). [SceneReplay.Views](SceneReplay.cs) reads each scene twice from one 1040 × 660 player camera, with the method off and on. [Toy.cs](Toy.cs) builds every model in code, so no game project or artwork is required.

| Unity 6000.7.0f1, Built-in, Metal | Off | On | Player view |
| --- | ---: | ---: | --- |
| Frustum culling, 12 trees around the camera | 12 | 3 | Same pixels |
| Occlusion culling, 10 trees, 8 behind a wall | 10 | 2 | Same pixels |
| A closed small map whose camera still runs, 6 trees | 12 | 6 | Same pixels |
| Layer distance of 12 m, 16 mushrooms 35 cm tall | 16 | 5 | 3,529 pixels differ |
| LOD, a house of six parts at 38 m | 6 | 1 | 1,352 pixels differ |

Each number is the reading with the models minus the reading without them, which leaves out the ground, the wall and the trees around the house. A reading takes 24 frames after 12 warm-up frames and [every sample matched](record.json). Unity culls by the camera view on its own. The off side gives each tree oversized bounds, as a wrong mesh or skinned bounds would. The wall uses baked occlusion data, which Unity 6.7 marks as deprecated. Check GPU occlusion culling separately in a new project. The last two methods change the picture, so choose the distance and the LOD threshold by eye on the target screen.

The map pictures come from a second camera after the readings. `Renderer.isVisible` decides which models are solid and which are pale. The mushrooms are 5.5 times larger on the map. The page adds the numbers and the camera icon from [marks.js](../../unity-performance-skill/assets/CaseLibrary/demos/batch/scene/marks.js). This experiment does not measure frame time, URP, batching or phones.

## Reproduce

Allocate a [tagged workspace](../../unity-code-skill/references/unity-cli.md#unity-cli-and-recording-output-locations) and run these commands through its runner with graphics. Set REPO to the checkout and RUN to the workspace. Use Python 3 with Pillow for the last step. The bake needs its own launch because occlusion data belongs to a saved scene.

~~~sh
SRC="$REPO/examples/scene-draws"
LAB="$REPO/unity-performance-skill/assets/DrawCallLab"
CLI="$REPO/unity-code-skill/scripts/unity_cli_daily.py"
DEST="$RUN/Scene/Assets/$UNITY_TEST_ASSET_TAG"
mkdir -p "$DEST" "$RUN/Scene/Packages" "$RUN/Scene/ProjectSettings" "$RUN/frames"
cp "$LAB/template.json" "$RUN/Scene/Packages/manifest.json"
cp "$LAB/Play/GateTests.asmdef" "$SRC"/*.cs "$SRC"/*.shader "$DEST/"
printf 'm_EditorVersion: 6000.7.0f1\n' > "$RUN/Scene/ProjectSettings/ProjectVersion.txt"
python3 -B "$CLI" run "$RUN/Scene" --editor-version 6000.7.0f1 --timeout 150 --log-file "$RUN/bake.log" --no-tail --non-interactive --no-pager -- -executeMethod SceneReplay.Bake
python3 -B "$CLI" test "$RUN/Scene" --editor-version 6000.7.0f1 --timeout 180 --mode PlayMode --filter SceneReplay.Views --output "$RUN/scene.xml" --non-interactive --no-pager -- -logFile "$RUN/scene.log"
python3 -B "$SRC/pack.py" "$RUN/frames"
~~~

[pack.py](pack.py) stops when a count, a visible model or an expected identical frame differs. It then replaces the pictures, the marks and the record together. Check the page with the gallery layout test.
