# Three-host acceptance

Run this for every release, including reference-only changes. The [publication workflow](../../../../.github/workflows/publish-plugin.yml) builds the candidate mirror and tests discovery, routing, install, update and scoring on pull requests and pushes to `master`. Live sessions run only on the maintainer's machine. Ordinary installation, first use and CI never invoke models for these checks.

## Prepare

1. Stage the release sources and [prepare the plugin mirror](../../../../skills/ai-index/rules/repository.md). Run the [package tests](../SKILL.md#run-focused-checks), [host tests](../tests/test_ai_hosts.py), [window guard](../tests/test_claude_window_guard.py), [updater](../tests/test_skill_pack_update.py) and [acceptance tests](../tests/test_host_acceptance.py).
2. Use an authorized checkout and a [tagged workspace](../../../../unity-code-skill/references/unity-cli.md#unity-cli-and-recording-output-locations). Follow the machine’s testing policy. Keep manual hosts available and leave their login and model calls to the user unless explicitly requested.

## Start each host

```text
python3 -B "<repo>/.agents/skills/testing-skill/scripts/host_acceptance.py" --run "<run>" --install-candidate
```

With `--install-candidate`, the [runner](../scripts/host_acceptance.py) uses the grouped installer on the prepared Git index when the installed bytes differ. It protects local edits, keeps Cache, records the candidate as today's installation and runs `host_link.py auto`. Omit the flag to check an existing matching installation. Review any retired copies or failed links before proceeding.

The command above verifies the package without starting a model. After the final install, run the machine’s designated acceptance command once if configured. Keep that call separate from daily updates. For additional authorized model comparisons, omit `--install-candidate` and select only the requested hosts, for example `--host codex --host gemini`. Each selected host uses quota. Use `--host claude` only when requested.

For live comparisons the runner uses the six discovery and routing cases below. It tries Codex on PATH or inside the macOS app, Claude Code on PATH or in the macOS desktop installation, and the [Gemini helper](../scripts/gemini_run.py) in running Antigravity. Each host gets the same requests in a new session and a separate answer file. Claude's startup events can prove discovery and routing even if model access fails. Gemini creates a conversation in the app's history and reports no model name. The helper sends its token only through the child environment.

Read the JSON per host. For a live run, exit 0 means every selected case passed, 1 means a mismatch, and 2 means at least one blocked case with no mismatch. Review the answer files for details. Keep login failures, missing tools and [sandbox limits](../../../../unity-code-skill/references/ai-hosts.md#expect-these-shell-limits) visible. Never count a blocked host as passed or substitute another host's answers. Run the separate [C# writing regression](codex-writing-regression.md) for authorized models when required.

## Cases

Give every host the same prompt. Ask for one JSON object in the answer file.

| Case | Request | Pass |
| --- | --- | --- |
| Discovery | List every available Skill whose name contains `unity-`. | All names in the release list, each once. A host prefix may differ. |
| Selection | For each line, name the one Skill you would open first. No line names a Skill. Use the eight requests below. | The same Skill as the table below in every host. |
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

## Report

Report each case per host with the model name when the host exposes it, the answer file and the first difference found. Fix the shared text, never one host's copy, then repeat the failed case on authorized hosts. Release the run after reporting.
