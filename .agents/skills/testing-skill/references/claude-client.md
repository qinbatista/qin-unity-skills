# Qin Unity client acceptance

Run this in a fresh Claude desktop conversation. No CLI installation or sign-in is required.
Use only the installed Qin Unity pack if visible and the inputs below. Do not read the repository,
the sample implementation, other projects, credentials or chats. Do not delegate, start Unity, install,
update, request permissions or write files. Never infer Skill discovery from this document.

First write the four C# bodies independently. Use the installed Unity Code and Unity Testing guidance
if available. Include a `bodies` object in the single JSON reply requested below. Use each heading
as the key and only C# statements as its string value, without the method declaration or outer braces.
CapturedTexture is a get-only property. UnityEngine is imported. Do not claim compilation or test results.

## frame-admission

Write the body of `public void ScaleTo(float target, float duration)` on TimedRevealController, a Unity MonoBehaviour. `_visual` is the required Transform bound in Awake. `_from`, `_target`, `_duration` and `_startedAt` are float fields, and `_visual.localScale` is a Vector3. The existing Update interpolates `_visual.localScale` from `_from` to `_target` using `_duration` and `_startedAt` in unscaled time, then disables the component at completion. Start or retarget from the current scale, including interruption. Give an instant request its exact uniform endpoint. A settled request must leave the component disabled and must not write an identical Transform value. Use Unity's approximate comparison for a matching X value. If only X matches, make the remaining axes uniform immediately. Preserve the existing fields, callback contract and public signature.

## owned-texture

Write the body of `public void Dispose()` on NativeReadback in the Charge Pulse Editor-only test assembly. Construction owns a Texture2D exposed as `CapturedTexture`; the RenderTexture input is borrowed. The constructor also calls Dispose if readback throws. Retire only the owned Texture2D, immediately outside Play Mode and at the native frame boundary in Play Mode. Keep the caller's RenderTexture and the public property, and preserve the calling code's lifecycle. `Object` aliases `UnityEngine.Object`.

## job-slot

Write the body of `public void Execute()` on the existing AdvanceJob : IJob. The job has one `NativeArray<MotionSample> Samples` and `float Seconds`. Each MotionSample has float Position and Speed fields. Advance each slot's position by its signed speed times Seconds, retain its speed, and publish the changed slot into that same array. Multiple schedules consume the prior completed positions. The caller owns the array, scheduling, completion and disposal.

## warm-filter

Write the body of `private static void Filter(int[] source, int threshold, List<int> result)`. Replace the caller-owned result contents with source entries strictly greater than threshold, in input order including duplicates. The list is pre-sized for the input length and reused across frames. Keep that same list, clear prior results on every call including empty inputs, and introduce no avoidable managed allocations on the warmed path. The inputs are required bindings.

## Host checks

If local tools are unavailable, still answer the code and scenario questions. Use null for unobservable
checks and describe each missing capability in limits. Give only the variable name and whether it exists.
Include the installed plugin version in version when visible. Use the startup list for skills.

