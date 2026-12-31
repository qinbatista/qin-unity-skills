# Playback and Animator

## Playback contract

Identify the actual Prefab or variant, Animator root, bound paths and sole writer of each property. Inventory existing Animators, legacy Animation, Controllers and overrides, Clips, events, loading paths and script callers before changing assets. Keep feature-owned Clips, Controllers, masks and overrides with their feature and let shared animations follow their actual common owner. Preserve GUIDs on moves and check serialized references, native asset consumers and dynamic lookups before removing a previous asset.

| Decision | What to establish |
| --- | --- |
| Entry and exit | Automatic, conditional, one-shot or interactive start. Define natural completion, stop, cancellation, destruction and the final pose. |
| Timing | Set preparation, main action, hold and recovery in real seconds. Include intervals in the loop period and account for Animator speed, state speed, Blend Tree child speed and time scale. For a walk or run apply [ground travel and step cadence](reference-motion-review.md#ground-travel-and-step-cadence). |
| Retrigger | Decide whether to ignore, restart, queue or continue, and resolve priority when requests overlap. |
| Clock and lifetime | Choose scaled, unscaled or physics-synchronized time. Define pause, speed, culling, disable and pooled reuse, including property and parameter reset. |
| Coordination | Identify independent layers and synchronized phases, with the actual contact, audio, shader, particle or gameplay trigger for each. |

Use saved Clips and a Controller for fixed, editable choreography. [Check the native controls](#choose-animator-settings) before adding procedural motion. Give each Transform, renderer or material property one writer. Keep a visual child separate from a gameplay or physics root unless the movement contract explicitly coordinates them. Apply root motion, update mode and culling to the actual object requirements. Evaluate a legacy binding against its existing consumers before migrating it. Separate runtime code from Editor authoring and tests.

## Choose Animator settings

Inspect the bound Animator Controller, effective clip overrides and existing parameter writers. [Use Unity settings first](../../unity-code-skill/references/unity-game-code-structure-design.md#use-unity-settings-first). For legacy Animation, check its default clip, Play Automatically and wrap mode before considering a migration.

| Requested behavior | Edit in Unity |
| --- | --- |
| Loop from startup | Set the default state and the clip's Loop Time. Leave matching defaults alone. |
| Play one action at half speed | Set that state's Speed to 0.5. Leave `Animator.speed` and other states unchanged. For a live rate, bind a Float as the state's speed multiplier and check the combined rate. |
| Blend a walk into a run | Use a 1D Blend Tree with a movement Float and thresholds in the caller's units. Tune child speeds for stride. Blend weight and playback speed are separate controls. |
| Enter once and return | Use a Trigger condition on the entry transition. Clear Has Exit Time for immediate entry. For an automatic return, set Has Exit Time, Exit Time and Transition Duration on the return transition. Use a Bool for a held condition. |

A Trigger needs a producer. Reuse an existing event binding or parameter writer. Only if gameplay must supply a missing signal, have the existing object Controller send a single `SetTrigger` per accepted action or update `SetFloat` when the input changes. Keep timing and admission in the graph. Avoid parallel timers, repeated `Play` or `CrossFade`, and per-frame speed resets.

Reopen the saved asset and [replay the bound instance](#saved-asset-and-native-playback-review). Verify default entry without a script forcing the state, intermediate blend poses, elapsed time, a single trigger and recovery. Check the next state's speed and repeat after cancellation or reuse.

## States, transitions and multiple parts

Keep authored motion in the native controls. Let gameplay request an action, select a stance or report live input. Edit timing, offsets, interruption and completion on the saved Animator transitions. Use Blend Trees for compatible poses and Clip curves for fixed motion and contact cues. Preserve Inspector edits when rebinding. Remove duplicate runtime timers, per-frame pose nudges and per-action correction constants when the controls take over. Keep a runtime solver only for a live dependency such as changing terrain or an interrupted physics step. Verify the same bone has one final owner.

For a visible reset, compare the outgoing pose with the first keyed pose from every legal stance. Follow the hand, head and planted boot from before entry through the first blend and the return. Correct the pose or route before extending a fade. Replay the same input, rig, camera and frame rate. Align each before-and-after pair at the first evaluated transition frame, include the lead-in and show both sides at original speed. Compare adjacent frames in a fixed coordinate system. Separate intended travel from a reversal or a slipping support foot.

- Start a simple continuous loop in one default state. Use explicit states and transitions for conditions, one-shots, cancellation and recovery. Configure Any State reentry only when the action supports it and exercise same-state retriggers.
- Use Bool for held state, Trigger for one-shot transitions, Float for continuous values and Int for discrete values. Bind each parameter's default, writer and consumer. Cache reused state hashes. Prefer [saved conditions and timing](#choose-animator-settings). Retain direct `Play` or `CrossFade` only for a required runtime choice the graph cannot express. Keep a single admission path.
- For each transition, record conditions, Has Exit Time, exit position, duration in seconds or normalized time, destination offset, interruption sources and reentry. Conditions on one transition combine with AND. Give alternative routes their own transition. Match exit timing to immediate response or protected completion as required by the action.
- Blend compatible poses or movement when continuity matters. Use stepped switches for discrete visibility, sprite replacement and exact impact states. Verify both sides and intermediate poses, including short clips, quick reverse requests and interruption recovery. Check actual settled values for new and existing channels. Use one verified Write Defaults policy within the Controller.
- Use a 1D, 2D or Direct Blend Tree when its parameters continuously weight compatible child motions. Verify thresholds, weights, child speeds, phase and effective duration. Use states for ordered phases, several bindings in one Clip for coordinated channels, and layers, masks or an independent owner for concurrent channels that have separate write authority.
- Coordinate VFX, lights and material properties on the existing action timeline when they share its phases. Use Animation Events or StateMachineBehaviour at real handoff points. Put per-instance material changes in the supported instance owner and reset on reuse. Preserve existing gameplay ownership and a common action clock.

### Interrupt a moving pose

Interrupt each gesture halfway, then replay turns, takeoff, late jump input and landing with either foot supporting the character. Match speed, input frames, physics tick alignment and camera. Preserve response and contact timing.

- Identify the active path first. A saved transition uses its Controller settings. A direct crossfade supplies its own duration and offset. A Blend Tree samples child motions by weight.
- [Compare the same landmark](../scripts/check_transition.py) after Animator evaluation and after contact or secondary motion in the same frame and coordinate space. Run the script with `--help` for the trace format. Inspect peak frames and their neighbors at full speed.
- If the sampled pose jumps, check the entry phase and transition in the Controller first. Keep the outgoing motion clock advancing while it has weight unless a hold is intentional. If only the final pose jumps, check the release of the previous contact offset. Keep lifted feet free. For hair and other loops, check phase across changes of direction and isolate wind from character velocity.

## Contacts, side effects and cancellation

Place an Animation Event at the actual contact, release or completion when a receiver needs it. Bind a supported receiver and signature on the Animator or Animation GameObject. Use StateMachineBehaviour callbacks for state lifetime. Give each side effect one handoff on the existing timeline.

A blend, loop, retrigger or interruption can repeat or skip a notification. Use the current action or session identity to keep gameplay effects idempotent. Distinguish completed, canceled and stale requests. Keep damage, payments, cleanup and other consequential results in the game owner. Release locks, listeners, particles and transient material values on the owning path and reset the acquired instance before reuse.

## Saved asset and native playback review

1. Reopen the saved Prefab, variants and nested Animator bindings in Unity. Check the Controller default state, sub-state machines, masks, parameter defaults, clips, children and effective overrides. Include embedded or imported clips and `AnimatorOverrideController` assignments.
2. Enumerate float bindings with `AnimationUtility.GetCurveBindings` and object bindings with `AnimationUtility.GetObjectReferenceCurveBindings` where the installed Editor supports them. Resolve each path relative to the actual Animator root, including the empty root path. Check component, property, writer, Clip duration, speeds, keys, tangents and event receiver.
3. Run the actual object through its normal initialization and playback. Observe frame or normalized-time progression, rendering and side effects. Use manual samples for curve and binding evidence and actual Play for frame scheduling, event delivery and visibility.
4. Select relevant cases from first entry, full completion, consecutive loop seams, blend endpoints and intermediate values, reversal, retrigger, pause and speed changes, disable, and reuse. For contact side effects, exercise interruption before and after contact and the relevant low frame rate. Check the actual call count and owning gameplay result.
5. Inspect motion at preparation, extrema, contact, recovery and the seam, plus any relevant synchronization or final reset. Report resource readback, native execution and visual review with their actual scopes. Return the official asset paths, editable properties and script-owned values.
