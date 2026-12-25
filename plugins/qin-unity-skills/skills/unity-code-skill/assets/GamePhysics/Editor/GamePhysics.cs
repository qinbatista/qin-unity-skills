// These tests run only in the new, empty receiver built by replay_game_physics.py.
using System.Collections.Generic;
using NUnit.Framework;
using Unity.Collections;
using Unity.Core;
using Unity.Entities;
using Unity.Physics.Systems;
using Unity.Transforms;
using UnityEngine;
using Dots = Unity.Physics;
using Low = Unity.U2D.Physics;

namespace Qin.UnityPerformance.Cases
{
    public sealed class GamePhysics
    {
        const int Count = 24;
        const int Pairs = 64;
        const float Step = 1f / 60f;
        readonly List<GameObject> owners = new List<GameObject>();
        SimulationMode2D previous2D;
        SimulationMode previous3D;

        [SetUp]
        public void Setup()
        {
            previous2D = Physics2D.simulationMode;
            previous3D = Physics.simulationMode;
            Physics2D.simulationMode = SimulationMode2D.Script;
            Physics.simulationMode = SimulationMode.Script;
        }

        [TearDown]
        public void Cleanup()
        {
            foreach (GameObject owner in owners) Object.DestroyImmediate(owner);
            owners.Clear();
            Physics2D.simulationMode = previous2D;
            Physics.simulationMode = previous3D;
        }

        GameObject Create(Vector3 position)
        {
            var owner = new GameObject("Physics probe");
            owners.Add(owner);
            owner.transform.position = position;
            return owner;
        }

        Rigidbody2D Disk(Vector2 position)
        {
            GameObject go = Create(position);
            go.AddComponent<CircleCollider2D>().radius = .25f;
            return go.AddComponent<Rigidbody2D>();
        }

        static int Dynamic(Rigidbody2D[] bodies)
            => System.Array.FindAll(bodies, body => body.simulated && body.bodyType == RigidbodyType2D.Dynamic).Length;

        [Test]
        public void BodyRoles()
        {
            var bodies = new Rigidbody2D[Count];
            for (int i = 0; i < Count; i++)
            {
                bodies[i] = Disk(new Vector2(i, 0));
                bodies[i].gravityScale = 0;
            }
            int baseline = Dynamic(bodies);
            Assert.That(baseline, Is.EqualTo(Count));
            foreach (Rigidbody2D body in bodies) body.bodyType = RigidbodyType2D.Static;
            Physics2D.Simulate(Step);
            int fixedCount = Dynamic(bodies);
            Assert.That(fixedCount, Is.Zero);
            foreach (Rigidbody2D body in bodies)
                Assert.That(Physics2D.OverlapPoint(body.position).attachedRigidbody, Is.EqualTo(body));

            Rigidbody2D payload = bodies[0];
            payload.bodyType = RigidbodyType2D.Dynamic;
            payload.AddForce(Vector2.up, ForceMode2D.Impulse);
            Physics2D.Simulate(Step);
            Assert.That(payload.position.y, Is.GreaterThan(0));
            int pushed = Dynamic(bodies);
            Assert.That(pushed, Is.EqualTo(1));

            payload.bodyType = RigidbodyType2D.Kinematic;
            payload.MovePosition(Vector2.up);
            Physics2D.Simulate(Step);
            Assert.That(payload.position.y, Is.EqualTo(1).Within(.001f));
            Assert.That(Physics2D.OverlapPoint(Vector2.up).attachedRigidbody, Is.EqualTo(payload));
            int driven = Dynamic(bodies);
            Assert.That(driven, Is.Zero);
            TestContext.WriteLine($"QIN_CASE Dynamic bodies: all={baseline}, fixed={fixedCount}, pushable={pushed}, lift={driven}.");
        }

