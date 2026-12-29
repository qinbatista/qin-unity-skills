# Qin Unity Skill pack

## Automatic updates in Codex

This heading keeps its name for existing links. The procedure is the same in Codex, Claude Code and Gemini.

For the shared installation, the [task instructions](global-skill-routing.md#require-routing-across-projects) call the installed [updater](../scripts/skill_pack_update.py) with `use` before work starts. The first eligible local task in any host checks for updates for all three, even on a non-Unity task. Later tasks share that day's result. Merely opening a client or resuming an idle chat does not check for updates.

Skip offline, read-only and no-update tasks. If a local startup check already covers Qin Unity, use its result. Skill entries keep the same check for older installations and the native plugin. An older grouped release can pick up the new instructions on the next eligible Unity Skill use. Start a fresh conversation if the client cached the previous instructions.

Every `use` runs [host setup](ai-hosts.md#install-for-each-host) before the daily check. A verified grouped update runs the newly installed setup again so Codex and Gemini receive the new routing lines and Claude Code reads the same release. Setup works locally and leaves current settings unchanged. On `adapted:`, tell the user which host to restart. On `host setup skipped`, ask to run `host_link.py auto` once outside the sandbox and continue.

Concurrent windows share the date claimed before network access. A failed or interrupted attempt waits until the next day the pack is used. Continue with local files on failure. On `updated`, reopen the selected Skill. A fresh session may be needed for a new Skill list.

Skip `use` for read-only, offline or no-update work. Set `QIN_SKILLS_OFFLINE=1` for local-only commands. The `path` and `route` probes stay offline. The check writes `Cache/skill-updates/` inside the installation and uses the network. A [sandboxed shell](ai-hosts.md#expect-these-shell-limits) can refuse both, so continue with local files when it does.

### Grouped installation

The pack's own installer keeps one copy in `~/.agents/skills/qin-unity-skills/` for every host, whichever host runs it. It saves itself and the baseline in the group's preserved `Cache/skill-updates/` and then runs `host_link.py auto` to set up every host on the computer. Installation counts for that day. Save the current file from `https://raw.githubusercontent.com/qinbatista/qin-unity-skills/master/install_skill_pack.py` and run it with `install`. A pack name or `--host` from an older command is accepted and changes nothing. To migrate an older copy, preserve any local edits and run `update` once.

The first eligible use compares installed files with `qinbatista/qin-unity-skills` on `master`. A match requires no download of the archive. Changed files install only over the verified baseline, even when the version is unchanged. The installer verifies the download, checks local files under its lock and preserves the group's `Cache/`.

Resolve `<updater>` to `~/.agents/skills/qin-unity-skills/unity-code-skill/scripts/skill_pack_update.py`. Run `python3 -IB "<updater>" status` to inspect the date and result without checking for updates. Use `py -3` on Windows. To remove a previous grouped `SessionStart` registration, run `python3 -IB "<updater>" disable`. Legacy hook commands exit without checking or recording a date. First-use checks remain active.

### Native plugin

The native plugin serves Codex alone. Claude Code and Gemini use the grouped installation. Use Python 3 and `codex` on PATH. For the upstream release use `codex plugin marketplace add qinbatista/qin-unity-skills --ref master`, then `codex plugin add qin-unity-skills@qin-unity-skills`. To migrate an older Git marketplace installation, run `codex plugin marketplace upgrade qin-unity-skills` and repeat the plugin add command once. Confirm the installed version with `codex plugin list --marketplace qin-unity-skills`.

The installed plugin uses its own Codex data directory for the daily record. First use checks only the configured Qin Unity marketplace. A local marketplace follows its local files without pulling the developer's checkout. Codex owns plugin replacement. Use one installation method per computer.

### Companion repositories

Game Enhancement, Optimization and Artstation each have an independent [daily check](../scripts/companion_update.py) on first use. A clone counts as the first check. Launchers and direct Skill use share `Cache/skill-updates/daily.sqlite3` within that checkout. A changed remote tip can advance a clean `main` by fast-forward. The [Unity CLI](unity-cli.md#standalone-cli) has its own policy.
