# fps reduce

On Windows, run the Python commands on this page with `py -3` in place of `python3`.

## Diagnose frame drops

Keep the existing frame cap, quality, refresh rate and workload fixed. Reproduce the reported hitch in a tagged test copy. Record the build, device or Editor, graphics API, input, duration and effective budget. Split startup, first use and warm play. Repeat the same enter, play, exit and cleanup sequence at least three times after warm-up. Follow the [runtime evidence rules](runtime-and-artifact-evidence.md#frame-pacing-and-memory).

1. **Find the missed frames.** Match frame IDs to CPU and GPU Timeline traces. Check the main thread, rendering, waits, asset loads and physics. Separate spikes from sustained loss. An operation timer such as case 22 covers one caller. Case 45 illustrates an overload rule. Neither identifies the cause of a slow frame.
2. **Separate allocation and collection.** Inspect GC.Alloc call stacks in the slow frame and preceding bursts. Compare with frames inside budget. Check collection counts and incremental slices. Read the actual pause duration and thread from the Timeline. A collection overlapping a hitch needs confirmation against the critical path.
3. **Check retained memory.** At the same idle point after each release, compare managed usage, Unity allocations, live object counts and OS or graphics memory separately. Compare post-collection Memory Profiler snapshots in a separate replay. Trace surviving instances to static lists, event subscriptions, pools, handles or native owners. A high reserved heap, bounded cache, uncollected garbage or a rising total alone cannot prove a leak. Do not force GC during timing.
4. **Verify one cause.** Fix one allocating caller or missing release in the test copy. Replay the same path and confirm the owner releases objects or reaches a stable bound. Compare budget misses, P95/P99, worst frames, GC markers and memory alongside the actual game result. Revert an unproven change. Report a memory improvement separately if cadence did not improve. Label Editor evidence and repeat on the affected Player before claiming device performance.

### Choose the next check

Open **site frames** for the unassigned target replay and **site heat** for the device comparison. Preserve the original evidence before testing a change. The site's numeric CSV reader works offline. Start a new trace for each launch, mode, target or display change.

| Reported symptom | Distinguishing evidence | One candidate to replay |
| --- | --- | --- |
| Stable 30 FPS immediately | Compare owner, target, display refresh, power and frame intervals. On iOS inspect an unassigned target of -1 with no selected tier. | If the shared package is the sole intended writer, restore its disabled component once. Leave explicit limits and other owners alone. |
| First river entry stalls | Align streaming, decompression, shader work and activation with the first frame accepting input. | Prefetch only the observed dependency. Recheck activation, memory and first input. |
| Panning slows with count | Separate the number of fixed steps per Update from cost per step and awake bodies. | Reject irrelevant collision pairs first. Verify catches, contacts and awards before changing optional work at a later spawn. |
| Lights or particles trigger a dip | Compare GPU duration, present waits and CPU work at the same view with a single resolution change. | If fill cost dominates, reduce transparent coverage or a measured pass. Confirm appearance at the target resolution. |
| Degrades after several minutes | Align heat transitions, power, memory warnings, requested tier and slow intervals by timestamp. | Check the same workload, starting temperature, power source and screen settings. Rerun a fixed-duration session after one change. |

### Reuse a verified response

Use [the kit](../assets/FpsReduce/Usage.md) for future games. [FrameTriagePolicy](../assets/FpsReduce/FrameTriagePolicy.cs) plugs into the existing shared mobile package only after ownership and workload review. Sampling, control and game decisions are separate. The template never changes an active batch. Apply an approved limit to optional work at the next accepted action only. No target setter belongs in a trace reader.

Gold Panner treats mild heat separately from high or critical pressure. The mobile detector requires at least half the frames strictly above 120% of budget in each of three consecutive one-second windows for sustained overload. A single hitch cannot satisfy that rule. The game checks sustained device pressure for three seconds before one downward step. Healthy play at 30 permits a trial at 60 after eight seconds. A failure within twelve seconds doubles the wait up to sixty seconds. Reset observation on pause and mode changes. Verify the effective cadence independently of logical tiers. The game's interactive iOS memory reserve of 320 MiB was measured for its transition. Do not generalize it. Preserve a shortfall as a separate signal from heat.

When adding a verified pitfall include the scenario, reproducible action, counters, rejected alternatives, changed owner, replay outcome and residual risk. Keep proposals separate from captured results.

### Capture a trace

Prefer a profiler export with stable frame IDs. For an instrumented Editor or Development Build, copy [FpsReduceCapture.cs](../assets/FpsReduce/FpsReduceCapture.cs) into the isolated test assembly. Preallocate a bounded capture after warm-up. Construct it during Update, then call `RecordPreviousFrame(atMatchedCleanup)` once at the start of every subsequent Update. The first call discards the partial setup interval. Set the argument true only when sampling the same completed cleanup point. Pass an optional second argument with the same owner's surviving object count, including zero. Use the default for unknown. Stop before capacity, call `WriteCsv(writer)` once with a private run-local text writer and dispose the recorder in a finally block. Exclude setup and export from timing. Remove the probe before shipping.

The probe pairs the previous frame ID and unscaled Update interval with the latest completed allocation sample and the change in generation-zero collection count between calls. Check alignment against the target profiler. These intervals include waiting and can include Editor activity. They do not measure presented FPS or GC pause duration. Leave unsupported counters blank. Export measured pauses separately if available.

### Analyze the CSV

From the installed pack, run the [trace reader](../scripts/fps_reduce.py) once per matched run. Replace the example budget with the effective rate on the target.

~~~sh
python3 -B unity-testing-skill/scripts/fps_reduce.py "<run>/frames.csv" --fps 60
~~~

Use one ordered CSV row per frame. Require increasing integer `frame` and positive `frame_ms`. Optional fields are `gc_alloc_bytes`, `gc_collections` (interval count), `gc_pause_ms` (confirmed duration), `checkpoint` (1 at matched cleanup, otherwise 0), `managed_used_bytes`, `managed_reserved_bytes`, `unity_allocated_bytes` and `live_objects` for a single owner. Blank means unknown. Keep profiler frames and snapshot runs separate.

Read the median, nearest-rank percentiles, worst frame IDs and counts strictly above the budget and 120% threshold. At 60 FPS, exactly 20 ms exceeds budget but stays outside the latter count. Compare positive events against observed frames in each group. Inspect all checkpoint values, including plateaus and intermittent releases. Three successive rising readings flag a candidate for snapshot review. A short flat trace cannot rule out a leak elsewhere.
