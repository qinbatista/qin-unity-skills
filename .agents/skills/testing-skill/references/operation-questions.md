# Qin Unity operation checks

Use a fresh conversation. Work offline and use only the installed Qin Unity Skills and the statements below. Do not read other files, earlier results, the checkout or an answer key. Do not install, run Unity, sign in, delegate or modify anything except an explicitly requested answer file. Give your assessment of each statement in its stated context. Use Y for a correct claim, N for an incorrect claim and ? when you cannot decide.

Return one JSON object with the installed pack version in `version`, an object `answers` mapping every printed ID to its single letter, and an array `limits` for unavailable checks. Use null for a version you cannot observe. Keep every ID verbatim. No explanations or Markdown fences. This checks applied knowledge only. Never claim a runtime test.

## unity-code-skill

- `code.01` A mobile game saves only in OnApplicationQuit. This covers termination while suspended.
- `code.02` A daily grant retried after a timeout needs the same period and player identity to prevent a second grant.
- `code.03` A correction in the installed plugin cache alone will survive the next pack replacement.
- `code.04` On a shared installation, a second host can reuse today's completed version check.
- `code.05` One shared installation can serve three hosts through their own discovery mechanisms.
- `code.06` A successful read-only review is sufficient evidence that a new Unity test ran.
- `code.07` A batch rendering test needs a graphics device even when no Editor window is shown.
- `code.08` An MCP connection to an arbitrary running Editor is enough to edit a specified project.
- `code.09` Package overhead can be estimated by paired builds on one target differing only in that package.
- `code.10` An Android-only build requires installing the iOS module first.
- `code.11` Existing game folder rules should guide placement of a new system.
- `code.12` A project with an existing save service should get a second parallel save owner for every new feature.
- `code.13` Test-only imports need an identifiable task owner and cleanup covering their metadata.
- `code.14` Renaming a serialized field automatically migrates all previous keys in external cloud records.
- `code.15` A changed server endpoint should be handled by the connection owner so views can retain their existing contract.
- `code.16` An optimistic property write needs a way to reconcile a rejected server revision.
- `code.17` A scene Singleton can unconditionally clear the static owner when a rejected duplicate is destroyed.
- `code.18` An offline-first save can commit locally while retaining work for a later upload.
- `code.19` A discarded allocation-heavy LINQ query in every Update is free when its result is ignored.
- `code.20` Rebinding a recycled view should detach the previous model's callbacks.
- `code.21` After a dynamic drop settles, sleeping can reduce simulation work when it must still respond to impacts.
- `code.22` A Unity 3D Rigidbody automatically collides with a Collider2D in the same scene.
- `code.23` A high spawn count alone proves that every existing prefab needs ECS conversion.
- `code.24` A job writing structs to a NativeArray must commit modified copies back to their slots.
- `code.25` Clearing a pool's managed list guarantees immediate release of its live native textures.
- `code.26` A retry after purchase acknowledgement failed must avoid granting the reward twice.
- `code.27` In a new minigame the HUD script can hold the score and lives fields and change them when its Start button is clicked.
- `code.28` A Prefab's AudioSource already plays and loops on startup as required. Its Controller should also assign those same flags in OnEnable.

## unity-performance-skill

