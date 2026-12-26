using System;
using System.Collections;
using System.Globalization;
using System.IO;
using System.Text;
using Qin.Testing;
using Qin.Unity.FramePacing;
using UnityEngine;
using Stopwatch = System.Diagnostics.Stopwatch;

// Standalone receiver only. A fixed script rotates gravity in the same closed pan.
public class PanTrace : MonoBehaviour
{
    private const int Gems = 12;
    private const float Step = 1f / 60;
    private readonly FrameTriagePolicy policy = new FrameTriagePolicy();
    private readonly Rigidbody2D[] bodies = new Rigidbody2D[500];
    private int pauses;

    private struct Sample
    {
        public int frame, target, thermal, power, gc, memory, tier, awake;
        public double ms, cost;
    }

    private void OnApplicationPause(bool value) { if (value) pauses++; }

    private IEnumerator Start()
    {
        Screen.sleepTimeout = SleepTimeout.NeverSleep;
        string folder = Application.persistentDataPath;
        string file = Path.Combine(folder, "pan.csv");
        File.Delete(file);
        File.Delete(file + ".error");
        Application.logMessageReceived += (message, stack, type) => {
            if (type == LogType.Exception) File.WriteAllText(file + ".error", message + stack);
        };
        CheckSignals();
        Physics2D.simulationMode = SimulationMode2D.Script;
        BuildPan();
        var owner = FindFirstObjectByType<MobileFramePacing>();
        Require(owner != null, "Missing stock controller");
        MobileFramePacing.BeginMode(FrameRateTier.Fps60, adaptive: false);
        owner.enabled = false; // Reproduce a lost owner only in this disposable receiver.
        Require(Application.targetFrameRate == -1 && !MobileFramePacing.CurrentTier.HasValue, "Unassigned");
        var log = new StringBuilder(480000);
        log.AppendLine("run,grains,frame,frame_ms,physics_ms,target,tier,thermal,power,memory,gc_collections,awake");
        int[] loads = { 300, 300, 488, 300, 300, 488, 488, 300 };
        int startPauses = pauses;
        for (int run = 0; run < loads.Length; run++)
        {
            if (run == 1)
            {
                Require(policy.TryRestore(gameObject) && owner.enabled, "Restore existing controller");
                Require(!policy.TryRestore(gameObject) && Application.targetFrameRate == 60, "Single writer");
            }
            int grains = loads[run];
            ResetGrains(grains);
            var samples = new Sample[run < 2 ? 120 : 300];
            using (var observer = run == 0 ? new DevicePerformanceMonitor() : null)
            {
                for (int i = -60; i < samples.Length; i++)
                {
                    var pressure = observer != null ? observer.Sample(Time.realtimeSinceStartupAsDouble, Time.unscaledDeltaTime, 0)
                        : MobileFramePacing.CurrentPressure;
                    if (!pressure.Thermal.HasValue || pressure.IsPowerSaving != false ||
                        (int)pressure.Thermal.Value >= 2 || pauses != startPauses)
                        throw new InvalidOperationException($"Stopped run {run}, frame {i}, thermal={pressure.Thermal}, power={pressure.IsPowerSaving}, pauses={pauses-startPauses}");
                    int awake = 0;
                    for (int j = 0; j < grains + Gems; j++) if (bodies[j].IsAwake()) awake++;
                    float angle = i * Step * 3f;
                    Physics2D.gravity = new Vector2(Mathf.Cos(angle), Mathf.Sin(angle)) * 16;
                    int id = Time.frameCount, target = Application.targetFrameRate, gc = GC.CollectionCount(0);
                    long start = Stopwatch.GetTimestamp();
                    bool simulated = Physics2D.Simulate(Step);
                    double cost = (Stopwatch.GetTimestamp() - start) * 1000d / Stopwatch.Frequency;
                    Require(simulated, "Skipped fixed step");
                    yield return null;
                    if (i < 0) continue;
                    Require(Time.frameCount == id + 1 && target == (run == 0 ? -1 : 60) &&
                        pauses == startPauses, "Window changed or interrupted");
                    samples[i] = new Sample {
                        frame = id, target = target, ms = Time.unscaledDeltaTime * 1000d, cost = cost,
                        tier = (int)(MobileFramePacing.CurrentTier ?? 0), thermal = (int)pressure.Thermal.Value,
                        power = pressure.IsPowerSaving == true ? 1 : 0, memory = (int)pressure.Memory,
                        gc = GC.CollectionCount(0) - gc, awake = awake
                    };
                }
            }
            for (int j = 0; j < grains + Gems; j++)
                if (Mathf.Abs(bodies[j].position.x) >= 4.6f || Mathf.Abs(bodies[j].position.y) >= 4.6f)
                    throw new InvalidOperationException($"Escaped pan {run}, body {j} at {bodies[j].position}");
            foreach (var s in samples)
                log.AppendFormat(CultureInfo.InvariantCulture, "{0},{1},{2},{3:F5},{4:F5},{5},{6},{7},{8},{9},{10},{11}\n",
                    run, grains, s.frame, s.ms, s.cost, s.target, s.tier, s.thermal, s.power, s.memory, s.gc, s.awake);
            File.WriteAllText(file + ".part", log.ToString());
        }
        File.Move(file + ".part", file);
        Screen.sleepTimeout = SleepTimeout.SystemSetting;
    }

