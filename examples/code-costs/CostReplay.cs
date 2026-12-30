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
        bound.gameObject.SetActive(false);
        gun.Ammo = 5;
        Assert.That(bound._label.text, Is.EqualTo("6"), "A hidden HUD must not listen.");
        bound.gameObject.SetActive(true);
        Assert.That(bound._label.text, Is.EqualTo("5"), "A reopened HUD must read the current count.");

        // One of 128 enemies joins each round and leaves three rounds later.
        Enemy[] scanned = Enumerable.Range(0, 128).Select(_ => new Enemy()).ToArray();
        Enemy[] listed = Enumerable.Range(0, 128).Select(_ => new Enemy()).ToArray();
        ActiveBefore all = new ActiveBefore { _enemies = scanned };
        ActiveAfter some = new ActiveAfter();
        for (int round = 0; round < 16; round++)
        {
            scanned[round * 31 % 128].IsActive = true;
            some.Join(listed[round * 31 % 128]);
            if (round >= 3)
            {
                scanned[(round - 3) * 31 % 128].IsActive = false;
                some.Leave(listed[(round - 3) * 31 % 128]);
            }
            all.Step();
            some.Step();
        }
        Assert.That(listed.Select(enemy => enemy.Ticks), Is.EqualTo(scanned.Select(enemy => enemy.Ticks)));
        Add("active", scanned.Sum(enemy => enemy.Checks), listed.Sum(enemy => enemy.Ticks), "16 rounds, 128 enemies, three active");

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

        // Twelve hits of eight sparks. Both sides keep every spark at its own hit.
        ParticleSystem Sparks(string name)
        {
            ParticleSystem system = new GameObject(name).AddComponent<ParticleSystem>();
            system.Stop(true, ParticleSystemStopBehavior.StopEmittingAndClear);
            ParticleSystem.MainModule main = system.main;
            main.simulationSpace = ParticleSystemSimulationSpace.World;
            main.cullingMode = ParticleSystemCullingMode.AlwaysSimulate;
            main.startLifetime = .8f;
            main.startSpeed = 1;
            main.loop = false;
            main.playOnAwake = true;
            ParticleSystem.ShapeModule shape = system.shape;
            shape.radius = .05f;
            return system;
        }
        ParticleSystem pattern = Sparks("Sparks");
        ParticleSystem.EmissionModule burst = pattern.emission;
        burst.rateOverTime = 0;
        burst.SetBursts(new[] { new ParticleSystem.Burst(0, 8) });
        ParticleSystem shared = Sparks("Shared sparks");
        ParticleSystem.EmissionModule silent = shared.emission;
        silent.enabled = false;
        EmitBefore one = Build<EmitBefore>(weapon => weapon._prefab = pattern);
        EmitAfter emitter = Build<EmitAfter>(weapon => weapon._sparks = shared);
        Vector3[] points = Enumerable.Range(0, 12).Select(i => new Vector3(i * 10, 0, 0)).ToArray();
        ParticleSystem[] Copies() => Object.FindObjectsByType<ParticleSystem>(FindObjectsInactive.Include, FindObjectsSortMode.None);
        HashSet<ParticleSystem> known = new HashSet<ParticleSystem>(Copies());
        foreach (Vector3 point in points)
        {
            one.Hit(point);
            shared.transform.position = Vector3.up * 5;
            emitter.Hit(point);
        }
        yield return null;
        yield return null;
        ParticleSystem[] copies = Copies().Where(system => !known.Contains(system)).ToArray();
        ParticleSystem.Particle[] live = new ParticleSystem.Particle[96];
        Assert.That(copies.Sum(system => system.particleCount), Is.EqualTo(96));
        Assert.That(shared.GetParticles(live), Is.EqualTo(96));
        foreach (Vector3 point in points)
            Assert.That(live.Count(spark => (spark.position - point).magnitude < 2), Is.EqualTo(8), "Sparks must stay at their hit.");
        Add("emit", copies.Length, 1, "12 hits of 8 sparks");

        WaterBefore poured = Build<WaterBefore>(_ => { });
        WaterAfter held = Build<WaterAfter>(_ => { });
        for (int cast = 0; cast < 4; cast++)
        {
            Vector2 point = new Vector2(cast * .2f, .5f);
            poured.Splash(point);
            held.Splash(point);
        }
        Add("water", poured.Films.Distinct().Count(), held.Films.Distinct().Count(), "4 splashes, one at a time");

        _record.unity = Application.unityVersion;
        _record.device = SystemInfo.graphicsDeviceName + ", " + SystemInfo.graphicsDeviceType;
        Sign();
        string run = Environment.GetEnvironmentVariable("CODE_COSTS_OUT");
        File.WriteAllText(Path.Combine(run, "record.json"), JsonUtility.ToJson(_record, true) + "\n");
    }
}