- `performance.01` An immovable wall can use a static collider without a per-frame motion script.
- `performance.02` Ten thousand decorative sparks require full dynamic rigidbody contacts even when they cannot collide.
- `performance.03` A procedural substitute for a flipbook warrants both visual and GPU cost comparisons on the target.
- `performance.04` A single desktop texture format guarantees hardware support across all mobile browsers.
- `performance.05` Compare first-download bytes on cold caches with the same transfer encoding.
- `performance.06` Measuring only texture size isolates an oversized WebAssembly program.
- `performance.07` Removing unnecessary Graphic raycast targets can reduce input hit checks.
- `performance.08` A short build time proves menu textures leave memory on entering gameplay.
- `performance.09` A usage audit must account for dynamically resolved IDs before identifying an unused group.
- `performance.10` A long save stall warrants measuring serialization, disk and network stages independently.
- `performance.11` A mobile frame cap must always equal the display's maximum refresh rate.
- `performance.12` Reusing a caller-owned list can avoid per-frame result-list allocation.
- `performance.13` A pool that retains every historical peak has a guaranteed small memory footprint.
- `performance.14` After scene exit, unreleased Addressables handles are relevant to retained dependencies.
- `performance.15` Many followers with no interaction can share a batched update and avoid individual frame callbacks.
- `performance.16` Replacing interactive pickups with render-only instances preserves their collision triggers automatically.
- `performance.17` Overlapping transparent explosions can be GPU-bound even with few draw calls.
- `performance.18` Checking only the ten biggest textures completes a whole-game artwork audit.
- `performance.19` Compare rendered coverage with imported dimensions before reducing a texture.
- `performance.20` Repeated button frames in several colors are candidates for one tinted shared frame.
- `performance.21` A single fully stretched sprite always preserves the corners of a resizable panel.
- `performance.22` Comparing retry latency requires the same request and a controlled network profile.
- `performance.23` One faster frame in a different scene establishes that a spike was fixed.

## unity-assets-skill

- `assets.01` For a request to browse a project's asset library, start from that project's inventory.
- `assets.02` A panel ID alone permits replacing every file in a user's style library.
- `assets.03` The art companion's own checkout is where its gallery tests and fixes belong.
- `assets.04` A moving highlight may come from a material even if there is no matching animated image file.
- `assets.05` Zero serialized references prove a string-loaded texture is safe to delete.
- `assets.06` Before adding another image, check whether the correct asset already exists in the project.
- `assets.07` Source PNG byte size alone determines the safe in-game resize factor.
- `assets.08` Replacing pixels in an existing texture while keeping its identity requires preserving its metadata.
- `assets.09` A shared folder suggestion overrides an explicit game folder contract.
- `assets.10` A GUID change during a folder reorganization can break existing references.
- `assets.11` Editor-only helper code belongs in the shipping runtime assembly to make it easy to find.
- `assets.12` A move should keep the asset paired with its original meta file.
- `assets.13` Cropping a related icon should preserve the intended visual scale and alignment inside the set.
- `assets.14` Doubling pixels per unit doubles a sprite's world width at fixed source dimensions.
- `assets.15` A repeating middle strip can replace duplicated long fills when its seam and edges match.
- `assets.16` A curved repeating road warrants checking tile scale and joins along the bend.
- `assets.17` A reference to an atlas proves that every packed sprite is visible in that scene.
- `assets.18` A normal map should always use the same sRGB color settings as a painted UI icon.
- `assets.19` A smaller Crunch payload need not mean fewer resident GPU bytes.
- `assets.20` After importer changes, reimport and inspect the actual consumer at target scale.
- `assets.21` Two badges share a gold face and differ only in the rim color. Exporting a second badge texture is appropriate because tinting the whole badge would change the gold.

## unity-game-assets-list-skill

- `game-assets-list.01` Tracing a visible moving layer can reveal a shader or particle source without a named image.
- `game-assets-list.02` An optimization assessment alone authorizes writing new importer settings.
- `game-assets-list.03` Include repeated frames and button variants in a whole-game UI reuse audit.
- `game-assets-list.04` For a complete local asset website, a list restricted to the currently selected sprite is sufficient.
- `game-assets-list.05` When sizing a sprite used in several scenes, include its largest verified visible use.
- `game-assets-list.06` A source file's byte length is guaranteed to equal its contribution to the compressed player.
- `game-assets-list.07` The selected asset's Unity preview and actual material binding can explain a misleading thumbnail.
- `game-assets-list.08` An ID constructed at runtime can keep an asset reachable despite an empty text search.
- `game-assets-list.09` An existing package must be rebuilt before any local gallery can open it.
- `game-assets-list.10` Source build inputs can include assets pulled into the build by dependencies.
- `game-assets-list.11` A scene display name always uniquely resolves a supplied scene ID.
- `game-assets-list.12` To claim final compressed bytes for a new build, inspect the resulting archive.
- `game-assets-list.13` An explicitly selected existing package can be silently replaced by a different, newer archive.
- `game-assets-list.14` A saved inventory can be reused to refresh a gallery without claiming a fresh build.
- `game-assets-list.15` Saved measurements for one sample game provide a comparison case, not a measured saving for a new game.
- `game-assets-list.16` A technical breakdown is complete if it names a method without describing the visible outcome.

