# Seven code costs

[CodeCosts.cs](CodeCosts.cs) holds both sides of every row on the [Code Optimization page](../../unity-performance-skill/assets/CaseLibrary/demos/code/costs.html). [CostReplay.cs](CostReplay.cs) runs the same work through each side and counts the cost.

| Unity 6000.7.0f1, Editor Play Mode | Before | After |
| --- | ---: | ---: |
| HUD writes in 60 frames with one ammo change | 60 | 2 |
| Visits in 16 rounds over 128 enemies, at most three active | 2,048 | 45 |
| Strings built for 128 messages with logging off | 128 | 0 |
| Instantiate calls for 8 waves of 2 bullets | 16 | 2 |
| GC.Alloc events in 64 filters after a warm-up | 128 | 0 |
| Particle systems for 12 hits of 8 sparks | 12 | 1 |
| Render textures for 4 splashes, one at a time | 4 | 1 |

The counts show avoided work. They do not measure frame time or device memory. Overlapping splashes still need their own texture.

Run CostReplay in Play Mode from a [tagged workspace](../../unity-code-skill/references/unity-cli.md#unity-cli-and-recording-output-locations) with the test assembly from DrawCallLab and the particle system module. Set `CODE_COSTS_OUT` to a private folder and copy its `record.json` here. The record carries the digest of both sources, so a changed line needs a new run.
