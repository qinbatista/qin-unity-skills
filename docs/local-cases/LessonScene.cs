// Editor-only preparation of the five scenes in the isolated UnityCar teaching fixture.
using System;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using Object = UnityEngine.Object;

public static class LessonScene
{
    static string Folder => CarScene.Root + "/Bench/";
    static string Generated => Folder + "Lesson/";

    public static void Prepare()
    {
        var pipeline = CarScene.Setup();
        var forward = (UniversalRendererData)pipeline.rendererDataList[0];
        forward.rendererFeatures.Clear();
        EditorUtility.SetDirty(forward);
        pipeline.additionalLightsShadowmapResolution = 1024;
        pipeline.renderScale = 1;
        EditorUtility.SetDirty(pipeline);
        AssetDatabase.SaveAssets();
        if (!AssetDatabase.IsValidFolder(Generated.TrimEnd('/')))
            AssetDatabase.CreateFolder(Folder.TrimEnd('/'), "Lesson");

        // BuildCar.Build orders these slots as Current, Indirect, Mask, Static, Key.
        // Use their file names only. No shadowmask or original benchmark data is used.
        Scene("Current", LightmapBakeType.Realtime, false);
        Scene("Indirect", LightmapBakeType.Realtime, true);
        Scene("Mask", LightmapBakeType.Mixed, false);
        Scene("Static", LightmapBakeType.Mixed, true);
        Scene("Key", LightmapBakeType.Baked, false);
        Debug.Log("LESSON READY");
    }

    static Material Door(string name, Color tint, bool emit)
    {
        // Ribbed luminous glass. The same map is visible in the unlit door's base color.
        string path = Generated + name;
        var mat = AssetDatabase.LoadAssetAtPath<Material>(path + ".mat");
        if (mat) return mat;
        var glass = new Texture2D(256, 128, TextureFormat.RGB24, true, true);
        for (int y = 0; y < glass.height; y++)
        for (int x = 0; x < glass.width; x++)
        {
            float v = (y + .5f) / glass.height;
            float fill = .32f + .68f * Mathf.Sin(v * Mathf.PI);
            float rib = y % 16 == 0 ? .24f : y % 16 == 1 ? .69f : 1;
            float frame = x % 64 < 2 ? .10f : 1;
            glass.SetPixel(x, y, Color.white * (fill * rib * frame));
        }
        glass.Apply();
        AssetDatabase.CreateAsset(glass, path + ".asset");
        mat = new Material(Shader.Find("Universal Render Pipeline/Lit"));
        mat.SetColor("_BaseColor", new Color(.35f, .40f, .48f));
        mat.SetTexture("_BaseMap", glass);
        mat.SetFloat("_Smoothness", .38f);
        if (emit)
        {
            mat.EnableKeyword("_EMISSION");
            mat.SetTexture("_EmissionMap", glass);
            mat.SetColor("_EmissionColor", tint);
            mat.globalIlluminationFlags = MaterialGlobalIlluminationFlags.BakedEmission
                | MaterialGlobalIlluminationFlags.RealtimeDirectEmission;
        }
        else mat.globalIlluminationFlags = MaterialGlobalIlluminationFlags.EmissiveIsBlack;
        AssetDatabase.CreateAsset(mat, path + ".mat");
        return mat;
    }