        [Test]
        public void SettledDrops()
        {
            BoxCollider2D floor = Create(new Vector2(12, -.5f)).AddComponent<BoxCollider2D>();
            floor.size = new Vector2(28, 1);
            var drops = new Rigidbody2D[Count];
            for (int i = 0; i < Count; i++) drops[i] = Disk(new Vector2(i, 2));
            Physics2D.SyncTransforms();
            for (int step = 0; step < 240; step++) Physics2D.Simulate(Step);
            int Visible() => System.Array.FindAll(drops, d => Physics2D.OverlapPoint(d.position)?.attachedRigidbody == d).Length;
            int sleeping = Visible();
            Assert.That(sleeping, Is.EqualTo(Count));
            foreach (Rigidbody2D drop in drops)
            {
                Assert.That(drop.IsTouching(floor) && drop.IsSleeping());
                drop.AddForce(Vector2.up * .5f, ForceMode2D.Impulse);
            }
            Physics2D.Simulate(Step);
            foreach (Rigidbody2D drop in drops)
                Assert.That(drop.IsAwake() && drop.linearVelocity.y > 0);
            for (int step = 0; step < 240; step++) Physics2D.Simulate(Step);
            foreach (Rigidbody2D drop in drops)
            {
                Assert.That(drop.IsTouching(floor) && drop.IsSleeping());
                drop.bodyType = RigidbodyType2D.Static;
            }
            Physics2D.Simulate(Step);
            int stationary = Visible();
            Assert.That(stationary, Is.EqualTo(Count));
            var stored = System.Array.ConvertAll(drops, d => d.position);
            // Check actual blocking independently from point queries.
            Rigidbody2D visitor = Disk(stored[0] + Vector2.up * 2);
            for (int step = 0; step < 120; step++) Physics2D.Simulate(Step);
            Assert.That(visitor.IsTouching(drops[0].GetComponent<CircleCollider2D>()));
            Assert.That(visitor.position.y, Is.EqualTo(stored[0].y + .5f).Within(.03f));
            visitor.simulated = false;
            foreach (Rigidbody2D drop in drops)
            {
                drop.bodyType = RigidbodyType2D.Dynamic;
                drop.simulated = false;
            }
            for (int step = 0; step < 60; step++) Physics2D.Simulate(Step);
            int stopped = Visible();
            Assert.That(stopped, Is.Zero);
            Assert.That(Dynamic(drops), Is.Zero);
            for (int i = 0; i < Count; i++)
            {
                Assert.That(drops[i].position, Is.EqualTo(stored[i]));
                Assert.That(Physics2D.OverlapPoint(stored[i]), Is.Null);
            }
            visitor.simulated = true;
            visitor.position = stored[0] + Vector2.up * 2;
            visitor.WakeUp();
            for (int step = 0; step < 120; step++) Physics2D.Simulate(Step);
            Assert.That(visitor.IsTouching(floor));
            Assert.That(visitor.position.y, Is.EqualTo(stored[0].y).Within(.03f));
            visitor.simulated = false;

            // A gameplay query owns eligibility once the collider leaves the solver.
            var claimed = new HashSet<int>();
            void Collect(Vector2 player)
            {
                for (int i = 0; i < stored.Length; i++)
                    if ((player - stored[i]).sqrMagnitude <= .25f * .25f) claimed.Add(i);
            }
            Collect(new Vector2(-2, 0));
            Assert.That(claimed, Is.Empty);
            Collect(stored[0]);
            Collect(stored[0]);
            Assert.That(claimed, Is.EquivalentTo(new[] {0}));
            foreach (Rigidbody2D drop in drops)
            {
                Vector2 spawn = drop.position + Vector2.up;
                drop.simulated = true;
                drop.position = spawn;
                drop.linearVelocity = Vector2.zero;
                drop.angularVelocity = 0;
                drop.WakeUp();
            }
            Physics2D.Simulate(Step);
            Assert.That(Visible(), Is.EqualTo(Count));
            for (int i = 0; i < Count; i++)
            {
                Assert.That(drops[i].linearVelocity.y, Is.LessThan(0));
                Assert.That(drops[i].position.y, Is.InRange(stored[i].y + .95f, stored[i].y + 1f));
            }
            TestContext.WriteLine($"QIN_CASE Impulse woke {Count} drops. Static blocked the visitor. Disabled let it reach the floor.");
            TestContext.WriteLine($"QIN_CASE Queryable drops: asleep={sleeping}, static={stationary}, disabled={stopped}, awards={claimed.Count}, restored={Visible()}.");
        }


        // Compare steady-state work after landing. Exclude spawn, body changes and index construction.
        [Test]
        public void DropStepCosts()
        {
            try
            {
                CompareSettled(24);
                foreach (GameObject owner in owners) Object.DestroyImmediate(owner);
                owners.Clear();
                CompareSettled(1024);
            }
            finally
            {
                TestContext.WriteLine("QIN_CASE CPU " + SystemInfo.processorType);
            }
        }

        enum PickupPath { Awake, Sleeping, Fixed, Scan, Grid }

