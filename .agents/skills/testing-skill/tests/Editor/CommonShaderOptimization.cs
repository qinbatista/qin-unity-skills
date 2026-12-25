using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Reflection;
using NUnit.Framework;
using Qin.Lighting2D;
using Qin.Lighting2D.Examples;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering.Universal;
using UnityEngine.TestTools;
using Object = UnityEngine.Object;
using Lesson = Qin.Lighting2D.Examples.LanternPlayback.Lesson;

public sealed partial class CommonShaderCases
{
    // Probe the rendered frame's URP 17.7 culling result, not the number of scene components.
    static (int lights, int styles) VisibleLighting(Renderer2DData data)
    {
        var prop = typeof(Renderer2DData).GetProperty("lightCullResult", BindingFlags.Instance | BindingFlags.NonPublic);
        var cull = prop.GetValue(data);
        var visible = (List<Light2D>)cull.GetType().GetProperty("visibleLights").GetValue(cull);
        return (visible.Count, visible.Select(l => l.blendStyleIndex).Distinct().Count());
    }

    void PrepareLightingReview()
    {
        CreateLanternScene();
        var rig = Object.FindFirstObjectByType<LanternPlayback>();
        int front = SortingLayer.NameToID("Front"), back = SortingLayer.NameToID("Background");
        Assert.That(front != 0 && back != 0 && front != back);
        rig.shop.sortingLayerID = back;
        GameObject.Find("Contact").GetComponent<SpriteRenderer>().sortingLayerID = back;
        rig.courier.sortingLayerID = rig.lantern.sortingLayerID = front;
        rig.storm.bolt.sortingLayerID = front;
        foreach (var light in Object.FindObjectsByType<Light2D>(FindObjectsInactive.Include, FindObjectsSortMode.None))
            light.targetSortingLayers = new[] { back, front };

        // Preserve the R storm style. Use another slot for proximity on G in this fixture only.
        var renderer = AssetDatabase.LoadAssetAtPath<Renderer2DData>(_folder + "/Renderer.asset");
        using var settings = new SerializedObject(renderer);
        var styles = settings.FindProperty("m_LightBlendStyles");
        var style = styles.GetArrayElementAtIndex(2);
        style.FindPropertyRelative("maskTextureChannel").intValue = 2;
        style.FindPropertyRelative("blendMode").intValue = 1; // Multiply preserves the local pigment.
        style.FindPropertyRelative("name").stringValue = "Interaction";
        settings.ApplyModifiedPropertiesWithoutUndo();
        renderer.SetDirty();

        // In this artwork the brass, glass and warm fur catch the lantern. Keep the dark cloak out.
        string source = _folder + "/Courier.png";
        var texture = new Texture2D(2, 2, TextureFormat.RGBA32, false, true);
        Assert.That(texture.LoadImage(File.ReadAllBytes(source)));
        var art = texture.GetPixels32();
        Object.DestroyImmediate(texture);
        var coverage = new byte[art.Length];
        for (int i = 0; i < art.Length; ++i)
        {
            var c = art[i];
            float warm = Mathf.InverseLerp(78, 170, c.r) * Mathf.InverseLerp(0, 35, c.r - c.b);
            coverage[i] = (byte)Mathf.RoundToInt(180 * warm);
        }
        string[] path = CommonMapGenerator.Generate(source, CommonMapGenerator.Channels.Mask, coverage, step: 4);
        var material = rig.courier.sharedMaterial;
        material.SetTexture("_MaskTex", AssetDatabase.LoadAssetAtPath<Texture2D>(path.Single()));
        CommonShader2D.RefreshMaps(material);
        EditorUtility.SetDirty(material);
        AssetDatabase.SaveAssets();
        var scene = rig.gameObject.scene;
        Assert.That(EditorSceneManager.SaveScene(scene));
        EditorSceneManager.OpenScene(scene.path);
    }

    // Count changed linear pixels in fixed top-left image coordinates.
    static int Changed(Color[] a, Color[] b, int x, int y, int w, int h, float threshold = 0.01f)
    {
        int changed = 0;
        for (int row = y; row < y + h; ++row)
        for (int col = x; col < x + w; ++col)
        {
            int i = (Height - 1 - row) * Width + col;
            var d = a[i] - b[i];
            if (Mathf.Abs(d.r) + Mathf.Abs(d.g) + Mathf.Abs(d.b) > threshold) ++changed;
        }
        return changed;
    }

