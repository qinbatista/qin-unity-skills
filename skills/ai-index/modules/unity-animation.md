# Unity Animation

[Verify the model converter and Editor importer](../../../unity-code-skill/references/unity-cli.md#check-tools-and-dependencies) before changing clips or bindings.

For frame animation optimization, keep the timing, event and rig contracts here. [Unity Procedural Art](unity-procedural-art.md) owns the choice of VFX Graph, shader math, Blender key views or retained artwork.

For a reset on entry, start with [the saved transitions, stance and contact curves](../../../unity-animation-skill/references/playback-and-animator.md#states-transitions-and-multiple-parts). Compare matched inputs from before the first blended frame.

For a pop or pause during an interruption, [isolate the handoff](../../../unity-animation-skill/references/playback-and-animator.md#interrupt-a-moving-pose) with the [transition trace checker](../../../unity-animation-skill/scripts/check_transition.py).

For state speed, Blend Trees and triggers, [choose Animator settings](../../../unity-animation-skill/references/playback-and-animator.md#choose-animator-settings). For walking, running, sliding or jitter, compare [ground travel and step cadence](../../../unity-animation-skill/references/reference-motion-review.md#ground-travel-and-step-cadence) at full and half speed.

Use the [virtual character fixture](../../../examples/charge-pulse/README.md#virtual-character-animation-tests) for gait, support, turns, collision, root motion and toe roll. The [gesture controller test](../../../examples/charge-pulse/Assets/Editor/Tests/AnimationCases.cs) checks automatic entry, half-speed progress, hand poses and triggered recovery on the base and override controllers.

[Unity Animation](../../../unity-animation-skill/SKILL.md) routes [playback and Animator](../../../unity-animation-skill/references/playback-and-animator.md) for one property writer and real action handoffs, [motion curves](../../../unity-animation-skill/references/motion-curves.md) for nonlinear channels, and [reference motion review](../../../unity-animation-skill/references/reference-motion-review.md) for timed comparison. Use the [foot contact and stride checks](../../../unity-animation-skill/references/reference-motion-review.md#foot-contact-and-stride-alignment) for support-relative phase, signed knee bends, and fixed-camera head, hip and shoe continuity at facing changes. [Rig transfer](../../../unity-animation-skill/references/rig-transfer.md) and [Spine migration](../../../unity-animation-skill/references/spine-to-unity-contract.md) own portable mapping and parity. YoFaAssets owns linked generation and delivery.