    private void BuildPan()
    {
        GetComponent<Camera>().orthographicSize = Mathf.Max(5, 5f * Screen.height / Screen.width);
        foreach (var normal in new[] {Vector2.left, Vector2.up, Vector2.right, Vector2.down})
        {
            var wall = new GameObject("Wall").AddComponent<BoxCollider2D>();
            wall.offset = normal * 5.9f;
            wall.size = normal.x == 0 ? new Vector2(15, 3) : new Vector2(3, 15);
        }
        var tex = new Texture2D(32, 32, TextureFormat.RGBA32, false);
        for (int y = 0; y < 32; y++) for (int x = 0; x < 32; x++)
            tex.SetPixel(x, y, new Vector2(x-15.5f,y-15.5f).sqrMagnitude < 236 ? Color.white : Color.clear);
        tex.Apply();
        var sprite = Sprite.Create(tex, new Rect(0,0,32,32), Vector2.one * .5f, 100);
        for (int i = 0; i < bodies.Length; i++)
        {
            var go = new GameObject("Grain");
            var view = go.AddComponent<SpriteRenderer>();
            view.sprite = sprite;
            view.color = i < Gems ? new Color32(255,193,51,255) : new Color32(93,177,171,255);
            go.AddComponent<CircleCollider2D>().radius = .16f;
            bodies[i] = go.AddComponent<Rigidbody2D>();
        }
    }

    private void ResetGrains(int grains)
    {
        for (int i = 0; i < bodies.Length; i++)
        {
            var body = bodies[i];
            body.gameObject.SetActive(false);
            if (i >= grains + Gems) continue;
            body.transform.position = new Vector3((i%23 - 11)*.36f, (i/23 - 10)*.36f, 0);
            body.gameObject.SetActive(true);
            body.linearVelocity = Vector2.zero;
            body.angularVelocity = 0;
            body.rotation = 0;
            body.WakeUp();
        }
        Physics2D.SyncTransforms();
    }

    private static void Require(bool ok, string label)
    {
        if (!ok) throw new InvalidOperationException(label);
    }

    // Deterministic policy inputs are assertions only, never mixed with recorded OS data.
    private static void CheckSignals()
    {
        var check = new FrameTriagePolicy();
        var fair = new DevicePressure(DevicePressureLevel.Mild, 0, false, false);
        var hot = new DevicePressure(DevicePressureLevel.High, 0, false, false);
        var ok = new DevicePressure(DevicePressureLevel.Normal, 0, false, false);
        const FrameRateTier high = FrameRateTier.Fps60, low = FrameRateTier.Fps30;
        Require(check.Evaluate(high, fair, 0) == high && check.Evaluate(high, fair, 4) == high, "Mild");
        Require(check.Evaluate(high, hot, 5) == high && check.Evaluate(high, hot, 7.9) == high &&
            check.Evaluate(high, hot, 8) == low, "Hold");
        Require(check.BeginAcceptedBatch(488, 300) == 300 && check.BeginAcceptedBatch(488, 300) == 488, "Next batch");
        Require(check.Evaluate(low, ok, 9) == low && check.Evaluate(low, ok, 17) == high, "Trial");
        Require(check.Evaluate(high, hot, 18) == high && check.Evaluate(high, hot, 21) == low &&
            check.Evaluate(low, ok, 22) == low && check.Evaluate(low, ok, 30) == low &&
            check.Evaluate(low, ok, 38) == high, "Backoff");
    }
}
