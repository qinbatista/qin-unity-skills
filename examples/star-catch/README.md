# Star Catch

A complete small Unity 6000.7.0f1 game written to the [game code structure](../../unity-code-skill/references/unity-game-code-structure-design.md), the [ScriptableObject contract](../../unity-code-skill/references/scriptableobject-data-contracts.md), the [lifecycle rules](../../unity-code-skill/references/unity-lifecycle-and-serialization.md) and the [runtime cost rules](../../unity-code-skill/references/unity-csharp-rules.md#runtime-cost-rules). Move the basket with the arrow keys, A and D or a gamepad stick. A caught star scores 10. A caught bomb or a missed star costs one life. The run ends at zero lives and the best score is saved.

| Playing | Game over |
| --- | --- |
| ![Stars and a bomb fall toward the basket](Screenshots/play.png) | ![The game over panel with the best score](Screenshots/over.png) |

Both frames come from windowless Play Mode at 1920 × 1080.

## Who owns what

| Role | File | Owns |
| --- | --- | --- |
| Enum | [GameStage.cs](Assets/Scripts/StarCatch/GameStage.cs) | The three stages of a run, numbered explicitly. |
| Enum and value record | [FallingItemData.cs](Assets/Scripts/StarCatch/FallingItemData.cs) | `FallingKind` and one serializable row of rules per kind. |
| Authored config | [SOStarCatchConfig.cs](Assets/Scripts/StarCatch/SOStarCatchConfig.cs) | Tuning values and the item rows, with a dictionary index built once. |
| Session data | [SOStarCatchRunData.cs](Assets/Scripts/StarCatch/SOStarCatchRunData.cs) | Stage, score, lives and best score. Only its own operations change them, and each change raises one event. `ResetSession` runs in `Awake` before any reader subscribes, so it raises none. |
| Saved data | [SOStarCatchSave.cs](Assets/Scripts/StarCatch/SOStarCatchSave.cs) | The best score in a [LocalFile](../../unity-code-skill/references/so-data-controller.md) slot. |
| Session Manager | [StarCatchManager.cs](Assets/Scripts/StarCatch/StarCatchManager.cs) | Resets the session data, restores the best score, checkpoints it when a run ends and closes the save. |
| Batch Manager | [FallingItemManager.cs](Assets/Scripts/StarCatch/FallingItemManager.cs) | The pool, the native slots, the row each slot launched with, the spawn timer and the Job lifetime. |
| Job | [FallingItemJob.cs](Assets/Scripts/StarCatch/FallingItemJob.cs) | `FallingPhase`, the slot state and the Burst-compiled position write for every item. |
| Scene Controller | [StarCatchSceneController.cs](Assets/Scripts/StarCatch/StarCatchSceneController.cs) | Hands the prefab and the two scene colliders to the batch Manager in `Start`. |
| Item Controller | [FallingItemController.cs](Assets/Prefabs/StarCatch/FallingItem/FallingItemController.cs) | One item's tint and warning. It reads its own slot and reports its contact. |
| Basket Controller | [BasketController.cs](Assets/Prefabs/StarCatch/Basket/BasketController.cs) | Input and the basket's own movement. |
| HUD Controller | [StarCatchHudController.cs](Assets/Prefabs/StarCatch/Hud/StarCatchHudController.cs) | The labels and the Start button. Text changes only when a value changes. |

No frame callback holds a loop. The Job moves every item, a coroutine with one cached wait spawns them, and score, lives, stage and best score reach the HUD through events.

## Run

Install the save template first, as its [usage guide](../../unity-code-skill/assets/script/SODataController/Usage.md) describes. From the repository root:

```text
python3 -B -c "import shutil; shutil.copytree('unity-code-skill/assets/script/SODataController', 'examples/star-catch/Assets/Scripts/SODataController', dirs_exist_ok=True)"
```

On Windows use `py -3 -B`. The copy stays out of Git. Then open `Assets/Scenes/StarCatch.unity`, or rebuild the scene, prefabs and data assets with **Tools → Star Catch → Build Scene**.

## Verify

Copy the project to a [task workspace](../../unity-code-skill/references/unity-cli.md#unity-cli-and-recording-output-locations) and run the five Play Mode cases without a window.

```text
python3 -B "<repo>/unity-code-skill/scripts/unity_cli_daily.py" test "<task-project>" --non-interactive --no-pager --mode EditMode --filter StarCatchCases --output "<task-cache>/results.xml" -- -logFile "<task-cache>/unity.log"
python3 -B "<repo>/unity-code-skill/scripts/csharp_rule_guard.py" <the .cs files under Assets/Scripts/StarCatch and Assets/Prefabs/StarCatch>
```

`Launch` is internal. [AssemblyInfo.cs](Assets/Scripts/AssemblyInfo.cs) opens it to the test assembly only.

| Case | Checks |
| --- | --- |
| [A run](Assets/Editor/Tools/StarCatch/Tests/StarCatchCases.cs) | Start, a caught star, a caught bomb, a missed bomb, a missed star, overlapping items, game over, the saved best score and a restart. |
| The Job | A detached item keeps falling, the warning follows the completed state, an empty field schedules no Job and the pool reuses the released item. |
| The timer and the Managers | Timed launches stay inside the spawn width, a full pool refuses a launch, duplicate Managers retire and a replacement registers after the first is destroyed. |
| The basket | Input is ignored before the run, moves the basket while playing and stops at the edge. |
| The save | A finished run checkpoints the best score, and it loads in a new Play session. |