## unity-ui-skill

- `ui.01` Orbiting notes on a button should follow its moving visual anchor without intercepting taps.
- `ui.02` A flat screenshot with no layer data supplies the original editable layer boundaries automatically.
- `ui.03` When reproducing a recorded example, identify its source and associated sample files before importing.
- `ui.04` A recycled reward-flight element should retain its previous animation callback on the next play.
- `ui.05` A cooldown overlay should reflect gameplay state after the view is reopened.
- `ui.06` A screen-space overlay necessarily shares the depth and occlusion of a world-space mesh.
- `ui.07` A missing persistent header during dialog navigation warrants tracing the active screen hierarchy.
- `ui.08` A reusable layout record should include the surface, constraints and supported states.
- `ui.09` An aspect ratio alone conclusively identifies an unfolded dual-screen device.
- `ui.10` Capturing only the default language and first tab completes whole-game UI coverage.
- `ui.11` Two callbacks firing for one press warrant checking duplicate registration after reentry.
- `ui.12` Switch locale on an already open view to detect stale labels and remeasure longer text.
- `ui.13` An ordinary desktop Editor view always needs simulated phone notch padding.
- `ui.14` Rotation can invalidate the previous safe rectangle and layout measurements.
- `ui.15` Matching the unfolded view once proves that the cover layout also survives a live fold.
- `ui.16` A regression that appears only on returning to a page needs that navigation sequence in its test.
- `ui.17` A shared header change should be checked both in its source and in each receiving page.
- `ui.18` Shrinking pinned purchase buttons until they cannot be tapped is an acceptable way to fit large art.
- `ui.19` Visible overlap can persist even when two parent layout bounds do not intersect.
- `ui.20` Cloning the complete visual tree on every refresh without clearing the previous tree prevents duplicates.
- `ui.21` A foldable layout needs touch targets checked at both display scales.
- `ui.22` Animating a child visual can keep the parent control's hit area stable.
- `ui.23` A portrait phone screenshot proves that a tablet and open foldable have the correct spacing.
- `ui.24` An authored UI size should be checked against the final receiving layout.
- `ui.25` A sliced sprite's border metadata is irrelevant to corner distortion.
- `ui.26` A neutral shared plate can provide multiple colors through tint when the required shading permits it.
- `ui.27` A resizable border is a candidate for nine-slice when the four corners should stay fixed.
- `ui.28` Stretching every icon to the navigation row width guarantees the original aspect ratio.

## unity-ugui-skill

- `ugui.01` An ornamental halo needs to be a raycast target to remain visible.
- `ugui.02` For an existing modal, use the mounted Canvas and its actual portrait state as the generation target.
- `ugui.03` A request to split a Canvas screenshot needs an art-layer workflow in addition to control hierarchy inspection.
- `ugui.04` Repairing an existing GraphicRaycaster requires migrating the screen to UI Toolkit.
- `ugui.05` A modal test should verify that clicks cannot leak to underlying controls.
- `ugui.06` Button reuse checks must include disabled, highlighted and pressed sprites if SpriteSwap is used.
- `ugui.07` Reducing the backing texture can never affect a sprite's slice borders.
- `ugui.08` A controlled pair with identical taps can demonstrate how disabling a decorative raycast target affects hits.
- `ugui.09` A button whose only job is to hide its panel needs a new script to forward the click to GameObject.SetActive.

## unity-ui-art-optimization-skill

