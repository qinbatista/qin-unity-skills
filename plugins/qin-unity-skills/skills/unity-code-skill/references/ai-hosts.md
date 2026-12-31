# Codex, Claude Code and Gemini

One repository and one installed copy serve Codex, Claude Code and Gemini in Antigravity. Every rule, menu, script and check applies in all three. Each host selects a Skill from the `name` and `description` at the top of its `SKILL.md`, so the same request opens the same Skill.

## Find your host

Where the text names something that a host provides, use the column for the host you are running in.

| The text says | Codex | Claude Code | Gemini in Antigravity |
| --- | --- | --- | --- |
| Call a Skill by name | `$unity-ui-skill`, or `$qin-unity-skills:unity-ui-skill` from the native plugin | `/qin-unity-skills:unity-ui-skill` | Name `unity-ui-skill` in the request. There is no call prefix. |
| The installed pack, `<pack>` | `~/.agents/skills/qin-unity-skills/`, or the native plugin's `skills` directory | `~/.agents/skills/qin-unity-skills/`, read in place through `~/.claude/skills/qin-unity-skills/skills` | `~/.agents/skills/qin-unity-skills/`, read in place |
| The project's rules file | `AGENTS.md` | `CLAUDE.md` and `AGENTS.md` | `GEMINI.md` and `AGENTS.md` |
| User-wide instructions | `~/.codex/AGENTS.md`, or `developer_instructions` in `~/.codex/config.toml` | `~/.claude/CLAUDE.md` | `~/.gemini/GEMINI.md` |
| The task ID, for `--task` and Cache run names | `CODEX_THREAD_ID` | `CLAUDE_CODE_SESSION_ID` | `ANTIGRAVITY_CONVERSATION_ID` |
| A fresh, independent run | `codex exec --ephemeral` | A subagent with a clean context, or `claude -p` where the CLI is signed in | A new conversation. `agentapi new-conversation` starts one from a shell while Antigravity is open. |
| Picker name and starter prompt | `agents/openai.yaml` in each Skill | Not read | Not read |

The [section reader](../scripts/read_topic.py) accepts all of these names. `ui`, `unity-ui-skill`, `$unity-ui-skill`, `$qin-unity-skills:unity-ui-skill` and `/qin-unity-skills:unity-ui-skill` open the same menu.

A path that starts with `~/.agents/skills/qin-unity-skills/` in an example means `<pack>`. It exists on a computer with the grouped installation, whichever host runs the command.

## Expect these differences in selection

