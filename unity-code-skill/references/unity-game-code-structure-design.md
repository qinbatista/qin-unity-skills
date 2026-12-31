# Unity Game Code Structure

Apply these rules to gameplay implementation, architecture proposals and code examples. Use the receiving project's current feature contract and its declared exceptions. Editor tooling and tests follow their own owners.

## Use Unity settings first

1. Trace the requested behavior to the actual scene object, Prefab or variant and its bound assets. Inspect the installed component's defaults, Inspector fields, built-in events and existing code that writes them. Check the scope of a shared asset before editing it.
2. Keep a working default. Otherwise change the smallest native setting or binding that satisfies the request. For example, an AudioSource that should loop from startup can use its clip, Play On Awake and Loop. For [Animator timing and input](../../unity-animation-skill/references/playback-and-animator.md#choose-animator-settings), edit the assigned Controller. Do not mirror settings in a script or configuration SO. If a script overrides a fixed value, preserve the intended value in the asset and remove only the redundant write within scope. Preserve real runtime changes.
3. Before adding code, name the requirement the available settings cannot meet and the evidence for that limit. Reuse the game's existing [ownership](#ownership), naming, bindings and lifecycle. Put only the missing live input or behavior in the object's Controller. Keep shared coordination in its Manager and shared game rules in their existing ScriptableObject. Avoid a new wrapper, Manager or polling loop for a setting. Follow the [C# rules](unity-csharp-rules.md#runtime-cost-rules) for any fallback.
4. Save and reopen the effective instance. Replay through normal initialization and re-enable or reuse. Verify the value survives, only one writer controls it and other instances retain their intended behavior. Report the editable setting, any remaining code and why it is needed. If the asset or runtime is unavailable, identify the unverified step.

## Ownership

- Assign each gameplay runtime responsibility to a named `XXController` or `XXManager` unless the project contract declares an exception. Name the sole writer of each gameplay state and identify its real callers. Enums, records, interfaces, ScriptableObjects and Jobs keep their declared data or computation roles.
- A Controller owns one GameObject-bound responsibility, its bindings and cleanup. Keep a self-contained gameplay component's rules, tick and reset with that Controller. Add separate Controllers for independently owned responsibilities with real consumers.
- Use a feature Manager when actual consumers need shared lifecycle or group coordination. Keep each Controller's local presentation and bindings with that Controller. Input and UI send requests to the state owner and read its results.
- Batch repeated pure decoration inside VFX. Use gameplay objects for independent identity or interaction, Jobs for needed parallel computation, and pools for actual bounded reuse. See [runtime resources and GC](runtime-resources-and-gc.md).

## Data

- Managers serialize only the feature's ScriptableObject configuration references. Controllers keep their own bindings and consume each tunable from its existing authored owner.
- Bind multiple readers and writers to the same domain SO. Keep operations on the shared data with that SO. Apply the [ScriptableObject contract](scriptableobject-data-contracts.md#design-and-review-a-data-owner) for field access, value records, persistence and migration.
- Keep fields with the same identity, writer and lifetime in one record. Keep local runtime state with its owner. Create an unmanaged Job snapshot only for an actual execution boundary, using only the fields that Job reads or writes.
- Keep immutable constants, protocol keys, shader names and enums in code. Store authored configuration in its existing asset owner.

## Singleton Managers

Reuse the receiving game's existing `Singleton<T>` when present. For a game without one, copy [Singleton.cs](../assets/Singleton.cs) into its shared runtime assembly. This SpriteTamer base keeps one `Instance` per concrete type. `Awake` registers the first component and schedules a duplicate's whole GameObject for destruction. Put the Manager on a dedicated GameObject. The instance lives with its scene unless the game explicitly owns a longer lifetime.

Call `base.Awake()` before acquiring resources. A duplicate can finish running `Awake` before Unity destroys it, so check `Instance != this` before starting work that belongs to the registered owner. Release only the resources this component acquired and call `base.OnDestroy()` even if release fails. Other components can read `Instance` after registration, usually in `Start`. The public setter supports existing fixture bindings. Gameplay code leaves registration to the base.

This Manager creates and retires one runtime [settings object](unity-lifecycle-and-serialization.md#scriptableobject-local-files). At composition time, bind its `Settings` instance to each consumer. A consumer changes volume through its bound SO's `Volume` property.

```csharp
using UnityEngine;

public sealed class AudioPreferencesManager : Singleton<AudioPreferencesManager>
{
    private SOAudioPreferences _settings;
    public SOAudioPreferences Settings => _settings;

    public override void Awake()
    {
        base.Awake();
        if (Instance != this) return;
        _settings = ScriptableObject.CreateInstance<SOAudioPreferences>();
    }

    public override void OnDestroy()
    {
        try
        {
            if (_settings != null) _settings.CloseData();
        }
        finally
        {
            if (_settings != null) Destroy(_settings);
            base.OnDestroy();
        }
    }
}
```

Verify in Play with two separate GameObjects of the same Manager type. The second must retire without acquiring settings or clearing the first `Instance`. Destroy the first, wait for destruction, then create a replacement and check its registration and loaded settings.

## Completed Job batches

Use this default when Controllers consume state from a gameplay Job. Apply it in gameplay designs, implementations and examples. Follow the receiving project's established movement backend, event and slot contract.

1. For centralized movement, the movement Job owns the trajectory calculation and the position write. For transform-driven GameObjects, bind the root Transforms via `TransformAccessArray` and set `TransformAccess.position` in `IJobParallelForTransform.Execute`. Keep managed physics API calls on their supported thread with the declared physics owner when the game's movement backend requires them. Keep any such operation outside the completed-state event.
2. The Manager owns native storage, membership and Job lifetime. At the required cadence, sample shared inputs, schedule the Job and call `Complete()`. When Controllers consume the resulting state, publish the existing list once through a typed event such as `Action<NativeArray<EnemyJobData>.ReadOnly>`. Subscribers borrow the read-only view for the synchronous callback.
3. Each Controller reads its assigned slot and uses the state for its own animation, presentation or local behavior. Keep position writes in the movement owner. Pair subscriptions with the Controller's active or declared lifetime and detach from the same publisher. Keep the slot mapping and backing storage stable throughout dispatch and apply structural changes afterward.

Keep per-entity movement, sampling and dispatch loops out of the Manager's frame callbacks and their helpers for this pattern, including `ForEach` and LINQ passes. Each Controller reads one slot. Keep required one-time group construction and teardown with the owner. Verify that roots continue moving with the presentation subscription disabled and that the completed event still drives the Controller's intended state when it is subscribed.

## A complete small game

When a request asks for a whole game, a minigame or a gameplay system, name every owner in this table before writing code. The [Star Catch sample](https://github.com/qinbatista/qin-unity-skills/tree/master/examples/star-catch) is one small game written this way. Five Play Mode cases verify it.

| Piece of the game | Write it as | In the sample |
| --- | --- | --- |
| A fixed set of stages, kinds or phases | An `enum` with an explicit number on every member. A serialized value keeps its number. | `GameStage`, `FallingKind`, `FallingPhase` |
| One row of rules | A `[Serializable] struct` with private serialized fields and read-only properties. | `FallingItemData` |
| Shared gameplay tuning | One configuration SO for the feature. Keep [component settings](#use-unity-settings-first) on their native owners. Build a dictionary index once and expose a `TryGet` lookup. | `SOStarCatchConfig` |
| State shared during a session | One runtime SO. Only its own named operations change it, and it raises one event for each changed value. | `SOStarCatchRunData` |
| Saved values | An [SODataController](so-data-controller.md#choose-the-owner-for-server-data) with one property for each field, installed from the pack's [template](../assets/script/SODataController/Usage.md). A new game writes no `PlayerPrefs` key and no save file of its own. | `SOStarCatchSave` |
| The session | A Singleton Manager that resets the session data, restores the saved result, checkpoints it when a run ends and closes the save. | `StarCatchManager` |
| Many similar objects | A Singleton Manager that owns the pool, the native slots, the spawn timer and the Burst-compiled [Job](#completed-job-batches). The slot state holds only what the Job reads or writes. | `FallingItemManager`, `FallingItemJob` |
| Scene objects a Manager needs | A scene Controller that hands the prefab and the scene objects to the Manager in `Start`. | `StarCatchSceneController` |
| One object | A Controller for that object's input, presentation and contacts. | `BasketController`, `FallingItemController` |
| The screen | A HUD Controller that binds each button to the state owner and changes text only from an event. | `StarCatchHudController` |

Subscribe in `OnEnable`, read the first value in `Start` and unsubscribe in `OnDisable`. Follow the [runtime cost rules](unity-csharp-rules.md#runtime-cost-rules) in every file. Verify the finished game in Play Mode, then [run the source checker](unity-csharp-rules.md#run-the-source-checker) on every `.cs` file.

## Patterns

Use patterns only for a demonstrated coordination or lifecycle need:

| Pattern | Decision trigger |
| --- | --- |
| Factory | Multiple product variants need a shared construction policy |
| Object Pool | Bounded reuse is needed or repeated creation/destruction is measured |
| State | Transitions outgrow a small enum/switch or existing Animator graph |
| Command | Queueing, replay, undo, serialization, or deferred execution |
| Observer | One publisher has multiple independent consumers |
| Prototype | Copy semantics beyond prefab/Addressables instantiation |
| [Singleton](#singleton-managers) | A real feature-wide lifetime and coordination owner |

Keep direct calls when they already meet the requirement. A public method or event needs a current caller or an actual framework or compatibility contract. A new assembly definition needs a concrete dependency, isolation or Editor/test boundary.

## Continuity

Use the receiving contract for paths, bootstrap and explicit exceptions. Preserve serialized and public compatibility. Keep stable routes in project guidance and verified facts in project memory.