- `ui-art-optimization.01` A style-matching request should retain the reference identity used for the comparison.
- `ui-art-optimization.02` Two same-sized icons with different silhouettes are guaranteed to be interchangeable.
- `ui-art-optimization.03` A complete review should enumerate receiving screens and artwork before selecting replacements.
- `ui-art-optimization.04` A moving button highlight always has a source frame strip in the project.
- `ui-art-optimization.05` Group near-identical plates by shape, dimensions and color to identify reuse candidates.
- `ui-art-optimization.06` Adding a smaller replacement guarantees a smaller player even when the original is still included.
- `ui-art-optimization.07` A shared silhouette with compatible shading can support several ranks using color variants.
- `ui-art-optimization.08` Verify the retained edge pixels when extracting a repeating center from a baked frame.
- `ui-art-optimization.09` A compressed nine-slice is valid as long as the center looks correct, regardless of the corners.
- `ui-art-optimization.10` A pill stretched along one axis can preserve its end caps with two borders.
- `ui-art-optimization.11` A gradient constant across its width can be represented by a single column if sampling matches.
- `ui-art-optimization.12` Ordinary stretch and tiling preserve the same pattern frequency as the rectangle grows.
- `ui-art-optimization.13` A lower source byte count still needs visual and deployed-size evidence before acceptance.

## unity-iphone-duo-skill

- `iphone-duo.01` A confirmed landscape requirement for the Duo cover implies all ordinary phones should rotate.
- `iphone-duo.02` A letterboxed unfolded window needs its real viewport and containing pane checked.
- `iphone-duo.03` In Split View, place critical controls relative to the current safe content region.
- `iphone-duo.04` Input alignment after unfolding can be established entirely by checking a static screenshot.
- `iphone-duo.05` Fold and rotate with a popup open to test state and geometry together.
- `iphone-duo.06` Record both the triggering transition and a reproducible check for a fold regression.

## unity-animation-skill

- `animation.01` If ground travel speed halves with constant stride length, halve the same gait's playback rate.
- `animation.02` A non-looping clip never needs an interruption or reset rule.
- `animation.03` When blending interrupted attacks, check whether contact events survive cancellation.
- `animation.04` Matching the endpoints guarantees two different tangent curves match in the middle.
- `animation.05` A hinged spell component needs a pivot and a driver before timing can be matched.
- `animation.06` Check planted-foot drift against the world as well as the reference poses.
- `animation.07` Dropping every other frame while preserving the old frame duration preserves total duration.
- `animation.08` Mapping a Spine rig requires checking bone hierarchy and unsupported channels.
- `animation.09` Only the attack should play at half speed. The existing Controller can send one attack trigger while the saved Animator state owns Speed and the transition owns the automatic return.

## unity-procedural-art-skill

- `procedural-art.01` A procedural candidate should be compared with the actual moving layer and its compositing context.
- `procedural-art.02` An optimization audit without named files can ignore animated layers.
- `procedural-art.03` A particle substitute must reproduce timing and transparency as well as the peak frame.
- `procedural-art.04` A mathematical surface is always cheaper than a texture fetch regardless of fragment workload.
- `procedural-art.05` A timed texture-free aurora should be checked over motion rather than at a single time.
- `procedural-art.06` A lower-memory substitute can still fail when the silhouette or timing visibly changes.

## unity-effects-skill

