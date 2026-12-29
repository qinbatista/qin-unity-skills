# Qin Unity Skills

One installation gives **Codex**, **Claude Code** and **Gemini in Antigravity** the same 16 skills for writing C#, building Unity scenes and testing gameplay.

## Install the global Skill pack

With Python 3 installed, download [install_skill_pack.py](https://raw.githubusercontent.com/qinbatista/qin-unity-skills/master/install_skill_pack.py). Run the command for your system in the download folder.

| System | Command |
| --- | --- |
| macOS or Linux | `python3 -B install_skill_pack.py install` |
| Windows PowerShell | `py -3 -B install_skill_pack.py install` |

The installer configures the assistants it finds. The first eligible task each day [checks for updates](unity-code-skill/references/skill-pack-updates.md#automatic-updates-in-codex) for all three.

## Examples

Start a new chat in your Unity project and describe the task. Your assistant selects the relevant skills.

- “[Compare draw calls](unity-performance-skill/SKILL.md#compare-draw-calls) from two camera angles before and after batching.” [Sample scene](https://github.com/qinbatista/qin-optimization-skill/tree/main/examples/draw-calls)
- “Write a C# spawner for 1,000 falling rocks. Should I use GameObjects or ECS?” [Physics guide](unity-code-skill/references/many-object-physics.md#choose-the-object-model)
- “Pack my inventory icons into a [sprite atlas](unity-assets-skill/references/texture-intake.md#pack-sprites-that-load-together) and measure the difference.” [WebGL demo](https://github.com/qinbatista/qin-optimization-skill/tree/main/examples/draw-calls/sprites)

## Skills

| Area | Skills |
| --- | --- |
| Gameplay | [C# and physics](unity-code-skill/SKILL.md) · [Animation](unity-animation-skill/SKILL.md) |
| UI | [UI Toolkit](unity-ui-skill/SKILL.md) · [uGUI](unity-ugui-skill/SKILL.md) · [UI art reuse](unity-ui-art-optimization-skill/SKILL.md) · [iPhone Duo](unity-iphone-duo-skill/SKILL.md) |
| Assets | [Asset import](unity-assets-skill/SKILL.md) · [Build contents](unity-game-assets-list-skill/SKILL.md) · [Procedural art](unity-procedural-art-skill/SKILL.md) |
| Rendering | [Lighting](unity-lighting-skill/SKILL.md) · [Shaders](unity-shader-skill/SKILL.md) · [Particles and VFX](unity-vfx-skill/SKILL.md) · [Gameplay effects](unity-effects-skill/SKILL.md) |
| Diagnostics | [Performance](unity-performance-skill/SKILL.md) · [Testing](unity-testing-skill/SKILL.md) · [Code and Editor walkthroughs](unity-tech-explain-skill/SKILL.md) |

## Related repositories

| Repository | Used by | What it provides |
| --- | --- | --- |
| [Qin Optimization](https://github.com/qinbatista/qin-optimization-skill) | Performance, Build contents, UI art reuse, Procedural art | Profiling tools, asset audits and benchmarks |
| [Qin Artstation](https://github.com/qinbatista/qin-artstation-skill) | Asset import | UI layer extraction and style references |
| [Qin Game Enhancement](https://github.com/qinbatista/qin-game-enhancement-skill) | Gameplay effects, Particles and VFX | Lit and unlit effects for gameplay feedback |

<details>
<summary>Unity example projects by topic</summary>

[Qin Optimization](https://github.com/qinbatista/qin-optimization-skill/tree/main/examples/unity-labs) owns cases 02–11. Open a topic below for its editable inputs and offline viewer. The 3D car keeps its own recording repository.

- **Lighting** · [2D](https://github.com/qinbatista/qin-optimization-skill/tree/main/examples/unity-labs/lighting-2d) · [3D](https://github.com/qinbatista/UnityLightingSystem)
- **UI artwork** · [Texture size](https://github.com/qinbatista/qin-optimization-skill/tree/main/examples/unity-labs/texture) · [Nine-slicing](https://github.com/qinbatista/qin-optimization-skill/tree/main/examples/unity-labs/slice) · [Single-axis slicing](https://github.com/qinbatista/qin-optimization-skill/tree/main/examples/unity-labs/caps) · [Gradients](https://github.com/qinbatista/qin-optimization-skill/tree/main/examples/unity-labs/gradient)
- **Animation and shaders** · [Animation atlas](https://github.com/qinbatista/qin-optimization-skill/tree/main/examples/unity-labs/atlas) · [Ripple shader](https://github.com/qinbatista/qin-optimization-skill/tree/main/examples/unity-labs/ripple)
- **Rendering performance** · [Draw calls](https://github.com/qinbatista/qin-optimization-skill/tree/main/examples/unity-labs/draws) · [Canvas batching](https://github.com/qinbatista/qin-optimization-skill/tree/main/examples/unity-labs/canvas) · [Sprite atlas](https://github.com/qinbatista/qin-optimization-skill/tree/main/examples/unity-labs/sprites)

</details>

[Platform setup](unity-code-skill/references/ai-hosts.md#install-for-each-host) · [Codex-only installation](unity-code-skill/references/skill-pack-updates.md#native-plugin) · [Optimization gallery](unity-performance-skill/assets/CaseLibrary/index.html) · [Contributing](unity-code-skill/references/contributing.md)
