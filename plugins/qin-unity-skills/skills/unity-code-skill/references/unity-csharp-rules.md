# Unity C# Rules

This is the common C# style reference. Unity-specific architecture and lifecycle rules apply to Unity projects; other C# work uses its actual runtime.

Follow the receiving project's code-writing rules and its actual contracts.

## C# style

- Keep a clear statement on one physical line, including calls, logs, constructors and initializers. Wrap when readability, correctness or tooling requires it.
- Keep a property with a plain read and assignment on one line, including accessor visibility. Give accessors with validation, branching or other work the lines their logic needs. Use the same style in code examples.
- A single-statement `if` stays on one line without braces; use braces for multiple statements.
- Use `if`/`else` for two outcomes; use `switch`/`case`, switch expressions, or guarded cases for three or more when they express the same behavior.
- Inline a readable single-use value. Keep one coherent operation with its owner. Extract a method or type for a distinct responsibility, current reuse, or a real validation, transaction, lifecycle, compatibility or framework boundary. Call the real owner directly when the new method would only forward arguments or results.
- Use an explicit concrete type instead of `var` when known. Keep `var` for unavailable or genuinely noisy concrete types with clear ownership.
- Default fields to `private`; use underscore names for private fields and internal locals, with full words. Prefer properties when exposure is required. Do not use the `internal` access modifier unless the user explicitly requests it.
- Use established `Awake()`/`Start()` initialized values directly rather than repeatedly guarding impossible states.
- Await or own Tasks and preserve result handling. Avoid discard assignments and tuple discard bindings. Pattern wildcards such as `case _:` and switch expression arms such as `_ => value` remain valid.

## Runtime cost rules

Before writing Unity runtime code, [check native settings and existing owners](unity-game-code-structure-design.md#use-unity-settings-first). Limit the code to the remaining behavior.

Follow these rules in every Unity C# file you write or change, even when the request does not mention performance. They cover `Update`, `LateUpdate`, `FixedUpdate`, `OnGUI`, stay callbacks, coroutines that resume every frame and every method these call.

- Put no `for`, `foreach` or `while` loop in per-frame code. Keep a count or an active set and change it from events. Move work that repeats on a timer to a coroutine with a cached wait. [Narrow a neighbor search by cell](unity-lifecycle-and-serialization.md#frame-callbacks), process optional work a few items per frame or give required heavy work to a [Job](many-object-physics.md#jobs-and-burst).
- Build no text in per-frame code. Rebuild it when the displayed value changes. Join text from a loop in one reused `StringBuilder`.
- Write no routine log in per-frame code or in a loop. Follow [logs and exceptions](#logs-and-exceptions).
- Put no `try`/`catch` in per-frame code. Test the expected case first.
- Resolve `GetComponent`, `Find`, `Camera.main`, `Resources.Load`, `Shader.PropertyToID` and `Animator.StringToHash` once in `Awake` or `Start` and keep the result.
- Create no list, array, delegate, LINQ query or `WaitForSeconds` in per-frame code. Reuse one instance and call the engine's non-allocating overload. Read an array property such as `mesh.vertices` once before a loop.
- Reuse objects that appear and disappear often through a [pool](runtime-resources-and-gc.md#own-acquisition-and-release).
- Drive work from an event or a timer. Compare a deadline for a cooldown and refresh a countdown when its shown number changes. Disable a component that has nothing to do.
- Compare tags with `CompareTag`. Share one running load between requests for the same asset.

Use the [frame callback table](unity-lifecycle-and-serialization.md#frame-callbacks) to choose where the work runs and the [allocation table](allocation-and-ownership-patterns.md#recurring-managed-work) to remove an allocation. Then [run the source checker](#run-the-source-checker) on the changed files.

Some work must run every frame, such as a fixed-step simulation or a small set that always moves. State its bound in a comment directly above it and the checker accepts it: `// code-gate: frame-work=<reason and largest count>`. Never use the comment to silence a finding that can be fixed.

## Logs and exceptions

- Keep routine logs out of `Update`, loops and frequent callbacks. Check the log level before building a message. After a batch write one summary.
- Log only important failures and warnings, with at most one log per failure branch. Leave ordinary branches and small steps silent.
- Keep `try`/`catch` out of `Update` and hot loops. Test expected cases with `TryGetValue`, `TryParse` or a state check. A throw allocates an exception and captures its stack trace.
- Use at most one narrow `try` per method, around the call that can fail, such as file or network access. Never use an exception for normal branching.

## Unity categories

Use the [Skill entry](../SKILL.md) to select the applicable Unity reference. The receiving project owns concrete types, paths and exceptions.

## Prompt strings and Editor controls

Use the C# string form supported by the project's language version. Preserve interpolation and escaping deliberately.

For Editor selector rows with contextual refresh or sync buttons, set explicit popup and button styles so both use the same row height.

## Run the source checker

From the receiving project, resolve `<skill-folder>` to the loaded Unity Code Skill. Use `--diff-from HEAD` for added Git lines or omit it for a whole-file check.

```text
macOS/Linux: python3 -B "<skill-folder>/scripts/csharp_rule_guard.py" --diff-from HEAD <changed-files>
Windows PowerShell: py -3 -B "<skill-folder>\scripts\csharp_rule_guard.py" --diff-from HEAD <changed-files>
```

The checker returns JSON and exits 1 on findings. Review them against the project's compiler and runtime evidence for overloads, ownership and behavior. Fix the findings in the lines you added and run it again before handing over the code. Report findings in older lines without changing them.

It checks these [runtime cost rules](#runtime-cost-rules) in runtime files. Files under `Editor` or `Tests` folders are exempt.

| Code | Finding |
| --- | --- |
| `frame-loop` | A loop in per-frame code |
| `frame-string` | Text built in per-frame code |
| `frame-log`, `loop-log` | A log in per-frame code or in a loop |
| `frame-try` | `try`/`catch` in per-frame code |
| `frame-lookup` | `GetComponent`, `Find`, `Camera.main`, `Resources.Load` or a parameter set by its text name in per-frame code |
| `frame-allocation` | A new collection, array or wait, or a LINQ query in per-frame code |
| `loop-wait`, `loop-concat` | A wait object or a joined string created on each pass of a loop |
| `tag-compare` | A tag compared as a string |
| `exception-branch` | An exception used for an expected case such as a missing key or invalid text |
| `direct-save` | A value written with `PlayerPrefs`. Save it through an [SODataController](so-data-controller.md#choose-the-owner-for-server-data) property. Where the project already keeps that value in `PlayerPrefs`, name the owner above the call: `// code-gate: save-owner=<owner>` |

The checker reads source text in one file. It follows calls inside the same type and cannot see work hidden in another class. Review that part by hand.

Check the full batch for `source-encoding`. Each affected file remains unchecked until it decodes successfully. Confirm its encoding with the project owner or readable source and retry that group with the matching `--fallback-encoding` option, for example `gb18030`. A byte round trip alone cannot identify the correct language. The checker reads UTF-8 first, identifies files using the fallback in JSON and normalizes LF, CRLF and CR in memory to preserve findings and line numbers. It leaves the source bytes untouched.