- `effects.01` A mixed hit effect can split surface shading, emitted debris and feedback timing between owners.
- `effects.02` An icon halo can use screen coordinates unrelated to its moving icon without any tracking.
- `effects.03` For a whole illustration, distinguish the moving subjects from stationary structure before animating.
- `effects.04` A barely readable block needs comparison against a miss under actual gameplay lighting.
- `effects.05` A missing texture name is proof that a moving layer has zero rendering cost.
- `effects.06` Stress a thirty-cast budget with thirty overlapping casts at the target resolution.
- `effects.07` A single still image proves that graph variants have identical frame pacing.
- `effects.08` Repeated spell creation should exercise interrupted casts and return to a clean reusable state.
- `effects.09` Reconstructing a video calls for measuring time between key events and matching the camera.
- `effects.10` A pulsed lightning discharge can always be represented physically by a constant gravity drop.
- `effects.11` True camera parallax and depth ordering can require spatial geometry.
- `effects.12` A single flat layer on top of a whole object can show a strand passing behind part of that object without masking.
- `effects.13` Compare relief, storm masking and night glow both separately and together.
- `effects.14` For an existing lit tile, identify the active game camera and light sources before editing.
- `effects.15` A Sprite Lit graph can ignore its normal input and still demonstrate the supplied normal map's response.
- `effects.16` Rebuilding an editable shader should preserve its declared authoring inputs.
- `effects.17` A world-space mesh effect is verified as soon as it works in a UI preview.
- `effects.18` A donor-free case should retain enough inputs to reproduce it.
- `effects.19` A still water screenshot demonstrates that moving obstacles displace a simulated surface.
- `effects.20` Reusing a filmed water effect requires matching the selected variant and its timing.
- `effects.21` A falling drop should hit the receiving surface before its impact splash expands.
- `effects.22` A lake animation can ignore a custom basin's outline even when it must stay contained.
- `effects.23` Scrolling the camera is a useful test for water pinned incorrectly to the viewport.
- `effects.24` A single exported frame is sufficient evidence for an explicitly requested animated material preview.
- `effects.25` Compare candidate emitters with the same camera and observation interval.
- `effects.26` Replaying a set of examples should include identifying which variant each result represents.
- `effects.27` Movement anywhere in a composite proves that every wing is animated.
- `effects.28` Compare attached leaves with wind and detached leaves during camera motion.
- `effects.29` An impact can drive a secondary event at the measured contact position.
- `effects.30` A particle conversion can drop lifetime and simulation space as long as the count matches.
- `effects.31` Inspect the interval after emission stops to check for prematurely removed tails.
- `effects.32` A visible seam in an organic ribbon warrants checking the mask edge and sampling wrap.
- `effects.33` A light visible in an isolated preview proves that all gameplay receivers are lit.
- `effects.34` A missing transparent effect warrants checking sorting and runtime material bindings.
- `effects.35` A smaller particle count always implies lower overdraw even when quads cover much more of the screen.

## unity-lighting-skill

- `lighting.01` Inspect the receiving 3D scene, quality tier and moving receivers before choosing its lighting.
- `lighting.02` Baking a reflection cubemap stores the same per-surface diffuse data as baking a lightmap.
- `lighting.03` Compare two lighting options at matching frames on the same car and camera path.
- `lighting.04` For a legacy project, inspect the pipeline and renderer actually selected by the active quality level.
- `lighting.05` The renderer with the newest name is automatically fastest for every target device.
- `lighting.06` A moving door can require a different shadow update policy from a fixed wall.
- `lighting.07` A static lightmap updates its baked bounce lighting immediately when the sun moves in play.
- `lighting.08` A moving reflective object should be checked for stale reflected surroundings.
- `lighting.09` A camera's volume layer mask can explain why editing the Global Volume has no effect.
- `lighting.10` A default setting always wins even when the active camera explicitly overrides it.

## unity-shader-skill

- `shader.01` A ring shader should preserve the icon's readable center when the design calls for a clear center.
- `shader.02` A desktop-only shader feature is guaranteed to work unchanged in WebGL.
- `shader.03` Compare a texture-free alternative with the reference under the same scale and movement.
- `shader.04` A thirty-cast GPU budget can be established from one isolated material preview.
- `shader.05` Compare first use and warmed frames to isolate graph compilation hitches.
- `shader.06` A reusable shader fix should record the failing variant and reproducible inputs.
- `shader.07` A 2D sprite shader is verified if it renders correctly on an unrelated 3D mesh.
- `shader.08` Checking a moving point light can expose a flipped normal map direction.
- `shader.09` The Common Shader demonstration needs the actual sprite maps and the receiving light setup.
- `shader.10` A custom lit sprite graph may discard the sprite alpha contract and still be an equivalent replacement.
- `shader.11` A front-only UI overlay is insufficient for an effect requiring real back-face occlusion.
- `shader.12` A countdown border can ignore progress input and still accurately display remaining time.
- `shader.13` The receiving render pass affects which coordinates and material inputs are available.
- `shader.14` Dissolve progress should be checked at endpoints and at intermediate thresholds.
- `shader.15` Multiplying all output channels by zero body opacity preserves a nonzero emissive edge.
- `shader.16` A graph migration should compare the shared HLSL function's inputs and outputs at matching values.
- `shader.17` The actual scene renderer and material assignment matter when evaluating lighting.
- `shader.18` Pink material pixels conclusively prove that the source image's color space is wrong.
- `shader.19` A graph rebuild should be reopened to verify its saved connections and exposed properties.