    static void Scene(string name, LightmapBakeType mode, bool doors)
    {
        var scene = EditorSceneManager.OpenScene(CarScene.Source);
        string output = CarBake.PathFor(name);
        if (!EditorSceneManager.SaveScene(scene, output)) throw new IOException(output);
        Lightmapping.lightingDataAsset = null;
        Lightmapping.Clear();
        Lightmapping.bakeOnSceneLoad = Lightmapping.BakeOnSceneLoadMode.Never;
        bool mixed = mode == LightmapBakeType.Mixed;
        RenderSettings.skybox = null;
        RenderSettings.sun = null;
        RenderSettings.fog = false;
        RenderSettings.ambientMode = AmbientMode.Flat;
        RenderSettings.ambientLight = Color.black;
        RenderSettings.ambientIntensity = 0;
        RenderSettings.reflectionIntensity = 0;
        RenderSettings.defaultReflectionMode = DefaultReflectionMode.Custom;
        RenderSettings.customReflectionTexture = null;
        Camera.main.clearFlags = CameraClearFlags.SolidColor;
        Camera.main.backgroundColor = Color.black;
        Camera.main.GetUniversalAdditionalCameraData().renderPostProcessing = false;
        var lamp = CarScene.Find<Light>("TopLight1");
        foreach (var light in Object.FindObjectsByType<Light>(FindObjectsSortMode.None))
            light.enabled = light == lamp;
        lamp.type = LightType.Spot;
        lamp.lightmapBakeType = mode;
        lamp.transform.position = new Vector3(-4.38f, 4.12f, 1.78f);
        lamp.transform.LookAt(new Vector3(-1.34f, .55f, -.28f));
        lamp.spotAngle = 116;
        lamp.innerSpotAngle = 85;
        lamp.range = 12;
        lamp.intensity = 12;
        lamp.color = new Color(.94f, .966f, 1);
        lamp.shadows = LightShadows.Soft;
        lamp.bounceIntensity = mode == LightmapBakeType.Baked ? 0 : 1;

        var right = CarScene.Find<MeshRenderer>("RightDoorEmissive");
        var back = CarScene.Find<MeshRenderer>("BackDoorEmissive");
        var left = Object.Instantiate(right, right.transform.parent);
        left.name = "LeftDoorEmissive";
        left.transform.position = new Vector3(0, 2, 5.4f);
        left.transform.localScale = right.transform.localScale = new Vector3(9, 5, .5f);
        string suffix = doors ? "On" : "Off";
        right.sharedMaterial = Door("Right" + suffix, new Color(2.1f, .88f, .28f), doors);
        left.sharedMaterial = Door("Left" + suffix, new Color(.27f, 1.01f, 2.45f), doors);
        back.sharedMaterial = Door("Back" + suffix, new Color(.66f, .91f, 1.22f), doors);

        foreach (var r in Object.FindObjectsByType<MeshRenderer>(FindObjectsSortMode.None))
        {
            if (r != left && r != right && r != back)
            foreach (var mat in r.sharedMaterials)
            {
                if (!mat || !mat.HasProperty("_EmissionColor")) continue;
                mat.SetColor("_EmissionColor", Color.black);
                mat.DisableKeyword("_EMISSION");
                mat.globalIlluminationFlags = MaterialGlobalIlluminationFlags.EmissiveIsBlack;
                EditorUtility.SetDirty(mat);
            }
            if (!r.enabled || !r.TryGetComponent<MeshFilter>(out var f) || !f.sharedMesh) continue;
            GameObjectUtility.SetStaticEditorFlags(r.gameObject, GameObjectUtility.GetStaticEditorFlags(r.gameObject)
                | StaticEditorFlags.ContributeGI | StaticEditorFlags.ReflectionProbeStatic);
            r.receiveGI = ReceiveGI.Lightmaps;
            r.lightProbeUsage = LightProbeUsage.Off;
            r.reflectionProbeUsage = ReflectionProbeUsage.Off;
        }

        var probe = CarScene.Find<ReflectionProbe>("Reflection Probe");
        probe.enabled = mixed && doors;
        probe.mode = ReflectionProbeMode.Baked;
        // Capture near the side panel. Include the whole room, with a short near plane for the balls.
        probe.transform.position = new Vector3(-3.12f, .93f, -.08f);
        probe.center = new Vector3(3.12f, 1.27f, .08f);
        probe.size = new Vector3(12, 5.5f, 12);
        probe.nearClipPlane = .08f;
        probe.farClipPlane = 16;
        probe.resolution = 128;
        probe.boxProjection = true;
        probe.clearFlags = ReflectionProbeClearFlags.SolidColor;
        probe.backgroundColor = Color.black;
        var group = CarScene.Find<LightProbeGroup>("Light Probe Group");
        group.gameObject.SetActive(mixed);
        if (mixed)
        {
            group.enabled = true;
            var points = new System.Collections.Generic.List<Vector3>();
            for (int x = -4; x <= 0; x++)
            for (int y = 0; y < 3; y++)
            for (int z = -4; z <= 3; z++)
                points.Add(group.transform.InverseTransformPoint(new Vector3(x, .16f + y * .84f, z)));
            group.probePositions = points.ToArray();
        }
        var settings = new LightingSettings {
            name = name, bakedGI = mode != LightmapBakeType.Realtime,
            mixedBakeMode = MixedLightingMode.IndirectOnly, lightmapResolution = 12,
            lightmapMaxSize = 512, directSampleCount = 48, indirectSampleCount = 96,
            environmentSampleCount = 24, maxBounces = mixed ? 2 : 0, lightmapPadding = 3
        };
        AssetDatabase.CreateAsset(settings, output + ".lighting");
        Lightmapping.lightingSettings = settings;
        EditorSceneManager.SaveScene(scene);
        AssetDatabase.SaveAssets();
        foreach (var door in new[] { left, right, back })
            if (door.sharedMaterial.IsKeywordEnabled("_EMISSION") != doors)
                throw new InvalidOperationException("Incorrect emission variant on " + door.name);
        if (settings.bakedGI && !Lightmapping.Bake()) throw new InvalidOperationException(name);
        EditorSceneManager.SaveScene(scene);
        AssetDatabase.SaveAssets();
        int maps = LightmapSettings.lightmaps.Length;
        int samples = LightmapSettings.lightProbes?.count ?? 0;
        Debug.Log($"LESSON {name} mode={mode} doors={doors} maps={maps} samples={samples} probe={probe.bakedTexture} bounces={settings.maxBounces}");
        if ((maps > 0) != settings.bakedGI || mixed && samples < 120 || probe.enabled && !probe.bakedTexture)
            throw new InvalidOperationException("Incomplete bake for " + name);
    }
}
