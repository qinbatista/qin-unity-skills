// Capture-only replacement for LightingBench/Runtime/CarRun.cs in the disposable UnityCar copy.
// Never use these frames as measurements of the unmodified benchmark.
using System;
using System.Collections;
using System.IO;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using UnityEngine.SceneManagement;

public sealed class MovingReceivers : MonoBehaviour
{
    const int Frames = 90;
    const float Period = 3f;
    readonly Transform[] balls = new Transform[3];
    CarRig rig;

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
    static void Launch()
    {
        var go = new GameObject(nameof(MovingReceivers));
        DontDestroyOnLoad(go);
        go.AddComponent<MovingReceivers>();
    }

    static string Argument(string flag)
    {
        var args = Environment.GetCommandLineArgs();
        int i = Array.IndexOf(args, flag);
        if (i < 0 || i + 1 >= args.Length) throw new ArgumentException(flag);
        return args[i + 1];
    }

    Transform Sphere(string label, float radius, Color color, float metallic, float smoothness)
    {
        var go = GameObject.CreatePrimitive(PrimitiveType.Sphere);
        go.name = label;
        go.transform.localScale = Vector3.one * (2 * radius);
        go.GetComponent<Collider>().enabled = false;
        var renderer = go.GetComponent<MeshRenderer>();
        var mat = new Material(Shader.Find("Universal Render Pipeline/Lit"));
        mat.SetColor("_BaseColor", color);
        mat.SetFloat("_Metallic", metallic);
        mat.SetFloat("_Smoothness", smoothness);
        renderer.sharedMaterial = mat;
        renderer.shadowCastingMode = ShadowCastingMode.On;
        renderer.receiveShadows = true;
        renderer.reflectionProbeUsage = ReflectionProbeUsage.Off;
        renderer.lightProbeUsage = LightProbeUsage.Off;
        return go.transform;
    }

    static int SceneIndex(string id) => id switch
    {
        "direct" or "surface" => 0,
        "directGlow" or "surfaceGlow" => 1,
        "lightmap" or "probes" => 2,
        "lightmapGlow" or "probesGlow" or "staticCube" or "bothCube" or "realtimeCube" => 3,
        "static" => 4,
        _ => throw new ArgumentException(id)
    };

    void Setup(string id)
    {
        bool liveGI = id == "surface" || id == "surfaceGlow";
        bool cube = id.EndsWith("Cube", StringComparison.Ordinal);
        bool sphereGI = cube || id == "probes" || id == "probesGlow";
        bool sphereCube = cube && id != "staticCube";
        rig = new CarRig(liveGI ? "surface" : "key");
        if (liveGI)
        {
            var volume = GameObject.Find("Bounce").GetComponent<Volume>();
            volume.sharedProfile.TryGet<SurfaceCacheGIVolumeOverride>(out var gi);
            // The camera is outside the bay. Keep both the near door and rear wall in range.
            gi.volumeSize.Override(36);
            gi.lightTransportSampleCount.Override(4);
            gi.lightTransportRayTracingNormalBias.Override(.02f);
        }
        if (SceneIndex(id) == 1)
        {
            // Unity 6.7 tracks visible material emission and realtime GI contribution separately.
            foreach (string side in new[] { "Left", "Right", "Back" })
            {
                var door = GameObject.Find(side + "DoorEmissive").GetComponent<MeshRenderer>();
                door.sharedMaterial.globalIlluminationFlags |= MaterialGlobalIlluminationFlags.RealtimeIndirectEmission;
            }
        }
        rig.Probe.enabled = cube;
        if (cube)
        {
            if (!rig.Probe.bakedTexture) throw new InvalidOperationException("Missing baked room");
            foreach (var r in FindObjectsByType<MeshRenderer>(FindObjectsSortMode.None))
                r.reflectionProbeUsage = ReflectionProbeUsage.BlendProbes;
            if (id == "realtimeCube")
            {
                rig.Probe.mode = ReflectionProbeMode.Realtime;
                rig.Probe.refreshMode = ReflectionProbeRefreshMode.EveryFrame;
                rig.Probe.timeSlicingMode = ReflectionProbeTimeSlicingMode.NoTimeSlicing;
            }
        }
        // The key is stationary in all comparisons, including Surface Cache GI.
        // Leave room for the near contact shadows above the playback bar.
        rig.Camera.transform.SetPositionAndRotation(rig.Start + new Vector3(-.63f, 0, 0),
            Quaternion.Euler(11.5f, 99f, 0));
        balls[0] = Sphere("Vermilion", .21f, new Color(.98f, .19f, .055f), .18f, .71f);
        balls[1] = Sphere("Pearl", .18f, new Color(.96f, .96f, .94f), .04f, .34f);
        balls[2] = Sphere("Cobalt", .26f, new Color(.065f, .56f, 1f), .55f, .85f);
        foreach (var ball in balls)
        {
            var mesh = ball.GetComponent<MeshRenderer>();
            if (sphereGI) mesh.lightProbeUsage = LightProbeUsage.BlendProbes;
            if (sphereCube) mesh.reflectionProbeUsage = ReflectionProbeUsage.BlendProbes;
        }
        var switches = new
        {
            glow = CarDoor("Left") && CarDoor("Right") && CarDoor("Back"),
            readsGI = balls[0].GetComponent<MeshRenderer>().lightProbeUsage == LightProbeUsage.BlendProbes,
            readsCube = balls[0].GetComponent<MeshRenderer>().reflectionProbeUsage != ReflectionProbeUsage.Off,
            staticCube = GameObject.Find("Car").GetComponentInChildren<MeshRenderer>().reflectionProbeUsage != ReflectionProbeUsage.Off,
            environment = RenderSettings.reflectionIntensity,
            sky = RenderSettings.skybox != null,
            ambient = RenderSettings.ambientLight.maxColorComponent,
            bounce = rig.Key.bounceIntensity
        };
        if (switches.glow != (SceneIndex(id) == 1 || SceneIndex(id) == 3) || switches.readsGI != sphereGI ||
            switches.staticCube != cube || switches.readsCube != sphereCube || switches.environment != 0 ||
            switches.sky || switches.ambient != 0 || (id == "static" && switches.bounce != 0))
            throw new InvalidOperationException("Unexpected lighting contributions " + switches);
        Debug.Log("RECEIVERS " + switches);
    }

