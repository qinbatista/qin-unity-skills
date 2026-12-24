// Capture-only replacement for LightingBench/Runtime/CarRun.cs in the disposable UnityCar copy.
// Never use these frames as measurements of the unmodified benchmark.
using System;
using System.Collections;
using System.IO;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.SceneManagement;

public sealed class MovingReceivers : MonoBehaviour
{
    const int Frames = 90;
    const float Period = 3f;
    readonly Transform[] balls = new Transform[3];
    Vector3 lamp;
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
        renderer.reflectionProbeUsage = ReflectionProbeUsage.BlendProbes;
        renderer.lightProbeUsage = rig.Id == "direct" || rig.Id == "unlitProbes"
            ? LightProbeUsage.Off : LightProbeUsage.BlendProbes;
        return go.transform;
    }

    public void Setup(string id)
    {
        rig = new CarRig(id);
        lamp = rig.Key.transform.position;
        // Leave room for the near contact shadows above the playback bar.
        rig.Camera.transform.SetPositionAndRotation(rig.Start + new Vector3(-.63f, 0, 0),
            Quaternion.Euler(11.5f, 99f, 0));
        balls[0] = Sphere("Vermilion", .21f, new Color(.98f, .19f, .055f), .18f, .71f);
        balls[1] = Sphere("Pearl", .18f, new Color(.96f, .96f, .94f), .04f, .34f);
        balls[2] = Sphere("Cobalt", .26f, new Color(.065f, .56f, 1f), .55f, .85f);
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
        if (rig.Id == "moving" || rig.Id == "surface")
            rig.Key.transform.position = lamp + Vector3.forward * (2.4f * Mathf.Sin(angle));
    }

    IEnumerator Start()
    {
        string id = Argument("-case");
        string folder = Argument("-recordTo");
        Directory.CreateDirectory(folder);
        QualitySettings.vSyncCount = 0;
        Application.runInBackground = true;
        if (CarRig.SceneFor(id) != 0) yield return SceneManager.LoadSceneAsync(CarRig.SceneFor(id));
        Setup(id);
        var tex = new Texture2D(1280, 720, TextureFormat.RGB24, false);
        // Batch mode does not drive the display loop. Render exactly one URP frame per pose.
        rig.Camera.enabled = false;
        var camera = rig.Camera.transform;
        var car = GameObject.Find("Car").transform;
        var view = camera.localToWorldMatrix;
        var model = car.localToWorldMatrix;
        for (int i = -30; i < Frames; i++)
        {
            Pose(i);
            rig.Camera.Render();
            yield return null;
            if (view != camera.localToWorldMatrix || model != car.localToWorldMatrix)
                throw new InvalidOperationException("The fixed view or vehicle moved");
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
