// Copy into the isolated GamePhysics Editor assembly after the reference probes.
// Render these small gameplay traces separately from the high-count benchmarks.
using System.Collections.Generic;
using System.IO;
using NUnit.Framework;
using Unity.Core;
using Unity.Entities;
using Unity.Physics.Systems;
using Unity.Transforms;
using UnityEngine;
using Dots = Unity.Physics;
using Low = Unity.U2D.Physics;

namespace Qin.UnityPerformance.Cases
{
    public sealed class PhysicsScenes
    {
        const float Dt = 1f / 60f;
        const int Stride = 4;
        readonly List<GameObject> owners = new();
        readonly List<string> tracks = new();

        sealed class Track
        {
            readonly List<string> frames = new();
            readonly List<int> points = new();
            public void Add(Vector2 p)
            {
                points.Add(Mathf.RoundToInt(24 * p.x));
                points.Add(Mathf.RoundToInt(24 * p.y));
            }
            public void Commit()
            {
                frames.Add("[" + string.Join(",", points) + "]");
                points.Clear();
            }
            public override string ToString() => "[" + string.Join(",", frames) + "]";
        }

        GameObject At(Vector3 position)
        {
            var go = new GameObject("Gameplay trace");
            owners.Add(go);
            go.transform.position = position;
            return go;
        }

        void Clear()
        {
            foreach (var go in owners) Object.DestroyImmediate(go);
            owners.Clear();
        }

        void Save(string key, Track track) => tracks.Add("\"" + key + "\":" + track);

        [Test]
        public void Record()
        {
            var mode = Physics.simulationMode;
            var mode2D = Physics2D.simulationMode;
            try
            {
                tracks.Clear();
                Physics.simulationMode = SimulationMode.Script;
                Physics2D.simulationMode = SimulationMode2D.Script;
                Lift();
                Clear();
                Coins();
                Clear();
                Marbles();
                Clear();
                Pins(-.09f, "");
                Clear();
                Pins(-1.6f, "Near");
                Clear();
                Pins(1.6f, "Far");
                string path = Path.Combine(Application.dataPath, "..", "physics-scenes.json");
                File.WriteAllText(path, "{\"fps\":15,\"unity\":\"" + Application.unityVersion +
                    "\",\n" + string.Join(",\n", tracks) + "}\n");
            }
            finally
            {
                Clear();
                Physics.simulationMode = mode;
                Physics2D.simulationMode = mode2D;
            }
        }

        Rigidbody2D Box(float x, float y, float w, float h, RigidbodyType2D type)
        {
            GameObject go = At(new Vector2(x, y));
            go.AddComponent<BoxCollider2D>().size = new Vector2(w, h);
            var body = go.AddComponent<Rigidbody2D>();
            body.bodyType = type;
            body.freezeRotation = true;
            return body;
        }

        void Lift()
        {
            var track = new Track();
            Box(-3, -.3f, 10, .6f, RigidbodyType2D.Static);
            var platform = Box(4, -.3f, 4, .6f, RigidbodyType2D.Kinematic);
            var crate = Box(-2.7f, .8f, 1.6f, 1.6f, RigidbodyType2D.Dynamic);
            var cart = Box(-5.5f, .8f, 1.2f, 1.5f, RigidbodyType2D.Kinematic);
            Physics2D.SyncTransforms();
            for (int i = 0; i <= 216; i++)
            {
                if (i % Stride == 0)
                {
                    track.Add(cart.position);
                    track.Add(crate.position);
                    track.Add(platform.position);
                    track.Commit();
                }
                if (i == 216) break;
                float travel = Mathf.SmoothStep(-5.5f, 2.4f, i / 120f);
                float rise = Mathf.SmoothStep(0, 3.6f, (i - 130) / 75f);
                cart.MovePosition(new Vector2(travel, .8f + rise));
                platform.MovePosition(new Vector2(4, -.3f + rise));
                Physics2D.Simulate(Dt);
            }
            Assert.That(crate.position.x, Is.InRange(3.1f, 5.8f));
            Assert.That(crate.position.y, Is.InRange(4.3f, 4.6f));
            Save("lift", track);
        }

