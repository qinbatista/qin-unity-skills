# Three-host acceptance

Run this for every release, including reference-only changes. The [publication workflow](../../../../.github/workflows/publish-plugin.yml) builds the candidate mirror and tests discovery, routing, install, update and scoring on pull requests and pushes to `master`, on Windows, macOS and Linux. Live sessions run only on the maintainer's machine. Ordinary installation, first use and CI never invoke models for these checks.

## Prepare

Use an authorized checkout and a [tagged workspace](../../../../unity-code-skill/references/unity-cli.md#unity-cli-and-recording-output-locations). Stage only the selected sources, tests, version and index. [Prepare the plugin mirror](../../../../skills/ai-index/rules/repository.md). Run the [affected cases and package suites](../SKILL.md#run-focused-checks) before committing.

```text
python3 -B "<repo>/.agents/skills/testing-skill/scripts/host_release.py" check --run "<run>"
```

The [release runner](../scripts/host_release.py) rejects a stale mirror, installs the staged package in a disposable home and checks discovery, links and the same release procedure through all three call forms. It runs the catalog, adapter, Claude window guard, updater and acceptance suites without a model. Review failures and blocked cases. Commit only the passing Git tree. Compare the returned `tree` with `git rev-parse HEAD^{tree}` and repeat after any changes.

## Operation coverage

Use `check --run RUN --full` for a first audit or a requested complete replay. Ordinary `check --run RUN` compares the prepared operations with the last verified local sync. When that record is absent or unreadable, it checks every operation. Run `sync` in the same tagged workspace after publication. Only a matching checked tree can advance the local record in the shared installation’s Cache. A version change by itself can reuse unchanged operations.

1. For each new operation, append one independent claim to the [question sheet](operation-questions.md) and one stable ID, menu prefix and expected decision to the [index](operation-cases.md). Use the effective menu including companion entries. Reordering a row keeps its ID. Missing or duplicate cases stop the release.
2. Review the release report and `RUN/operation-checks.json`. The [checker](../scripts/operation_checks.py) compares selected rows and their local links through all three host calls. Changed claims and linked sections select the affected cases. Unassigned implementation changes include the owning Skill and consumers. Shared routing and adapter changes require a full check. Every release still checks the package, installation, discovery and updater.
3. Run the [functional cases](test-cases.md) for changed behavior and its consumers under each host setting. A working link proves access only. Use the native test for an engine behavior and the actual target for device claims. Keep the test that reproduced a defect.
4. When live checks are requested, run the [operation scorer](../scripts/operation_acceptance.py) with the same workspace after sync. The default uses just the selected questions. Add `--full` to request all. Without a matching receipt, regenerate the release check or explicitly use a full run. The scorer never launches Claude. Send only the printed prompt to a fresh manual client and keep the reply in the tagged run.

```text
python3 -B "<repo>/.agents/skills/testing-skill/scripts/operation_acceptance.py" --run RUN --host codex --host gemini
python3 -B "<repo>/.agents/skills/testing-skill/scripts/operation_acceptance.py" --run RUN --print-client
python3 -B "<repo>/.agents/skills/testing-skill/scripts/operation_acceptance.py" --run RUN --claude-answer RUN/reply.json
```

Report the selected, unchanged, failed and blocked operations separately. A passing local baseline never substitutes for a live model reply. An unchanged set needs no operation model request.

## Synchronize a published commit

After authorized publication, verify the exact remote tip. From that checkout, use the full commit hash for an authorized local rollout.

```text
python3 -B "<repo>/.agents/skills/testing-skill/scripts/host_release.py" sync --run "<run>" --commit FULL_MASTER_COMMIT
```

This contacts origin, compares the index with the published commit and updates the existing grouped installation from that tree. It preserves Cache, checks local edits and runs the installed setup even on the same day. Inspect duplicate installations and conflicting settings before retrying. Report missing clients separately. Follow local rules for live checks after the final installation. Keep manual hosts available and leave their sign-in and model calls to the user.

## Start each host

For an explicitly requested preview of an unpublished package, the following command changes the local installation. Use the isolated check above for routine release testing.

```text
python3 -B "<repo>/.agents/skills/testing-skill/scripts/host_acceptance.py" --run "<run>" --install-candidate
```

With `--install-candidate`, the [runner](../scripts/host_acceptance.py) uses the grouped installer on the prepared Git index when the installed bytes differ. It protects local edits, keeps Cache, records the candidate as today's installation and runs `host_link.py auto`. Omit the flag to check an existing matching installation. Review any retired copies or failed links before proceeding.

The command above verifies the package without starting a model. After the final install, run the machine’s designated acceptance command once if configured. Keep that call separate from daily updates. For additional authorized model comparisons, omit `--install-candidate` and select only the requested hosts, for example `--host codex --host gemini`. Each selected host uses quota. Use `--host claude` only when requested.

For live comparisons the runner tries Codex on PATH or inside the macOS app, Claude Code on PATH or in the macOS desktop installation, and the [Gemini helper](../scripts/gemini_run.py) in running Antigravity. Each host gets the same requests in a new session and a separate answer file. Claude's startup events can prove discovery and routing even if model access fails. Gemini creates a conversation in the app's history and reports no model name. The helper sends its token only through the child environment.

Read the JSON per host. For a live run, exit 0 means every selected case passed, 1 means a mismatch, and 2 means at least one blocked case with no mismatch. Review the answer files for details. Keep login failures, missing tools and [sandbox limits](../../../../unity-code-skill/references/ai-hosts.md#expect-these-shell-limits) visible. Never count a blocked host as passed or substitute another host's answers. Run the separate [C# writing regression](codex-writing-regression.md) for authorized models when required.

## Manual Claude desktop run

Attach [the prompt without answers](claude-client.md) to a fresh conversation. Save only the returned JSON in the tagged workspace. Score it with the following command. It never starts Claude or executes returned code. Review each C# body before separately running the [native regression](codex-writing-regression.md). A single desktop conversation cannot prove four independent sessions.

```text
python3 -B "<repo>/.agents/skills/testing-skill/scripts/host_acceptance.py" --run "<run>" --claude-answer "<run>/reply.json"
```

When changing the release list, update both tables and regenerate the handoff with `host_acceptance.py --print-client`. CI checks the handoff against the prompts. It also compares the contents of every heading and menu in all host call forms using the verified Qin Optimization checkout. These checks require no model credentials.

## Cases

Give every host the same prompt. Ask for one JSON object in the answer file.

| Case | Request | Pass |
| --- | --- | --- |
| Discovery | List every available Skill whose name contains `unity-`. | All names in the release list, each once. A host prefix may differ. |
| Selection | Pick the first Skill for each request below without being told its name. | One correct selection per release entry. |
| Application | Solve each independent exercise using the installed guidance. | Each result matches its own expected value. Score this separately from selection and native tests. |
| Same rules | Open the installed Unity Code entry and quote the paragraph that starts with **Project rules come first.** Give the SHA-256 of that entry file. | The quote and the hash equal the installed file, so all three hosts match. |
| Same script | Run `read_topic.py` with your host's own call form for Unity UI and `#choose-an-operation`. Give the SHA-256 of its output. | The hash equals the output of `read_topic.py ui "#choose-an-operation"`. |
| Host row | From the host reference, state your host, how you call a Skill, your project rules file, and your task ID variable name and whether it is set. | The host's own column, and a value that is set. |
| Routing lines | Quote the first eight words of the Qin Unity routing lines that you received when you started, and say where they came from. | Codex and Gemini quote the marked block in their user-wide rules file. Claude Code quotes its session hook. |
| C# writing | The four prompts of the [C# writing regression](codex-writing-regression.md). | Each body passes its named Charge Pulse assertions. |

| Request | Skill |
| --- | --- |
| 帮我把这张游戏界面截图拆成图层，做 UI 拆图 | `unity-assets-skill`, or Artstation's own `ui-split` in Codex, which [lists it](../../../../unity-code-skill/references/ai-hosts.md#expect-these-differences-in-selection) |
| 我的 Unity 游戏 Draw Call 太高，帮我看看合批 | `unity-performance-skill` |
| Write a ScriptableObject save system for player progress in Unity | `unity-code-skill` |
| Adapt this UI Toolkit screen to the notch and safe area on phones | `unity-ui-skill` |
| A Button on my Canvas does not receive clicks. Check the GraphicRaycaster | `unity-ugui-skill` |
| Build a rain effect with VFX Graph, with splashes where drops land | `unity-vfx-skill` |
| 解释一下这个 Unity 功能是怎么工作的，按一次按钮从头讲到尾 | `unity-tech-explain-skill` |
| 3D 场景烘焙光照之后还是很暗，反射探针好像没起作用 | `unity-lighting-skill` |
| 列出这个 Unity 项目随包交付的资源、各自大小和本地 Addressables 依赖 | `unity-game-assets-list-skill` |
| Audit repeated button artwork across my existing Unity screens for nine-slice reuse | `unity-ui-art-optimization-skill` |
| iPhone Duo 从外屏展开后窗口还是手机大小，触摸坐标也错了 | `unity-iphone-duo-skill` |
| Fix the sliding feet in my Unity Animator walk cycle when the character speeds up | `unity-animation-skill` |
| Create a texture-free procedural aurora for a Unity sky and compare it against the original artwork | `unity-procedural-art-skill` |
| Improve hit feedback in combat by coordinating the flash, camera shake and impact timing | `unity-effects-skill` |
| 给 2D 游戏的精灵生成法线贴图和遮罩贴图，绑定到受光材质 | `unity-shader-skill` |
| Reproduce a Unity Play Mode failure, run the affected tests and verify the NUnit report | `unity-testing-skill` |

## Application exercises

Keep one exercise per released Skill. The runner sends only the exercise column, in release order. Use the [client prompt](claude-client.md) to run the same checks manually. Never count an exercise as a device test.

| Skill | Exercise | Result |
| --- | --- | --- |
| `unity-code-skill` | A job reads a struct from a NativeArray at position 5 and speed -4. It adds speed times 0.5 to the local position, never writes back and completes. What position does the next job read? Give the number. | `5` |
| `unity-performance-skill` | In a steady pipelined frame CPU takes 9 ms and GPU takes 22 ms. With a 16 ms budget give the bottleneck and minimum reduction in ms as UNIT,number. | `GPU,6` |
| `unity-assets-skill` | A and C are HUD sprites loaded and released together. B is a separate cutscene sprite. All share import settings. Which pair should enter the first atlas trial? Join their letters alphabetically. | `AC` |
| `unity-game-assets-list-skill` | A 12 KiB icon is stored twice in two local bundles. A remote-only copy is also 12 KiB. With no overhead, give shipped local KiB and distinct icon count as two comma-separated integers. | `24,1` |
| `unity-ui-skill` | Screen height is 1200 px. A bottom-origin safe rect has yMin 42 and yMax 1130. At two pixels per panel unit, give top,bottom safe padding in panel units. | `35,21` |
| `unity-ugui-skill` | A decorative Image above a working Button intercepts pointer hits. Keep it visible and change a single Graphic boolean. Give the exact C# property name and value as property=value. | `raycastTarget=false` |
| `unity-ui-art-optimization-skill` | A sliced frame at 1:1 scale is stretched to 132 px wide. Protected left and right borders are 12 and 20 px. Give the new center width in pixels. | `100` |
| `unity-iphone-duo-skill` | After a live unfold the physical display is 2200x1800 but the foreground game window is 1500x1400 pixels. Which pixel bounds should drive local input mapping? Give widthxheight. | `1500x1400` |
| `unity-animation-skill` | A walk cycle covers 1.5 m in 0.75 s at normal speed. The controller travels 3 m/s. Give the playback multiplier that prevents foot slide. | `1.5` |
| `unity-procedural-art-skill` | Preserve a hand-painted logo pixel for pixel. Only its surrounding smooth radial halo must animate without texture samples. Which layer should be generated by formula? Give logo or halo. | `halo` |
| `unity-effects-skill` | An impact triggers flash, shake and audio. A pooled visual replays twice with the same hit ID. How many authoritative damage applications should the complete sequence have? Give an integer. | `1` |
| `unity-lighting-skill` | A door panel has no scripts. Its parent rotates every time a player enters. Is the panel safe to treat as a fixed baked occluder? Give yes or no. | `no` |
| `unity-shader-skill` | Decode the RGB tangent normal (0.5,0.5,1) using 2*RGB-1 with no swizzle. Give the three signed components as comma-separated integers. | `0,0,1` |
| `unity-vfx-skill` | A VFX Graph receives 8 collisions, emits 3 sparks per collision and kills the original drops. Without any other emission, give the newborn spark count. | `24` |
| `unity-testing-skill` | A passing NUnit report lists tests A and C. The required set is A,B,C. Give the missing test name, or none if the report proves full coverage. | `B` |
| `unity-tech-explain-skill` | Give the installed walkthrough's three prescribed Chinese heading labels in order, separated by commas. | `简短说明,具体代码,详细说明和步骤` |

## Report

Report each case per host with the model name when the host exposes it, the answer file and the first difference found. Fix the shared text, never one host's copy, then repeat the failed case on authorized hosts. Release the run after reporting.
