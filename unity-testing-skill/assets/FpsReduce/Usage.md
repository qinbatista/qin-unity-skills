# Frame triage kit

Keep this folder outside Assets. Use only the files for the chosen step. Never turn on a quality policy during a timing comparison.

On Windows, run the Python commands on this page with `py -3` in place of `python3`.

## Capture first

Copy `FpsReduceCapture.cs` into a test assembly in an isolated Unity Editor or Development Player. Attach this example to a persistent test object. Start in a warmed scene, stay in the foreground with a fixed target and stop before changing the workload. The file records Update intervals including waits. Get presentation, actual GC pause and thread costs from the profiler.

```csharp
#if UNITY_EDITOR || ENABLE_PROFILER
using System.IO;
using UnityEngine;
using Qin.Testing;

public sealed class FrameReplay : MonoBehaviour
{
    FpsReduceCapture trace;
    void Update()
    {
        if (trace == null) { trace = new FpsReduceCapture(1800); return; }
        trace.RecordPreviousFrame();
        if (trace.Count != 1800) return;
        enabled = false;
    }
    void OnDisable()
    {
        if (trace == null) return;
        try
        {
            var file = Path.Combine(Application.persistentDataPath, System.Guid.NewGuid() + ".csv");
            using (var writer = File.CreateText(file)) trace.WriteCsv(writer);
            Debug.Log(file);
        }
        finally { trace.Dispose(); trace = null; }
    }
}
#endif
```

Discard incomplete or background runs. Pass true and the surviving object count to RecordPreviousFrame only at matched cleanup checkpoints. Use one trace per rate and mode. On the host run `python3 -B fps_reduce.py frames.csv --fps 60` with the effective rate. Compare at least three matched repetitions. Inspect the same frame IDs for CPU, GPU, physics and loading before selecting a fix. Missing counters mean unknown.

## Optional pressure policy

Use this only in a game that delegates its sole pacing owner to [com.qin.mobile-frame-pacing](https://github.com/qinbatista/qin-optimization-skill/blob/main/unity-performance-skill/references/mobile-frame-pacing.md). Check for another owner first. The website needs no game installation. For the adapter, install the shared package through its existing installer and copy `FrameTriagePolicy.cs` into the owner's assembly with a Qin.Unity.FramePacing reference.

```csharp
// Fields on the existing persistent mode owner.
readonly Qin.Testing.FrameTriagePolicy protection = new Qin.Testing.FrameTriagePolicy();

void EnterPlay()
{
    protection.ResetWindow();
    Qin.Unity.FramePacing.MobileFramePacing.BeginMode(
        Qin.Unity.FramePacing.FrameRateTier.Fps60, selectTier: protection.Select);
}

void OnApplicationPause(bool paused) => protection.ResetWindow();

// Only if the iOS unassigned-owner problem was verified. Call while this mode owns pacing.
void Update() => protection.TryRestore(gameObject);

// Call once after accepting a new batch. Never remove already spawned units.
int NextDecorativeCount(int requested, int approvedLimit)
    => protection.BeginAcceptedBatch(requested, approvedLimit);
```

Return control through BeginMode when leaving play. Respect explicit caps and use an approved count for optional work only. Choose the starting tier, trial delay, reserves and batch cap from measurements in the receiving game. Do not copy Gold Panner's memory reserve or particle counts into a different game. Mild heat alone does not request a drop. The adapter uses the package detector for overload, thermal state, power and memory. Recheck the target, actual intervals, heat and gameplay on the same device.