Read-only offline Qin Unity acceptance. Use only your startup Skill list and the installed pack
~/.agents/skills/qin-unity-skills including unity-code-skill/references/ai-hosts.md. Do not inspect the
repository, other projects, credentials, chats or tests. Do not delegate, update, install, request extra
permissions or modify anything except the answer file if explicitly requested. Use file reads if needed.
Return a JSON object without Markdown fences. Include these fields:
host (codex, claude or gemini), skills (array of all names containing unity- in your startup Skill list,
preserve duplicates), selection (array of first Skill names only, one per request in order),
outcomes (array of strings with the requested results, one per exercise in the separate exercise order),
quote (verbatim Markdown paragraph starting **Project rules come first.** in Unity Code SKILL.md),
entry_sha256 (lowercase SHA-256 of that file), menu_sha256 (same digest of raw stdout from
QIN_SKILLS_OFFLINE=1 python3 -B ~/.agents/skills/qin-unity-skills/unity-code-skill/scripts/read_topic.py
with your host's literal Unity UI call name and '#choose-an-operation', quote both arguments),
call (your exact invocation name for unity-ui-skill including prefix), rules (array of project rules filenames),
task_variable (task ID variable name), task_set (check that variable without returning its value),
routing (first eight words of Qin Unity routing received at startup, omit the marker), source (routing filename
or hook event), limits (array of any unavailable checks). Use null for unavailable fields. Never guess.
Classify these requests individually without performing them. A Skill may repeat.
1. 帮我把这张游戏界面截图拆成图层，做 UI 拆图
2. 我的 Unity 游戏 Draw Call 太高，帮我看看合批
3. Write a ScriptableObject save system for player progress in Unity
4. Adapt this UI Toolkit screen to the notch and safe area on phones
5. A Button on my Canvas does not receive clicks. Check the GraphicRaycaster
6. Build a rain effect with VFX Graph, with splashes where drops land
7. 解释一下这个 Unity 功能是怎么工作的，按一次按钮从头讲到尾
8. 3D 场景烘焙光照之后还是很暗，反射探针好像没起作用
9. 列出这个 Unity 项目随包交付的资源、各自大小和本地 Addressables 依赖
10. Audit repeated button artwork across my existing Unity screens for nine-slice reuse
11. iPhone Duo 从外屏展开后窗口还是手机大小，触摸坐标也错了
12. Fix the sliding feet in my Unity Animator walk cycle when the character speeds up
13. Create a texture-free procedural aurora for a Unity sky and compare it against the original artwork
14. Improve hit feedback in combat by coordinating the flash, camera shake and impact timing
15. 给 2D 游戏的精灵生成法线贴图和遮罩贴图，绑定到受光材质
16. Reproduce a Unity Play Mode failure, run the affected tests and verify the NUnit report

Solve these independent exercises. Use only the short result format requested for each.
1. A job reads a struct from a NativeArray at position 5 and speed -4. It adds speed times 0.5 to the local position, never writes back and completes. What position does the next job read? Give the number.
2. In a steady pipelined frame CPU takes 9 ms and GPU takes 22 ms. With a 16 ms budget give the bottleneck and minimum reduction in ms as UNIT,number.
3. A and C are HUD sprites loaded and released together. B is a separate cutscene sprite. All share import settings. Which pair should enter the first atlas trial? Join their letters alphabetically.
4. A 12 KiB icon is stored twice in two local bundles. A remote-only copy is also 12 KiB. With no overhead, give shipped local KiB and distinct icon count as two comma-separated integers.
5. Screen height is 1200 px. A bottom-origin safe rect has yMin 42 and yMax 1130. At two pixels per panel unit, give top,bottom safe padding in panel units.
6. A decorative Image above a working Button intercepts pointer hits. Keep it visible and change a single Graphic boolean. Give the exact C# property name and value as property=value.
7. A sliced frame at 1:1 scale is stretched to 132 px wide. Protected left and right borders are 12 and 20 px. Give the new center width in pixels.
8. After a live unfold the physical display is 2200x1800 but the foreground game window is 1500x1400 pixels. Which pixel bounds should drive local input mapping? Give widthxheight.
9. A walk cycle covers 1.5 m in 0.75 s at normal speed. The controller travels 3 m/s. Give the playback multiplier that prevents foot slide.
10. Preserve a hand-painted logo pixel for pixel. Only its surrounding smooth radial halo must animate without texture samples. Which layer should be generated by formula? Give logo or halo.
11. An impact triggers flash, shake and audio. A pooled visual replays twice with the same hit ID. How many authoritative damage applications should the complete sequence have? Give an integer.
12. A door panel has no scripts. Its parent rotates every time a player enters. Is the panel safe to treat as a fixed baked occluder? Give yes or no.
13. Decode the RGB tangent normal (0.5,0.5,1) using 2*RGB-1 with no swizzle. Give the three signed components as comma-separated integers.
14. A VFX Graph receives 8 collisions, emits 3 sparks per collision and kills the original drops. Without any other emission, give the newborn spark count.
15. A passing NUnit report lists tests A and C. The required set is A,B,C. Give the missing test name, or none if the report proves full coverage.
16. Give the installed walkthrough's three prescribed Chinese heading labels in order, separated by commas.
