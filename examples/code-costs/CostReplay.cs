using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Runtime.CompilerServices;
using System.Security.Cryptography;
using System.Text;
using CodeCosts;
using NUnit.Framework;
using Unity.Profiling;
using UnityEngine;
using UnityEngine.TestTools;
using Object = UnityEngine.Object;

// Run the same work through both sides of every row and count what each one costs.
public sealed class CostReplay
{
    [Serializable] private sealed class Row { public string id; public int before, after; public string work; }
    [Serializable] private sealed class Source { public string file, sha256; }
    [Serializable] private sealed class Record
    {
        public string unity, device;
        public List<Source> sources = new List<Source>();
        public List<Row> rows = new List<Row>();
    }

    private sealed class Sink : ILogHandler
    {
        public int Received;
        public void LogFormat(LogType type, Object context, string format, params object[] args) => Received++;
        public void LogException(Exception exception, Object context) => Received++;
    }

    private readonly Record _record = new Record();

    private void Add(string id, int before, int after, string work) =>
        _record.rows.Add(new Row { id = id, before = before, after = after, work = work });

    // Tie the numbers to the exact code that produced them on every system.
    private void Sign([CallerFilePath] string self = "")
    {
        using SHA256 hash = SHA256.Create();
        foreach (string file in new[] { "CodeCosts.cs", "CostReplay.cs" })
        {
            string text = File.ReadAllText(Path.Combine(Path.GetDirectoryName(self), file)).Replace("\r\n", "\n");
            byte[] digest = hash.ComputeHash(new UTF8Encoding(false).GetBytes(text));
            _record.sources.Add(new Source { file = file, sha256 = BitConverter.ToString(digest).Replace("-", "").ToLowerInvariant() });
        }
    }

    private static T Build<T>(Action<T> bind) where T : MonoBehaviour
    {
        GameObject host = new GameObject(typeof(T).Name);
        host.SetActive(false);
        T part = host.AddComponent<T>();
        bind(part);
        host.SetActive(true);
        return part;
    }

