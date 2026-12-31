# Five code costs

[CodeCosts.cs](CodeCosts.cs) holds both sides of every row on the [Code Optimization page](../../unity-performance-skill/assets/CaseLibrary/demos/code/costs.html). [CostReplay.cs](CostReplay.cs) runs the same work through each side and counts the cost.

| Unity 6000.7.0f1, Editor Play Mode | Before | After |
| --- | ---: | ---: |
| Strings joined for a HUD in 60 frames with one ammo change | 60 | 2 |
| Loop checks in 60 frames over 32 enemies, calls when each one dies | 1,920 | 32 |
| Strings built for 128 messages with logging off | 128 | 0 |
| Instantiate calls for 8 waves of 2 bullets | 16 | 2 |
| GC.Alloc events in 64 filters after a warm-up | 128 | 0 |

The counts show avoided work. They do not measure frame time or device memory.

Run CostReplay in Play Mode from a [tagged workspace](../../unity-code-skill/references/unity-cli.md#unity-cli-and-recording-output-locations) with the test assembly from DrawCallLab. Set `CODE_COSTS_OUT` to a private folder and copy its `record.json` here. The record carries the digest of both sources, so a changed line needs a new run.