Every host selects a Skill from its `name` and `description`, and the [task menu](global-skill-routing.md#choose-by-task) is the common route when the choice is unclear. Two host behaviours change what the list shows.

- Codex lists names and paths without descriptions when many Skills are installed. It then selects by name, so keep each name telling and keep the routing lines in its [user-wide instructions](global-skill-routing.md#require-routing-across-projects). Claude Code and Gemini show the descriptions.
- Codex scans the installation in depth, so it also lists the companion projects' own Skills under `<pack>/Cache/`, such as Artstation's `ui-split`. Claude Code and Gemini list the sixteen Skills only. A request to split a UI opens that `ui-split` file directly in Codex and through `unity-assets-skill` in the other two. Both arrive at the same file.

## Read the placeholders in commands

Commands in the references use the same placeholders in every host.

| Placeholder | Meaning |
| --- | --- |
| `<pack>`, `$PACK` | The installed pack in [Find your host](#find-your-host). |
| `<skill>`, or a path such as `scripts/read_topic.py` | The folder of the Skill whose text you are reading. |
| `python3`, `qin-python` | The Python that the [selector](unity-cli.md#check-tools-and-dependencies) prints. Use `py -3` on Windows. When a script needs Pillow, NumPy or UnityPy, use the `.venv` of the companion project that owns it. |
| `$UNITY_TASK_RUN`, `<run>` | The tagged Cache run of the current task, from the [workspace helper](unity-cli.md#unity-cli-and-recording-output-locations). |
| `<task>` | The task ID in [Find your host](#find-your-host). |

## Share the companion projects

Qin Optimization, Qin Artstation and Qin Game Enhancement each keep one checkout under `<pack>/Cache/`. Every host uses that checkout, so an edit there reaches all three. Check `git status` first and keep work that is already in progress.

Qin Artstation produces native PNGs through the signed-in Codex CLI in every host. That sends the full image to the service and uses its quota, so ask before the first run from Claude Code or Gemini.

## Expect these shell limits

The same command can be refused by one host and allowed by another. These results come from macOS with Codex CLI 0.180, Claude Code 2.1 and Antigravity 2.43, each with its default settings.

| Command needs | Codex, `workspace-write` sandbox | Claude Code | Gemini, terminal sandbox |
| --- | --- | --- | --- |
| A write outside the project, such as `<pack>/Cache/` | Refused | Allowed | Refused |
| A shell command that reads or runs a file under `<pack>` | Allowed | Allowed | Refused. The host's file tool still reads the pack. |
| The network, such as GitHub | Refused | Allowed | Refused |
| A loopback port for a local preview | Refused | Allowed | Allowed |

The first-use update check, the [host setup](#install-for-each-host), the companion checkouts under `<pack>/Cache/`, the local preview servers and, in Gemini, every pack script need these. When the host refuses one, ask it to run that single command outside its sandbox, which can prompt the user. If that is declined, continue with the local files as the Skill entry says, and report the step that was skipped. Never change the user's sandbox or approval settings to get past a refusal.

Claude Code also runs this pack's three [hooks](../assets/claude/hooks/hooks.json). One adds the Unity routing lines when a session starts. One refuses a command that would open a Unity window. One checks each C# file after it is written and returns any broken [runtime cost rule](unity-csharp-rules.md#runtime-cost-rules) to the model. Codex and Gemini run no hook. Their routing lines tell them to run the same [checker](unity-csharp-rules.md#run-the-source-checker) after every C# change. They take the same routing from [user-wide instructions](global-skill-routing.md#require-routing-across-projects), which the [host setup](#install-for-each-host) writes, and the same window rule from [the text](background-only.md). Follow both the same way in every host.

## Work, debug and test in your host

The task, the rules and the acceptance evidence are the same in every host. The way to reach them differs. Use your host's column when you open a Skill, write debug code and run a real test.

| Step | Codex | Claude Code | Gemini in Antigravity |
| --- | --- | --- | --- |
| Open a Skill | Call `$unity-…-skill`. With many Skills installed the list shows names only, so pick by name and confirm in the [task menu](global-skill-routing.md#choose-by-task). | Call it with the Skill tool as `qin-unity-skills:unity-…-skill`. The list shows descriptions. | There is no Skill tool. Read the listed `SKILL.md` with the file tool, then the sections it links. |
| Read a reference or a script | Shell or file tool | Shell or file tool | File tool. A shell command cannot read `<pack>` inside the sandbox. |
| Run a pack script, such as `read_topic.py` or a replay | Run it. It works inside the sandbox while it stays offline and writes only in the project. | Run it. | Ask to run that one command outside the sandbox, then run it unchanged. |
| Take the daily update, `skill_pack_update.py use` | It needs the network and writes `<pack>/Cache/`, so ask to run that one command outside the sandbox. | Run it. | Ask to run that one command outside the sandbox. |
| Write debug code and scratch | A tagged run under the project's `Cache/`, never the system temp folder or `<pack>` | The same | The same. It is also the only place the sandbox lets a command write. |
| Run Unity tests, builds and captures | The [workspace helper](unity-cli.md#unity-cli-and-recording-output-locations) with the batch commands in [background-only work](background-only.md#choose-the-command). Unity writes outside the project and can need the network, so ask to run the launch outside the sandbox. | The same commands. The window guard refuses a launch without `-batchmode`. | The same commands, outside the sandbox on approval. |
| Preview a local page | Open the file URL. A loopback server is refused. | The built-in browser on a loopback URL or a file URL | A loopback URL or a file URL |
| Get an independent check | `codex exec --ephemeral` | A subagent with a clean context. The pack's `unity-runtime-reviewer` agent does the closing [runtime cost review](../../unity-performance-skill/SKILL.md#review-every-unity-task). | A new conversation, started with `agentapi new-conversation` |
| Take the host setup, `host_link.py auto` | It writes outside the project, so ask to run that one command outside the sandbox. | Run it. | Ask to run that one command outside the sandbox. |
| See an updated Skill | The text is read in place, so it is current at once. Start a new thread to list a new Skill. | The same. The Skill list is fixed when the session starts. | The same, in a new conversation. |
| Report the model | The host states it. | The host states it. | The host does not expose it. Say so and do not guess. |

Write debug code against the game's real path in every host: reproduce the fault with the smallest native test, read the result file, then change the owner. A host that cannot run a step reports that step as not run. It never replaces the step with a guess or with another host's result.

## Release one change to every host

1. Start from any supported host. Edit the owning source in `qinbatista/qin-unity-skills`. Keep shared behavior in one place and host mechanisms here. Leave installed files and generated copies to their owners.
2. Before committing, prepare the staged package and [check all three adapters locally](https://github.com/qinbatista/qin-unity-skills/blob/master/.agents/skills/testing-skill/references/host-acceptance.md#prepare). For the first release check every menu operation. Later, [test changed operations and their consumers](https://github.com/qinbatista/qin-unity-skills/blob/master/.agents/skills/testing-skill/references/host-acceptance.md#operation-coverage) on all three hosts. Keep installation and discovery checks for every release. A new operation needs a question, an answer and a functional test for its behavior. Stop on a mismatch. Fix the source, rebuild and rerun after any change, including upstream integration.
3. [Submit the verified tree](contributing.md#submit-a-skill-change). Read back the full commit on `master`. For an authorized local rollout, use the release runner's `sync --commit` from that checkout even if today's check already ran. Verify the existing shared copy, host links and routing. Preserve local edits and Cache.
4. Report local verification, installed version and live client results separately. Follow the machine's manual testing policy. Other computers get the release on their next eligible [daily check](skill-pack-updates.md#automatic-updates-in-codex) or an explicit sync. Reopen updated Skills and start a fresh session if a client caches discovery.

## Install for each host

Install the pack once with its own [grouped installer](skill-pack-updates.md#grouped-installation), whichever host runs the command. That is the one shared copy. The installer then runs the host setup. It finds every AI host on the computer and adapts each one, so nobody has to say which host is in use. Run the setup again at any time.

```text
python3 -B "<pack>/unity-code-skill/scripts/host_link.py" auto
```

The three hosts then read that one copy in place. They always run the same version and one update reaches all of them.

| Host | What `auto` does |
| --- | --- |
| Codex | Found by `~/.codex/`, or `CODEX_HOME`. It needs no link, because Codex finds `~/.agents/skills/qin-unity-skills/` by itself. `auto` adds the routing lines to `~/.codex/AGENTS.md`. The [native plugin](skill-pack-updates.md#native-plugin) is the alternative for Codex alone. |
| Claude Code | Found by `~/.claude/`, or `CLAUDE_CONFIG_DIR`. `auto` creates the plugin folder `~/.claude/skills/qin-unity-skills/`, whose `skills`, `hooks` and `agents` are links into the pack. On Windows it uses junctions where links need extra rights, and writes a `hooks.json` that starts the installed Python without a shell. On each session start the hook reads the same two routing blocks as Codex and Gemini, then adds Claude and project details. It leaves the user's rules file alone. |
| Gemini | Found by `~/.gemini/config/`. `auto` adds the pack folder to `entries` in `~/.gemini/config/skills.json`, keeps every other entry, and adds the routing lines to `~/.gemini/GEMINI.md`. |

A host that is not installed is reported as `not_installed` and left alone. Start a new session or conversation in a host that `auto` has just set up, because each host lists its Skills when it starts.

`auto` is safe to repeat and changes only what is missing or out of date. It prints one JSON object with `changed`, `failed` and the state of every host. It exits with 1 when a step failed, such as a folder at the link's path that the script did not create.

The [routing lines](global-skill-routing.md#require-routing-across-projects) go into one marked block that starts with `<!-- qin-unity-skills routing`. Every other line of the rules file stays as it is. Lines that were pasted by hand count as present and are not written twice.

No request is needed after the first setup. The [first eligible task](skill-pack-updates.md#automatic-updates-in-codex) each day checks the shared installation in whichever host starts work first. The updater also runs host setup. It links a host that was installed later and refreshes routing lines that a release changed. It prints `adapted:` with each change. A [sandboxed shell](#expect-these-shell-limits) can refuse the write. The check then names the step it skipped, so ask to run `auto` once outside the sandbox.

`status` reads the installed version, the three hosts and the routing lines without changing anything. `link claude` and `link gemini` set up one host. `unlink claude`, `unlink gemini` and `unlink codex` remove only what this script added, including its routing block. Use `py -3` on Windows.

`status` also lists `retired_copies`. These are the earlier per-host packs, `qin-claude-unity-skill` and `qin-gemini-unity-skills`. Remove them once the host is linked, because a second copy shows every Skill twice and can run an older version.

Change a Skill only in `qinbatista/qin-unity-skills`. It is the single source for every host, and the next update replaces the installed copy.

## Support every operating system

Every new or changed Skill, rule, hook and script works in Codex, Claude Code and Gemini and on Windows, macOS and Linux. The computer and the host that you write on never set the limit. Accept a narrower scope only when the user asks for it or the tool exists on one system, such as Xcode or Metal. Then name the limit in the Skill text, stop with a clear message on the other systems and say what still works there.

Before writing, list everything the change takes from the host or the system. Cover each part that applies.

| Part | Rule |
| --- | --- |
| Command | Give `python3 -B` for macOS and Linux and `py -3 -B` for Windows. Quote every path. |
| Script | Ship one Python entry point and no shell, batch or PowerShell file. Start child Python with `sys.executable`. Pass argument lists and never `shell=True`. Use [hidden_process.py](../scripts/hidden_process.py) so Windows shows no console. |
| Files | Build paths with `pathlib` from `Path.home()` or an argument. Name `encoding="utf-8"` in every text read and write. Add `newline="\n"` when bytes are compared. Read a hook's input from `sys.stdin.buffer`. Print JSON with its default ASCII escapes, or call `sys.stdout.reconfigure(encoding="utf-8")` first, because a Windows pipe uses the local code page. Avoid file names that differ only by case or that Windows rejects. |
| Links | Windows limits symbolic links to administrators and Developer Mode. Fall back to a junction or a generated copy, as [host_link.py](../scripts/host_link.py) does. |
| System calls | Test `os.name` or `sys.platform` before a call or module that one system owns, such as `fcntl`, `os.killpg` or `winreg`. Give each system its branch or a clear error. |
| Tools | Find a program on PATH or in the project's settings. Give the Unity Editor location for each system. |
| Hooks | Only Claude Code runs them, so state the same rule in the text for Codex and Gemini. A shell command in a hook can fail on Windows, where `python3` or Git Bash may be missing. The host setup writes the Windows form. |

[test_platforms.py](https://github.com/qinbatista/qin-unity-skills/blob/master/.agents/skills/testing-skill/tests/test_platforms.py) rejects code, files and pages that break these rules. The [publication workflow](https://github.com/qinbatista/qin-unity-skills/blob/master/.github/workflows/publish-plugin.yml) runs the package suites on all three systems before a release. Report each host and system that a change did not run on as untested. A passing scan is no proof of a real run.

## Write Skill text for every host

Apply these when adding or changing a Skill, a reference or a script in this pack.

1. Keep the frontmatter to `name` and `description`. The name equals the folder name. The description stays under 1024 characters and says when to use the Skill, because it is all that a host reads before selection.
2. Keep existing headings and file paths, including the few that name Codex, because links and the topic reader depend on them. State under such a heading that it applies to every host.
3. Name a host mechanism by its role and link to [Find your host](#find-your-host). Write "the project's rules file", "call the Skill by name" and "the task ID". Put a host's own command, file or variable only in this reference, or in a host-only file. Codex has `agents/openai.yaml` in each Skill. Claude Code has `unity-code-skill/assets/claude/` and the two `claude_*.py` hook scripts.
4. State every rule in the text. A hook, a picker entry or a subagent exists in some hosts only, so it can enforce a rule but never be the one place that states it.
5. Write commands as `python3 -B "<script>"` with paths relative to the Skill folder or to `<pack>`. On a page with such a command, say to use `py -3` on Windows or link to this reference. Leave out a host's tool names, such as its shell or patch tool.
6. Expect a sandbox. Say what a command writes outside the project and whether it needs the network, and say how to continue when it is refused.
7. [Support every operating system](#support-every-operating-system) in each command, script and hook.
8. [Verify the three hosts](#verify-the-three-hosts) before delivery.

## Verify the three hosts

Check the three adapters on every update. Use the machine's designated acceptance command after installation. For authorized live comparisons, give each host the same requests in a fresh, independent run. Respect manual testing and sign-in boundaries. Report unavailable checks separately.

1. The host lists every released Skill exactly once.
2. An ordinary request that names no Skill selects the same Skill in each host.
3. The host quotes the same rule from the installed files and runs the same script with the same output.
4. The host resolves its own column in [Find your host](#find-your-host).
5. The host quotes the routing lines that it received when it started.

The [host acceptance procedure](https://github.com/qinbatista/qin-unity-skills/blob/master/.agents/skills/testing-skill/references/host-acceptance.md) has the requests, the commands for each host and the expected answers.
