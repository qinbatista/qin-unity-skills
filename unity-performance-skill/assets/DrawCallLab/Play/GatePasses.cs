using System.Collections;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.Rendering;
using Object = UnityEngine.Object;

static partial class GateTrials
{
    public static IEnumerator ColorPass(Camera cam, ReadView view)
    {
        var effect = new Material(Shader.Find("Gate/Damage"));
        var target = BuiltinRenderTextureType.CameraTarget;
        int buffer = Shader.PropertyToID("_CourseCopy");
        using (var post = new CommandBuffer {name="Damage flash"}) {
            cam.AddCommandBuffer(CameraEvent.AfterEverything, post);
            foreach (int percent in new[]{0, 75}) {
                post.Clear();
                effect.SetFloat("_Flash", percent * .01f);
                post.GetTemporaryRT(buffer, -1, -1, 0, FilterMode.Point, RenderTextureFormat.ARGB32);
                post.Blit(target, buffer);
                post.Blit(buffer, target, effect);
                post.ReleaseTemporaryRT(buffer);
                yield return view.Capture("flash" + percent + "-on");
                post.Clear();
                yield return view.Capture("flash" + percent + "-skip");
            }
            cam.RemoveCommandBuffer(CameraEvent.AfterEverything, post);
        }
        Object.Destroy(effect);
    }

    public static IEnumerator Shadows(Camera cam, ReadView view)
    {
        // A separate top-down platform, with a real shadow map and one sun.
        cam.orthographic = true;
        cam.orthographicSize = 4.5f;
        cam.transform.SetPositionAndRotation(new Vector3(0, 18, 0), Quaternion.Euler(90, 0, 0));
        cam.cullingMask = 1 << 10;
        cam.renderingPath = RenderingPath.Forward;
        var light = new GameObject("Sun").AddComponent<Light>();
        light.type = LightType.Directional;
        light.transform.rotation = Quaternion.LookRotation(new Vector3(-1, -1, .25f));
        light.shadows = LightShadows.Hard;
        light.cullingMask = cam.cullingMask;
        QualitySettings.shadows = ShadowQuality.All;
        QualitySettings.shadowDistance = 50;
        QualitySettings.shadowCascades = 0;
        QualitySettings.pixelLightCount = 4;
        Assert.IsTrue(SystemInfo.supportsShadows);
        MeshRenderer Block(Vector3 pos, Vector3 size, Color color)
        {
            var o = GameObject.CreatePrimitive(PrimitiveType.Cube);
            o.layer = 10;
            o.transform.position = pos;
            o.transform.localScale = size;
            var r = o.GetComponent<MeshRenderer>();
            r.sharedMaterial = new Material(Shader.Find("Legacy Shaders/Diffuse")) {color = color};
            r.receiveShadows = true;
            r.shadowCastingMode = ShadowCastingMode.Off;
            return r;
        }
        Block(new Vector3(1, -.5f, 0), new Vector3(14, 1, 7), new Color32(86, 156, 184, 255));
        for (int i = -2; i <= 3; i++)
            Block(new Vector3(i * 2, .005f, -2), new Vector3(1, .01f, .1f), Color.white);
        var rail = Block(Vector3.zero, new Vector3(.8f, 3, 2), new Color32(255, 141, 60, 255));
        foreach (var test in new[]{("void", -6.6f), ("runway", 1f), ("outside", 8.7f)}) {
            rail.transform.position = new Vector3(test.Item2, 1.5f, 0);
            rail.shadowCastingMode = ShadowCastingMode.On;
            yield return view.Capture(test.Item1 + "-cast");
            rail.shadowCastingMode = ShadowCastingMode.Off;
            yield return view.Capture(test.Item1 + "-skip");
        }
        foreach (var r in Object.FindObjectsByType<MeshRenderer>()) {
            if (r.gameObject.layer != 10) continue;
            Object.Destroy(r.sharedMaterial);
            Object.Destroy(r.gameObject);
        }
        Object.Destroy(light.gameObject);
    }
}