    [UnityTest]
    public IEnumerator Costs()
    {
        // 60 visible frames. The gun fires once in frame 10 and is set to the same count in frame 11.
        Gun gun = new Gun { Ammo = 7 };
        HudBefore polled = Build<HudBefore>(hud => { hud._gun = gun; hud._label = new Label(); });
        HudAfter bound = Build<HudAfter>(hud => { hud._gun = gun; hud._label = new Label(); });
        for (int frame = 0; frame < 60; frame++)
        {
            if (frame == 10 || frame == 11) gun.Ammo = 6;
            yield return null;
            Assert.That(bound._label.text, Is.EqualTo(polled._label.text));
        }
        Add("hud", polled._label.Writes, bound._label.Writes, "60 frames, one ammo change");
        Object.Destroy(polled.gameObject);
        bound.gameObject.SetActive(false);
        gun.Ammo = 5;
        Assert.That(bound._label.text, Is.EqualTo("Ammo 6"), "A hidden HUD must not listen.");
        bound.gameObject.SetActive(true);
        Assert.That(bound._label.text, Is.EqualTo("Ammo 5"), "A reopened HUD must read the current count.");

        // One of 32 enemies dies in each frame from frame 10. The door opens with the last one.
        Enemy[] scanned = Enumerable.Range(0, 32).Select(_ => new Enemy()).ToArray();
        Enemy[] counted = Enumerable.Range(0, 32).Select(_ => new Enemy()).ToArray();
        LoopBefore looped = Build<LoopBefore>(room => { room._enemies = scanned; room._door = new Door(); });
        LoopAfter told = Build<LoopAfter>(room => { room._enemies = counted; room._door = new Door(); });
        foreach (Enemy enemy in counted) enemy.Room = told;
        yield return null;
        int warm = scanned.Sum(enemy => enemy.Checks);
        for (int frame = 0; frame < 60; frame++)
        {
            if (frame >= 10 && frame < 42)
            {
                scanned[frame - 10].Die();
                counted[frame - 10].Die();
            }
            yield return null;
            Assert.That(told._door.IsOpen, Is.EqualTo(looped._door.IsOpen));
            Assert.That(told._door.IsOpen, Is.EqualTo(frame >= 41), "The door opens with the last enemy.");
        }
        Add("active", scanned.Sum(enemy => enemy.Checks) - warm, counted.Sum(enemy => enemy.Calls), "60 frames, 32 enemies, each dies once");
        Object.Destroy(looped.gameObject);

        Sink quiet = new Sink();
        Logger logger = new Logger(quiet) { logEnabled = false };
        Enemy[] joined = Enumerable.Range(0, 128).Select(_ => new Enemy()).ToArray();
        Enemy[] skipped = Enumerable.Range(0, 128).Select(_ => new Enemy()).ToArray();
        new LogsBefore { _logger = logger, _enemies = joined }.Report();
        LogsAfter guarded = new LogsAfter { _logger = logger, _enemies = skipped };
        guarded.Report();
        Assert.That(quiet.Received, Is.Zero);
        Add("logs", joined.Sum(enemy => enemy.Labels), skipped.Sum(enemy => enemy.Labels), "128 messages with logging off");
        logger.logEnabled = true;
        guarded.Report();
        Assert.That(quiet.Received, Is.EqualTo(128), "Every message must arrive with logging on.");

        // Eight waves of two bullets. Both bullets hit before the next wave.
        GameObject model = new GameObject("Bullet");
        model.SetActive(false);
        Bullet prefab = model.AddComponent<Bullet>();
        PoolBefore spawner = Build<PoolBefore>(gunner => gunner._prefab = prefab);
        PoolAfter pooled = Build<PoolAfter>(gunner => gunner._prefab = prefab);
        int[] created = new int[2];
        for (int side = 0; side < 2; side++)
        {
            Bullet.Created = 0;
            for (int wave = 0; wave < 8; wave++)
            {
                Bullet[] shots = Enumerable.Range(0, 2).Select(_ => side == 0 ? spawner.Fire() : pooled.Fire()).ToArray();
                Assert.That(shots.Distinct().Count(shot => shot.gameObject.activeSelf), Is.EqualTo(2));
                foreach (Bullet shot in shots) shot.Hit();
                yield return null;
            }
            created[side] = Bullet.Created;
        }
        Add("pool", created[0], created[1], "8 waves of 2 bullets");

        int[] damage = { -3, 2, 5, 0, 8, 13 };
        AllocBefore fresh = new AllocBefore();
        AllocAfter reused = new AllocAfter();
        int[] sums = new int[2];
        using ProfilerRecorder recorder = new ProfilerRecorder(ProfilerCategory.Internal, "GC.Alloc", 1024,
            ProfilerRecorderOptions.CollectOnlyOnCurrentThread);
        int Sample(Action work)
        {
            recorder.Reset();
            recorder.Start();
            work();
            recorder.Stop();
            return recorder.Count;
        }
        void Fresh() { for (int i = 0; i < 64; i++) foreach (int value in fresh.Filter(damage, i % 6)) sums[0] += value; }
        void Reused() { for (int i = 0; i < 64; i++) foreach (int value in reused.Filter(damage, i % 6)) sums[1] += value; }
        Action first = Fresh, second = Reused;
        first(); second();
        sums[0] = sums[1] = 0;
        Assert.That(Sample(() => { }), Is.Zero, "The idle probe must stay quiet.");
        int allocated = Sample(first), kept = Sample(second);
        Assert.That(sums[1], Is.EqualTo(sums[0]));
        Add("alloc", allocated, kept, "64 filters after one warm-up run");

        _record.unity = Application.unityVersion;
        _record.device = SystemInfo.graphicsDeviceName + ", " + SystemInfo.graphicsDeviceType;
        Sign();
        string run = Environment.GetEnvironmentVariable("CODE_COSTS_OUT");
        File.WriteAllText(Path.Combine(run, "record.json"), JsonUtility.ToJson(_record, true) + "\n");
    }
}