        void Coins()
        {
            var track = new Track();
            Box(0, -.3f, 20, .6f, RigidbodyType2D.Static);
            var coins = new List<Rigidbody2D>();
            for (int i = 0; i < 12; i++)
            {
                var go = At(new Vector2((i - 5.5f) * .48f, 1.4f));
                go.AddComponent<CircleCollider2D>().radius = .2f;
                var body = go.AddComponent<Rigidbody2D>();
                body.linearVelocity = new Vector2((i - 5.5f) * .34f, 5 + i * 7 % 5 * .65f);
                body.freezeRotation = true;
                coins.Add(body);
            }
            Physics2D.SyncTransforms();
            for (int i = 0; i <= 168; i++)
            {
                if (i % Stride == 0)
                {
                    foreach (var c in coins) track.Add(c.position);
                    track.Commit();
                }
                if (i < 168) Physics2D.Simulate(Dt);
            }
            foreach (var c in coins)
            {
                Assert.That(c.position.y, Is.InRange(.16f, .25f));
                Assert.That(c.linearVelocity.sqrMagnitude, Is.LessThan(.01f));
                c.simulated = false;
            }
            Save("coins", track);
        }

        // Two marble runs share pins. Only one has a floor in the same world.
        void Marbles()
        {
            var settings = Low.PhysicsWorldDefinition.defaultDefinition;
            settings.simulationType = Low.PhysicsWorld.SimulationType.Script;
            settings.gravity = Physics2D.gravity;
            var low = Low.PhysicsWorld.Create(settings);
            try
            {
                var pegs = new Track();
                var core = new Track();
                var other = new Track();
                var classic = new Track();
                var bodies = new List<Low.PhysicsBody>();
                var controls = new List<Rigidbody2D>();
                var shape = low.CreateBody();
                Vector2 offset = Vector2.right * 30;
                void Bumper(Vector2 p, float radius, bool floor)
                {
                    shape.CreateShape(Low.CircleGeometry.Create(radius, p));
                    if (!floor) shape.CreateShape(Low.CircleGeometry.Create(radius, p + offset));
                    At(p).AddComponent<CircleCollider2D>().radius = radius;
                    if (floor) At(p + offset).AddComponent<CircleCollider2D>().radius = radius;
                }
                for (int row = 0; row < 3; row++)
                for (int n = -2; n <= 2; n++)
                {
                    Vector2 p = new Vector2(n * 2.45f + (row == 1 ? 1.15f : -.4f), 6f - 2 * row);
                    pegs.Add(p);
                    Bumper(p, .43f, false);
                }
                pegs.Commit();
                for (int i = -15; i <= 15; i++) Bumper(new Vector2(.5f * i, -.5f), .5f, true);
                for (int i = 0; i < 18; i++)
                foreach (int side in new[] {-1, 1})
                    Bumper(new Vector2(side * 7.5f, i * .5f), .5f, false);
                for (int i = 0; i < 10; i++)
                {
                    var start = new Vector2((i - 4.5f) * 1.14f, 8 + (i % 3) * .48f);
                    GameObject go = At(start);
                    go.AddComponent<CircleCollider2D>().radius = .39f;
                    controls.Add(go.AddComponent<Rigidbody2D>());
                    for (int j = 0; j < 2; j++)
                    {
                        var def = Low.PhysicsBodyDefinition.defaultDefinition;
                        def.type = Low.PhysicsBody.BodyType.Dynamic;
                        def.position = start + j * offset;
                        var b = low.CreateBody(def);
                        b.CreateShape(Low.CircleGeometry.Create(.39f));
                        bodies.Add(b);
                    }
                }
                Physics2D.SyncTransforms();
                for (int i = 0; i <= 192; i++)
                {
                    if (i % Stride == 0)
                    {
                        for (int n = 0; n < controls.Count; n++)
                        {
                            classic.Add(controls[n].position);
                            core.Add(bodies[2 * n].position);
                            other.Add(bodies[2 * n + 1].position - offset);
                        }
                        classic.Commit();
                        core.Commit();
                        other.Commit();
                    }
                    if (i == 192) break;
                    Physics2D.Simulate(Dt);
                    low.Simulate(Dt);
                }
                int lost = 0;
                for (int n = 0; n < controls.Count; n++)
                {
                    Assert.That(controls[n].position.y, Is.Positive);
                    Assert.That(bodies[2 * n].position.y, Is.Positive);
                    if (bodies[2 * n + 1].position.y < 0) lost++;
                }
                Assert.That(lost, Is.Positive);
                Save("pegs", pegs);
                Save("core", core);
                Save("mixed", other);
                Save("classic", classic);
            }
            finally { low.Destroy(); }
        }