        void CompareSettled(int count)
        {
            const int width = 32, rounds = 10, samples = 256;
            var drops = new Rigidbody2D[count];
            var shapes = new CircleCollider2D[count];
            var centers = new Vector2[count];
            var cells = new Dictionary<Vector2Int, List<int>>();
            Vector2Int Cell(Vector2 point) => Vector2Int.FloorToInt(point / 2f);
            for (int i = 0; i < count; i++)
            {
                int x = i % width, y = 3 * (i / width);
                if (x == 0)
                    Create(new Vector2(16, y - .5f)).AddComponent<BoxCollider2D>().size = new Vector2(36, 1);
                drops[i] = Disk(new Vector2(x, y + 1.5f));
                shapes[i] = drops[i].GetComponent<CircleCollider2D>();
            }
            Physics2D.SyncTransforms();
            for (int i = 0; i < 180; i++) Physics2D.Simulate(Step);
            for (int i = 0; i < count; i++)
            {
                Assert.That(drops[i].IsSleeping());
                centers[i] = drops[i].position;
                var extent = Vector2.one * shapes[i].radius;
                Vector2Int lo = Cell(centers[i] - extent), hi = Cell(centers[i] + extent);
                for (int x = lo.x; x <= hi.x; x++)
                    for (int y = lo.y; y <= hi.y; y++)
                    {
                        var cell = new Vector2Int(x, y);
                        if (!cells.TryGetValue(cell, out var bucket))
                            cells.Add(cell, bucket = new List<int>());
                        bucket.Add(i);
                    }
            }

            // Each point has at most one possible winner. Half touch a disk and half miss.
            var points = new Vector2[samples];
            var expected = new int[samples];
            for (int i = 0; i < samples; i++)
            {
                int target = ((i / 2) * 37 + 3) % count;
                expected[i] = i % 2 == 0 ? target : -1;
                points[i] = centers[target] + (i % 2 == 0 ? Vector2.left * .05f : Vector2.up * .65f);
            }

            bool Matches(PickupPath path, int i)
            {
                Vector2 point = points[i];
                int match = expected[i];
                if (path == PickupPath.Scan)
                {
                    for (int j = 0; j < count; j++)
                        if ((point - centers[j]).sqrMagnitude <= .0625f) return j == match;
                    return match == -1;
                }
                if (path == PickupPath.Grid)
                {
                    if (cells.TryGetValue(Cell(point), out var bucket))
                        foreach (int j in bucket)
                            if ((point - centers[j]).sqrMagnitude <= .0625f) return j == match;
                    return match == -1;
                }
                return Physics2D.OverlapPoint(point) == (match < 0 ? null : shapes[match]);
            }

            void Prepare(PickupPath path)
            {
                foreach (var drop in drops)
                {
                    drop.simulated = path != PickupPath.Grid && path != PickupPath.Scan;
                    if (!drop.simulated) continue;
                    drop.bodyType = path == PickupPath.Fixed ? RigidbodyType2D.Static : RigidbodyType2D.Dynamic;
                    if (path == PickupPath.Fixed) continue;
                    drop.sleepMode = path == PickupPath.Awake ? RigidbodySleepMode2D.NeverSleep : RigidbodySleepMode2D.StartAwake;
                    if (path == PickupPath.Awake) drop.WakeUp();
                    else drop.Sleep();
                }
                Physics2D.SyncTransforms();
                for (int i = 0; i < 64; i++)
                {
                    Physics2D.Simulate(Step);
                    Assert.That(Matches(path, i), $"Warm-up {path} point {i}");
                }
                for (int i = 0; i < count; i++)
                {
                    if (path == PickupPath.Awake) Assert.That(drops[i].IsAwake());
                    if (path == PickupPath.Sleeping) Assert.That(drops[i].IsSleeping());
                    Assert.That((centers[i] - drops[i].position).sqrMagnitude, Is.LessThan(.0004f));
                }
            }

            var paths = (PickupPath[])System.Enum.GetValues(typeof(PickupPath));
            var elapsed = new long[paths.Length, rounds];
            for (int round = 0; round < rounds; round++)
                for (int offset = 0; offset < paths.Length; offset++)
                {
                    // Rotate order to avoid always measuring one policy first.
                    var path = paths[(offset + round) % paths.Length];
                    Prepare(path);
                    int correct = 0;
                    long start = System.Diagnostics.Stopwatch.GetTimestamp();
                    for (int i = 0; i < samples; i++)
                    {
                        Physics2D.Simulate(Step);
                        if (Matches(path, i)) correct++;
                    }
                    elapsed[(int)path, round] = System.Diagnostics.Stopwatch.GetTimestamp() - start;
                    Assert.That(correct, Is.EqualTo(samples), $"Pickup parity for {path}");
                }
            foreach (var path in paths)
            {
                var ticks = new long[rounds];
                for (int i = 0; i < rounds; i++) ticks[i] = elapsed[(int)path, i];
                TestContext.WriteLine($"QIN_CASE DROP {count} {path} {samples} {System.Diagnostics.Stopwatch.Frequency} {string.Join(",", ticks)}");
            }
        }


        static int Side(int i) => i % 2 == 0 ? -1 : 1;