    static bool CarDoor(string side)
    {
        var m = GameObject.Find(side + "DoorEmissive").GetComponent<MeshRenderer>().sharedMaterial;
        return m.IsKeywordEnabled("_EMISSION") && m.GetTexture("_EmissionMap") != null;
    }

    // Constant gravity between contacts. The bounce count is integral for a seamless loop.
    static void Bounce(Transform ball, float x, float z, float phase, int count)
    {
        float flight = Period / count;
        float t = Mathf.Repeat(phase * count, 1f) * flight;
        float y = ball.localScale.y * .5f + 4.905f * t * (flight - t);
        ball.position = new Vector3(x, y, z);
    }

    public void Pose(int frame)
    {
        float phase = Mathf.Repeat(frame / (float)Frames, 1f);
        float angle = 2 * Mathf.PI * phase;
        Bounce(balls[0], -3.58f, 1.72f + .76f * Mathf.Cos(angle), phase + .085f, 4);
        Bounce(balls[1], -3.56f, -.38f + .55f * Mathf.Sin(angle), phase + .17f, 5);
        Bounce(balls[2], -1.90f + 1.22f * Mathf.Sin(angle), -3.33f, phase + .07f, 3);
    }

    IEnumerator Start()
    {
        string id = Argument("-case");
        string folder = Argument("-recordTo");
        Directory.CreateDirectory(folder);
        QualitySettings.vSyncCount = 0;
        Application.runInBackground = true;
        if (SceneIndex(id) != 0) yield return SceneManager.LoadSceneAsync(SceneIndex(id));
        Setup(id);
        var tex = new Texture2D(1280, 720, TextureFormat.RGB24, false);
        // Batch mode does not drive the display loop. Render exactly one URP frame per pose.
        bool nativeGI = id == "surface" || id == "surfaceGlow";
        rig.Camera.enabled = nativeGI;
        var camera = rig.Camera.transform;
        var car = GameObject.Find("Car").transform;
        var view = camera.localToWorldMatrix;
        var lightPose = rig.Key.transform.localToWorldMatrix;
        var model = car.localToWorldMatrix;
        for (int i = -60; i < Frames; i++)
        {
            Pose(i);
            if (!nativeGI) rig.Camera.Render();
            yield return null;
            if (view != camera.localToWorldMatrix || model != car.localToWorldMatrix ||
                lightPose != rig.Key.transform.localToWorldMatrix)
                throw new InvalidOperationException("The fixed view, light or vehicle moved");
            if (i < 0) continue;
            if (i == 0 || i == Frames - 1)
                File.WriteAllText(Path.Combine(folder, i == 0 ? "state.json" : "last.json"), rig.Observe());
            var saved = RenderTexture.active;
            RenderTexture.active = rig.Target;
            tex.ReadPixels(new Rect(0, 0, 1280, 720), 0, 0, false);
            RenderTexture.active = saved;
            File.WriteAllBytes(Path.Combine(folder, $"{i:D3}.jpg"), tex.EncodeToJPG(96));
        }
        Debug.Log("CAR COMPLETE " + id);
        Application.Quit(0);
    }
}