        // A free shot scatters ten balls across a horizontal board in two 3D worlds.
        void Pins(float offset, string lane)
        {
            using var sphere = Dots.SphereCollider.Create(new Dots.SphereGeometry { Radius = .56f });
            using var world = new World("Knockdown");
            var systems = DefaultWorldInitialization.GetAllSystems(WorldSystemFilterFlags.Default);
            DefaultWorldInitialization.AddSystemsToRootLevelSystemGroups(world, systems);
            var physics = world.GetExistingSystemManaged<PhysicsSystemGroup>();
            var manager = world.EntityManager;
            var classic = new List<Rigidbody>();
            var entities = new List<Entity>();
            void Add(Vector3 position, float speed)
            {
                var go = At(position);
                go.AddComponent<UnityEngine.SphereCollider>().radius = .56f;
                var ball = go.AddComponent<Rigidbody>();
                classic.Add(ball);
                ball.useGravity = false;
                ball.linearVelocity = Vector3.right * speed;
                var entity = manager.CreateEntity();
                entities.Add(entity);
                manager.AddComponentData(entity, LocalTransform.FromPosition(position));
                manager.AddComponentData(entity, new Dots.PhysicsCollider { Value = sphere });
                manager.AddComponentData(entity, new Dots.PhysicsVelocity { Linear = ball.linearVelocity });
                manager.AddComponentData(entity, Dots.PhysicsMass.CreateDynamic(sphere.Value.MassProperties, 1f));
                manager.AddComponentData(entity, new Dots.PhysicsGravityFactor { Value = 0 });
                manager.AddSharedComponent(entity, new Dots.PhysicsWorldIndex(0));
            }
            Add(new Vector3(-6,0,offset), 12);
            for (int j = 0; j < 4; j++)
            for (int k = 0; k <= j; k++)
                Add(new Vector3(.75f + j * 1.08f, 0, (k - j * .5f) * 1.19f), 0);
            Physics.SyncTransforms();
            var rb = new Track();
            var ecs = new Track();
            for (int i = 0; i <= 156; i++)
            {
                if (i % Stride == 0)
                {
                    manager.CompleteAllTrackedJobs();
                    for (int n = 0; n < classic.Count; n++)
                    {
                        var p = classic[n].position;
                        var q = manager.GetComponentData<LocalTransform>(entities[n]).Position;
                        rb.Add(new Vector2(p.x, p.z));
                        ecs.Add(new Vector2(q.x, q.z));
                    }
                    rb.Commit();
                    ecs.Commit();
                }
                if (i == 156) break;
                Physics.Simulate(Dt);
                world.SetTime(new TimeData((i + 1) * Dt, Dt));
                physics.Update();
            }
            int moved = 0, movedEcs = 0;
            for (int i = 1; i < entities.Count; i++)
            {
                if (classic[i].linearVelocity.sqrMagnitude > .01f) moved++;
                var v = manager.GetComponentData<Dots.PhysicsVelocity>(entities[i]).Linear;
                if (v.x * v.x + v.z * v.z > .01f) movedEcs++;
            }
            Assert.That(moved, Is.Positive);
            Assert.That(movedEcs, Is.Positive);
            Save("rigid" + lane, rb);
            Save("ecs" + lane, ecs);
        }
    }
}