        [Test]
        public void ManyBodies2D()
        {
            var settings = Low.PhysicsWorldDefinition.defaultDefinition;
            settings.gravity = Vector2.zero;
            var low = Low.PhysicsWorld.Create(settings);
            try
            {
                var classic = new Collider2D[Pairs * 2];
                var shapes = new Low.PhysicsShape[Pairs * 2];
                for (int i = 0; i < classic.Length; i++)
                {
                    Vector2 position = new Vector2(Side(i), i / 2 * 2);
                    Vector2 velocity = Vector2.left * Side(i);
                    Rigidbody2D disk = Disk(position);
                    disk.gravityScale = 0;
                    disk.linearVelocity = velocity;
                    classic[i] = disk.GetComponent<Collider2D>();
                    var definition = Low.PhysicsBodyDefinition.defaultDefinition;
                    definition.type = Low.PhysicsBody.BodyType.Dynamic;
                    definition.position = position;
                    var body = low.CreateBody(definition);
                    shapes[i] = body.CreateShape(Low.CircleGeometry.Create(.25f));
                    body.linearVelocity = velocity;
                }
                Physics2D.SyncTransforms();
                for (int i = 0; i < 60; i++)
                {
                    Physics2D.Simulate(Step);
                    low.Simulate(Step);
                }
                for (int i = 0; i < classic.Length; i += 2)
                {
                    Assert.That(classic[i].IsTouching(classic[i + 1]), $"Rigidbody2D pair {i/2}");
                    using var contacts = shapes[i].GetContacts(Allocator.Temp);
                    Assert.That(contacts.Length, Is.EqualTo(1), $"PhysicsCore2D pair {i/2}");
                    var hit = contacts[0];
                    Assert.That(hit.shapeA.Equals(shapes[i + 1]) || hit.shapeB.Equals(shapes[i + 1]));
                    Assert.That(hit.manifold.pointCount, Is.Positive);
                }
                TestContext.WriteLine($"QIN_CASE Matched contacts after 60 steps: Rigidbody2D={Pairs}, PhysicsCore2D={Pairs}.");
            }
            finally
            {
                low.Destroy();
            }
        }

        [Test]
        public void ManyBodies3D()
        {
            using var sphere = Dots.SphereCollider.Create(new Dots.SphereGeometry { Radius = .25f });
            using var world = new World("Game Physics receiver");
            var systems = DefaultWorldInitialization.GetAllSystems(WorldSystemFilterFlags.Default);
            DefaultWorldInitialization.AddSystemsToRootLevelSystemGroups(world, systems);
            var physics = world.GetExistingSystemManaged<PhysicsSystemGroup>();
            var manager = world.EntityManager;
            var classic = new Rigidbody[Pairs * 2];
            var entities = new Entity[Pairs * 2];
            for (int i = 0; i < classic.Length; i++)
            {
                var position = new Vector3(Side(i), i / 2 * 2, 0);
                var velocity = Vector3.left * Side(i);
                GameObject ball = Create(position);
                ball.AddComponent<UnityEngine.SphereCollider>().radius = .25f;
                classic[i] = ball.AddComponent<Rigidbody>();
                classic[i].useGravity = false;
                classic[i].linearVelocity = velocity;
                Entity entity = entities[i] = manager.CreateEntity();
                manager.AddComponentData(entity, LocalTransform.FromPosition(position));
                manager.AddComponentData(entity, new Dots.PhysicsCollider { Value = sphere });
                manager.AddComponentData(entity, new Dots.PhysicsVelocity { Linear = velocity });
                manager.AddComponentData(entity, Dots.PhysicsMass.CreateDynamic(sphere.Value.MassProperties, 1f));
                manager.AddComponentData(entity, new Dots.PhysicsGravityFactor { Value = 0 });
                manager.AddSharedComponent(entity, new Dots.PhysicsWorldIndex(0));
            }
            Physics.SyncTransforms();
            for (int i = 0; i < 60; i++)
            {
                Physics.Simulate(Step);
                world.SetTime(new TimeData((i + 1) * Step, Step));
                physics.Update();
            }
            manager.CompleteAllTrackedJobs();
            for (int i = 0; i < classic.Length; i++)
            {
                float edge = classic[i].position.x * Side(i);
                float ecsEdge = manager.GetComponentData<LocalTransform>(entities[i]).Position.x * Side(i);
                Assert.That(edge, Is.EqualTo(.25f).Within(.05f), $"Rigidbody sphere {i}");
                Assert.That(ecsEdge, Is.EqualTo(.25f).Within(.05f), $"Unity Physics sphere {i}");
            }
            TestContext.WriteLine($"QIN_CASE Stopped head-on pairs after 60 steps: Rigidbody={Pairs}, Unity Physics={Pairs}.");
        }
    }
}
