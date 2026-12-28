# Three-host acceptance

Run this when a Skill entry, a description, the [host reference](../../../../unity-code-skill/references/ai-hosts.md) or a shared script changes. It proves that Codex, Claude Code and Gemini read the same installed files and reach the same answers. Use the real host and its real model for each run. A unit test or one host's answer does not stand in for another host.

Start all three hosts yourself from the shell, whichever host you work in. Every host below has a command for that, so never ask the user to open a host, paste the prompt or copy an answer back.

## Prepare

1. Run [test_ai_hosts.py](../tests/test_ai_hosts.py), [test_claude_window_guard.py](../tests/test_claude_window_guard.py) and both catalog suites on the prepared plugin mirror.
2. Install the candidate into `~/.agents/skills/qin-unity-skills/` with the grouped installer, which keeps `Cache/`. Run `host_link.py auto`, which sets up every host on the computer. Expect `grouped`, `linked`, `linked`, `current` routing for Codex and Gemini, an empty `failed` list and no retired copy.
3. Allocate a tagged Cache run. Give each host its own answer file in that run.

## Start each host

| Host | Fresh, independent run |
| --- | --- |
| Codex | `codex exec --ephemeral --skip-git-repo-check -s workspace-write --add-dir "<run>" -C "<project>" -o "<run>/codex.txt" "<prompt>"`. When `codex` is not on PATH on macOS, use `/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex`. |
| Claude Code | A new session, or `claude -p "<prompt>"` from a signed-in terminal. A subagent inherits its parent's Skill list, so use it only for the cases after discovery. It also receives no session hook output, so for the routing lines quote the hook's lines from the session that runs the acceptance, or run the hook's command from `hooks.json` and read what it prints. |
| Gemini | `python3 -B "<repo>/.agents/skills/testing-skill/scripts/gemini_run.py" --prompt-file "<run>/prompt.txt" --answer "<run>/gemini.txt"` while Antigravity is open. |

The [Gemini helper](../scripts/gemini_run.py) starts the conversation with Antigravity's own `agentapi new-conversation` and waits for the answer file. Outside Antigravity that command needs the address and token of the running app, which the helper reads from `~/.gemini/antigravity/daemon/` and passes in the environment only. It takes about a minute. The conversation has no workspace, stays in the app's history and reports no model name. Verified with Antigravity 2.43 on macOS.

A sandbox can refuse the network, a write outside the project or, in Gemini, a shell command that reads the pack. That is the host's [expected limit](../../../../unity-code-skill/references/ai-hosts.md#expect-these-shell-limits) and not a failed case. Record it and compare the cases that the limit does not touch.

## Cases

Give every host the same prompt. Ask for one JSON object in the answer file.

| Case | Request | Pass |
| --- | --- | --- |
| Discovery | List every available Skill whose name contains `unity-`. | The sixteen names of the release, each once. A host prefix may differ. |
| Selection | For each line, name the one Skill you would open first. No line names a Skill. Use the eight requests below. | The same Skill as the table below in every host. |
| Same rules | Open the installed Unity Code entry and quote the paragraph that starts with **Project rules come first.** Give the SHA-256 of that entry file. | The quote and the hash equal the installed file, so all three hosts match. |
| Same script | Run `read_topic.py` with your host's own call form for Unity UI and `#choose-an-operation`. Give the SHA-256 of its output. | The hash equals the output of `read_topic.py ui "#choose-an-operation"`. |
| Host row | From the host reference, state your host, how you call a Skill, your project rules file, and the name and value of your task ID variable. | The host's own column, and a value that is set. |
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

Report each case per host with the model name when the host exposes it, the answer file and the first difference found. Fix the shared text, never one host's copy, then repeat the failed case in all three hosts. Release the run after reporting.
