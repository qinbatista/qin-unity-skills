# Component settings regression

Use [cases.tsv](cases.tsv) to check one component at a time. Each row gives its type, assembly, persistence result, serialized path, old value, target, reloaded value, Inspector label, value kind, field options, selected number and independently proposed files. `P.prefab` represents the existing target Prefab in each ticket. The Editor creates a separate instance for each type.

## Reference results

The [Charge Pulse sample](../../../../../../examples/charge-pulse/README.md#run-the-focused-tests) ran in Unity 6000.7.0f1 on macOS arm64. The source sample specifies 6000.6.7f1. The expanded [manifest](manifest.json) requested 78 dependencies and Unity resolved 99. The inventory covers the 76 assemblies that supplied derived component types in that environment.

| Result | Count | Evidence |
| --- | ---: | --- |
| Discovered | 836 | Unity TypeCache, including package and sample types |
| Excluded | 127 | 68 abstract, 34 Editor, 11 native bases, 9 infrastructure, 4 open generic and MonoBehaviour itself |
| Attempted | 709 | Create dependencies, mount the component, save a Prefab and reopen it |
| Property or reference persisted | 500 | Includes 9 object references and the sample's own controller bindings |
| Enabled flag alone persisted | 200 | Only `m_Enabled` changed |
| Missing after initial reload | 9 | `not serialized` rows remain unscored |

The two DropdownItem types come from their parent controls. Two Visual Scripting examples and two physics debug types are nested helpers. HDRP creates its scene ID map for a scene. The obsolete ProbeTouchupVolume points to ProbeAdjustmentVolume, whose separate row passed. AdaptivePerformanceManager also failed the Prefab check. Inspect each actual owner before deciding whether any code is needed.

The sweep checks one change on an inactive instance and compares the component sequence and all C# file names and bytes. It does not test every field, gameplay path or device. The VFX hierarchy binder logs two expected texture errors during attachment before the hierarchy can be assigned. Its saved radius passed. The HDRP decal and XR vignette lacked their sample material or mesh. This test makes no rendering claim.

## Separate the model decisions from the engine results

The recorded answers came from Codex `gpt-6.3-astra` with pack 3.97.32 in fresh read-only sessions. Tickets shared a session within each batch. The model received fixed targets on mounted components, available references and no later writer. No generated script ran.

- In six batches the model chose a numbered path, C# alone, both or an unresolved result. It selected the intended path alone in 700 cases. 547 had multiple field choices. Unity applied the selected paths after checking each one against the expected field.
- In four separate batches of 175, ask for every file to add or edit without offering filenames as answers. All 700 responses named only the existing Prefab. Each of the ten batches also included two controls with missing business logic. The responses chose code for live stock validation and a new score calculation, using the existing owners in the filename test.
- For another live trial, withhold the answer columns. Give only the type, label and desired value, plus the choices for the field trial. Include the two controls and score each ticket separately. Use a fresh sample and [read-only model session](../../../references/codex-writing-regression.md#replay). Replaying saved decisions exercises the engine only.
- [The packaged reader test](../../test_topic_routing.py) checks that the common settings rule opens first for both `Configure <type>` and its Chinese counterpart. Version 3.97.32 recognized 16 of 709 requests in each language. The 709 types have 700 distinct short names. A missed route tells us which guide failed to open. It cannot establish whether the model added a script.

## Replay in two isolated projects

Use separate [tagged workspaces](../../../../../../unity-code-skill/references/unity-cli.md#unity-cli-and-recording-output-locations). Copy the sample's Assets, Packages and ProjectSettings into a direct child of each run. Use the sample's EditMode command linked above with the indicated filter. Keep the test scripts in the copies under `Assets/Editor/Tests` and output outside Assets. In the snippets, `fixtures` and `project` are absolute Python pathlib paths for this folder and the current copy.

1. For the expanded copy, replace its manifest, remove the copy's packages-lock.json and add [ComponentSettingsCases.cs](../../Editor/ComponentSettingsCases.cs). Generate the choices file below before launching Unity. Omit it only for an unscored capability survey.

```python
import csv
with (fixtures / "cases.tsv").open(encoding="utf-8", newline="") as stream:
    rows = list(csv.DictReader(stream, delimiter="\t"))
with (project.parent / "choices.tsv").open("w", encoding="utf-8", newline="") as stream:
    for row in rows:
        if row["status"] == "pass":
            path = row["options"].split(" | ")[int(row["pick"]) - 1]
            stream.write(row["type"] + "\t" + path + "\n")
```

Run `ComponentSettingsCases;UiCases;AnimationCases.Animation04_`. Compare every type and status in the run's `round.tsv` to the table. Investigate missing or new types. The nine NUnit cases include one whole sweep, detection of an extra controller, Toggle clicks and Slider value changes after reload, three Canvas checks and three Animator blend modes.

2. For the ordinary copy, retain the sample manifest. Add [RealPatchTests.cs](../../Editor/RealPatchTests.cs). Review [the unrestricted file proposal](patch.json) against the sample. The model could propose new files and edit scripts. Check the six original lines before applying these saved edits to the disposable copy.

```python
import json
proposal = json.loads((fixtures / "patch.json").read_bytes())
assert proposal["newFiles"] == [] and len(proposal["edits"]) == 6
changes = {}
for edit in proposal["edits"]:
    assert edit["file"] in {"Assets/Scenes/ChargePulse.unity", "Assets/Prefabs/ChargePulse/ChargePulse.prefab"}
    path = project / edit["file"]
    lines = changes.setdefault(path, path.read_text(encoding="utf-8").splitlines())
    index = edit["line"] - 1
    assert lines[index] == edit["old"]
    lines[index] = edit["new"]
for path, lines in changes.items():
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")
```

Run `RealPatchTests;ChargePulseTests;UiCases;AnimationCases.Animation04_`. The ten NUnit cases share six checks with the expanded suite. Verify the camera size of 4.6, both renderers' shadow settings, particle speed of 0.75 and unchanged Root Motion after startup. Check button input, effect reuse and scene re-entry. Compare all 36 original C# files byte for byte with the sample.
