---
name: unity-ui-art-optimization-skill
description: Audit repeated Unity UI artwork across uGUI and UI Toolkit. Compare similar buttons, shared frames, icons, Repeat tiles, shader tints and block-aligned 9-slice for visual fidelity, reuse and bundle cost.
---

# Unity UI Art Optimization

**Project rules come first.** Follow the project's rules and registered workflows. Use the [standalone CLI gate](../unity-code-skill/references/unity-cli.md#standalone-cli) when permitted and no project or registered shared owner governs Unity CLI.

Codex, Claude Code and Gemini follow this same text. Where it names something a host provides, such as how to call a Skill, the rules file or the task ID, use [your host's column](../unity-code-skill/references/ai-hosts.md#find-your-host).

For a grouped or native plugin install, first run `python3 -IB "../unity-code-skill/scripts/skill_pack_update.py" use` from this Skill folder unless offline, read-only or updates are disabled. On `updated`, reopen this file. Continue locally on failure. Set `QIN_SKILLS_OFFLINE=1` for local-only companion commands.

Before running tools, [check the runtime and dependencies](../unity-code-skill/references/unity-cli.md#check-tools-and-dependencies). Use the newest compatible stable release for required installations and verify the operation after repair.

For a [shared frame trial](../unity-code-skill/references/global-skill-routing.md#scope-and-review-a-change), compare the same control at its smallest and largest mounted sizes, including pressed and disabled states. Reject variants that change seams, tint or hit targets even if the bundle shrinks.

## Choose an operation

Check [native image settings](../unity-code-skill/references/unity-game-code-structure-design.md#use-unity-settings-first) such as slicing and tiling before adding a runtime image generator.

When only colors differ, [reuse the source](../unity-assets-skill/references/texture-intake.md#reuse-art-for-color-variants) even for a single accent. Check protected colors across all mounted states.

Default to full review for artwork optimization and follow-ups. Run `python -B "<pack>/unity-code-skill/scripts/read_topic.py" procedural-art "references/image-review.md#work-through-the-whole-game"`. Open all sheets before individual trials. On any image or importer addition or edit, automatically compare against the full library and recheck that asset and its consumers with `--asset` or `--changed`. Verify all eight methods and finish with `--check`. Respect explicit scope and preserve the code framework.

Trace controls, source, states, sizes and atlas before changing anything. Keep the existing renderer, hierarchy, bindings and hit targets. Verify native edges, scaling, tint, geometry and actual package cost.

Run `python -B "<pack>/unity-code-skill/scripts/read_topic.py" ui-art-optimization` before selecting a procedure. Here `<pack>` is the directory containing this Skill folder. The [topic reader](../unity-code-skill/scripts/read_topic.py) and existing script names automatically clone [Qin Optimization](https://github.com/qinbatista/qin-optimization-skill) on first use and reuse its Git checkout at `~/.agents/skills/qin-unity-skills/Cache/remote-qin-optimization-skill/` on every platform. Use `~/.agents/skills/qin-unity-skills/Cache/remote-qin-optimization-skill/unity-ui-art-optimization-skill/` as `<skill>` for its live instructions, scripts, templates and evidence. Maintain the optimization there. Keep using installed Qin Unity for shared Unity guides and the receiving project’s workflow for builds and tests.

Read [the complete operation menu](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-ui-art-optimization-skill/GUIDE.md#choose-an-operation) or pass its selected link as the next reader argument. Finish with the [runtime cost review](../unity-performance-skill/SKILL.md#review-every-unity-task).