    [UnityTest, Timeout(300000)]
    public IEnumerator OptimizeLantern()
    {
        PrepareLightingReview();
        yield return new EnterPlayMode();
        yield return null;
        var rig = Object.FindFirstObjectByType<LanternPlayback>();
        rig.animate = false;
        rig.Sample(Lesson.PointLight, 0, true);
        Camera camera = rig.cameraData.GetComponent<Camera>();
        var flash = rig.storm.GetComponent<Light2D>();
        var renderer = QinLight2DAudit.RendererFor(camera);
        var run = Environment.GetEnvironmentVariable("UNITY_TASK_RUN");
        QinLight2DAudit.Report Inspect() => QinLight2DAudit.Inspect(camera, new[] { rig.courier.transform }, rig.shop);
        // Audit pre-migration URP draws without relying on Common Shader's optional switches.
        var originalShop = rig.shop.sharedMaterial;
        var originalCourier = rig.courier.sharedMaterial;
        var stock = AssetDatabase.LoadAssetAtPath<Material>(
            "Packages/com.unity.render-pipelines.universal/Runtime/Materials/Sprite-Lit-Default.mat");
        Assert.That(stock, Is.Not.Null);
        try
        {
            rig.shop.sharedMaterial = rig.courier.sharedMaterial = stock;
            var initial = QinLight2DAudit.Inspect(camera, new[] { rig.courier.transform });
            var shop = initial.receivers.Single(x => x.path.EndsWith("/TeaHouse"));
            var actor = initial.receivers.Single(x => x.path.EndsWith("/Courier"));
            Assert.That(shop.normalGap && !shop.maskGap, Is.True);
            Assert.That(actor.normalGap && actor.maskGap, Is.True);
            Assert.That(actor.normal, Is.EqualTo("unassigned"));
            Assert.That(rig.courier.sharedMaterial, Is.SameAs(stock));
            Debug.Log("Fox stock receiver audit found both normals and the independent mask.");
        }
        finally
        {
            rig.shop.sharedMaterial = originalShop;
            rig.courier.sharedMaterial = originalCourier;
        }
        var start = Inspect();
        Assert.That(start.sources.Count(x => x.type == "Point"), Is.EqualTo(4));
        Assert.That(start.sources.Count(x => x.type == "Point" && x.enabled), Is.EqualTo(1));
        Assert.That(start.receivers.Count(x => x.maskRole == "independent" && x.maskGap), Is.EqualTo(2));
        Assert.That(start.receivers.Count(x => x.normalGap), Is.EqualTo(3));
        Assert.That(start.receivers.Single(x => x.path.EndsWith("/Courier")).pointCandidates.Single(), Does.EndWith("/Point Light 2D"));
        var target = new RenderTexture(Width, Height, 24, RenderTextureFormat.ARGBHalf, RenderTextureReadWrite.Linear);
        Assert.That(target.Create());
        camera.targetTexture = target;
        Color[] Read(string name, bool save = false)
        {
            Color[] pixels = null;
            Frame(camera, name, save, raw => pixels = raw.GetPixels());
            return pixels;
        }

        try
        {
            rig.Sample(Lesson.Final, 0, true);
            rig.cameraData.renderPostProcessing = false;
            yield return null;
            var report = Inspect();
            File.WriteAllText(Path.Combine(run, "lighting.json"), JsonUtility.ToJson(report, true));
            var selected = report.receivers.Where(x => x.maskRole != "review").ToArray();
            Assert.That(selected.Length, Is.EqualTo(3));
            Assert.That(report.receivers.Any(x => x.maskGap || x.normalGap), Is.False);
            Assert.That(selected.All(x => x.targeted && x.inView && x.normal.StartsWith("material/") && x.mask.StartsWith("material/")));
            CollectionAssert.AreEquivalent(new[] { "Background", "Front", "Front" }, selected.Select(x => x.layer));
            Assert.That(report.receivers.Single(x => x.path.EndsWith("/Contact")).mask, Is.EqualTo("off"));
            Assert.That(report.sources.Count(x => x.enabled && x.type == "Point"), Is.EqualTo(4));
            Assert.That(report.sources.Single(x => x.path.EndsWith("/White flash")).style, Does.EndWith("/R"));

            // Same scene, pose and light settings. Only the registration of the idle event differs.
            Assert.That(flash.intensity, Is.Zero);
            Assert.That(flash.enabled, Is.False);
            flash.enabled = true;
            yield return null;
            var before = Read("Before", true);
            var baseline = VisibleLighting(renderer);
            rig.storm.Sample(StormLight.Duration);
            yield return null;
            var after = Read("After", true);
            var optimized = VisibleLighting(renderer);
            int idleDelta = Changed(before, after, 0, 0, Width, Height, 0.0001f);
            Debug.Log($"Fox idle lights={baseline.lights}->{optimized.lights} styles={baseline.styles}->{optimized.styles} changed={idleDelta}");
            Assert.That(baseline, Is.EqualTo((6, 2)));
            Assert.That(optimized, Is.EqualTo((5, 1)));
            Assert.That(idleDelta, Is.Zero);

            // Switch each material independently under the same four local lights.
            int Relief(SpriteRenderer draw, int x, int y, int w, int h)
            {
                var m = draw.sharedMaterial;
                m.SetFloat("_UseNormalMap", 0);
                int n = Changed(after, Read("Flat " + draw.name), x, y, w, h);
                m.SetFloat("_UseNormalMap", 1);
                return n;
            }
            int foreground = Relief(rig.courier, 413, 536, 278, 284);
            int background = Relief(rig.shop, 1200, 300, 390, 300);
            Debug.Log($"Fox relief Front={foreground} Background={background}");
            Assert.That(foreground, Is.GreaterThan(100));
            Assert.That(background, Is.GreaterThan(100));

            rig.storm.Sample(0);
            Assert.That(flash.enabled);
            rig.storm.bolt.enabled = false;
            yield return null;
            var strike = Read("Strike", true);
            int fox = Changed(after, strike, 413, 536, 278, 284);
            int bell = Changed(after, strike, 177, 360, 104, 113);
            int shelf = Changed(after, strike, 899, 438, 80, 78);
            Debug.Log($"Fox lightning fox={fox} bell={bell} shelf={shelf}");
            Assert.That(fox, Is.GreaterThan(100));
            Assert.That(bell, Is.GreaterThan(10));
            Assert.That(shelf, Is.Zero);
            rig.storm.Sample(StormLight.Duration);

            // Reuse the real carried light as a controlled near/far probe. No new point.
            var lamp = rig.carried;
            var origin = lamp.transform.position;
            var targets = lamp.targetSortingLayers;
            lamp.targetSortingLayers = new[] { rig.courier.sortingLayerID };
            lamp.blendStyleIndex = 2;
            lamp.transform.position = Position(70, 670);
            yield return null;
            var far = Read("Far", true);
            lamp.transform.position = origin;
            yield return null;
            Assert.That(Inspect().sources.Single(x => x.path.EndsWith("/Point Light 2D")).style, Does.EndWith("/G"));
            var near = Read("Near", true);
            rig.courier.sharedMaterial.SetFloat("_UseMaskMap", 0);
            var blocked = Read("Mask disabled");
            int lit = Changed(near, far, 413, 536, 278, 284);
            int spill = Changed(near, far, 450, 838, 400, 60);
            int clipped = 0;
            for (int y = 536; y < 820; ++y)
            for (int x = 413; x < 691; ++x)
            {
                var pixel = near[(Height - y - 1) * Width + x];
                if (pixel.r >= 1 && pixel.g >= 1 && pixel.b >= 1) ++clipped;
            }
            int leak = Changed(blocked, far, 413, 536, 278, 284);
            Debug.Log($"Fox proximity lit={lit} spill={spill} maskOff={leak} white={clipped}");
            Assert.That(clipped, Is.LessThan(100));
            Assert.That(lit, Is.GreaterThan(100));
            Assert.That(spill, Is.Zero);
            Assert.That(leak, Is.Zero);
            rig.courier.sharedMaterial.SetFloat("_UseMaskMap", 1);
            lamp.targetSortingLayers = targets;
            lamp.blendStyleIndex = 0;
            rig.Sample(Lesson.Final, 3, true);
            rig.cameraData.renderPostProcessing = true;
            yield return null;
            Read("Final", true);
            Assert.That(VisibleLighting(renderer).lights, Is.EqualTo(6));
            rig.storm.Sample(StormLight.Duration);
            Assert.That(flash.enabled || rig.storm.bolt.enabled, Is.False);
            rig.storm.Trigger();
            Assert.That(flash.enabled && rig.storm.bolt.enabled);
            rig.storm.enabled = false;
            Assert.That(flash.enabled || rig.storm.bolt.enabled, Is.False);
        }
        finally
        {
            camera.targetTexture = null;
            target.Release();
            Object.DestroyImmediate(target);
        }
        yield return new ExitPlayMode();
    }
}