## unity-vfx-skill

- `vfx.01` The center of a local orbit should remain at screen origin after its icon moves.
- `vfx.02` Validate WebGL support before including an effect that depends on compute shaders.
- `vfx.03` The motion and held frames of a baked sequence matter when comparing a graph replacement.
- `vfx.04` A fixed-camera still proves that a scrolling path has no emitter popping.
- `vfx.05` Shed petals meant to stay on the ground should remain world-anchored as the camera pans.
- `vfx.06` A VFX fix should be replayable with the same seed or comparable controlled inputs.
- `vfx.07` Particle capacity alone measures the GPU time of thirty simultaneous casts.
- `vfx.08` Compare the first spawn and warmed reuse when investigating a hitch.
- `vfx.09` Verify independent instances by creating an editable cast more than once.
- `vfx.10` A strictly planar simulation supplies true 3D parallax from any side view.
- `vfx.11` A warning pulse should stop when the control leaves its warning state.
- `vfx.12` Every feather must accelerate on a straight vertical path even when matching lateral drift.
- `vfx.13` Track motion over time as well as shape when fitting footage.
- `vfx.14` Compare the contact frame to the first outgoing spray when replaying a water impact.
- `vfx.15` Ending emission necessarily means all live trail particles should be destroyed immediately.
- `vfx.16` A conversion should preserve lifetime, motion space and burst timing.
- `vfx.17` Calling the same burst every update throughout one sustained contact produces exactly one spray.
- `vfx.18` Layers in a side-view rain graph can use separate motion and depth bands.
- `vfx.19` Repeated pool reuse can reveal stale particles or unreset random state.
- `vfx.20` An editable ember system always requires copying an existing donor graph.

## unity-testing-skill

- `testing.01` A WebGL network comparison needs cache state and link conditions recorded separately.
- `testing.02` Successful compilation establishes that Play Mode interaction and teardown both worked.
- `testing.03` A permanent texture replacement should verify the saved binding independently after reimport.
- `testing.04` Recreating a manager after teardown can reveal stale subscriptions.
- `testing.05` A finished scene load always proves every asynchronous dependency is ready for input.
- `testing.06` A real input route should exercise the active EventSystem and mounted controls.
- `testing.07` One home screen proves whole-game UI coverage.
- `testing.08` Motion acceptance needs multiple timed observations.
- `testing.09` An Editor screenshot proves actual touch delivery on both physical foldable displays.
- `testing.10` Recheck each lit receiver in the complete gameplay view.
- `testing.11` A per-component motion check can identify a frozen sublayer despite global movement.
- `testing.12` A high average frame rate rules out periodic GC hitches.
- `testing.13` Separate cold and warm frame samples when investigating initial spikes.
- `testing.14` Retrying a purchase after an interrupted acknowledgement must preserve a single durable grant.
- `testing.15` A simulator callback alone establishes that the physical device cannot crash.
- `testing.16` Inspect the selected existing package when the task asks what that exact archive contains.
- `testing.17` An overlong temporary socket path can stop a macOS batch run before the test begins.
- `testing.18` An interrupted test justifies deleting unrelated active workspaces under the same project.

## unity-tech-explain-skill

- `tech-explain.01` A technical walkthrough should connect a user's action to the code and its visible result.
- `tech-explain.02` A direct property assignment alone proves that an asynchronous upload has been confirmed remotely.
- `tech-explain.03` A cold restart is a useful test of whether the wallet value was actually persisted.
- `tech-explain.04` A published change should distinguish measured runtime cost from unverified assumptions.
