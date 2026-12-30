using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using NUnit.Framework;
using Unity.Profiling;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Rendering;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;
using Object = UnityEngine.Object;

// Record five scenes twice from the same player camera. The map pictures are drawn afterwards,
// with solid models for what the player camera drew and pale ones for what it skipped.
public sealed partial class SceneReplay
{
    private const int Width = 1040, Height = 660, Warmup = 12, Samples = 24, ToyLayer = 8, MapLayer = 9;
    private static readonly float Side = Mathf.Tan(20 * Mathf.Deg2Rad) * Width / Height;
    private static readonly Color Sky = new Color32(158, 214, 245, 255);
    private static readonly Vector3[] Hidden =
    {
        new Vector3(5.7f, 0, 12f), new Vector3(6f, 0, 19f), new Vector3(-6f, 0, 12f), new Vector3(-3.2f, 0, 12f), new Vector3(-.4f, 0, 12f),
        new Vector3(-7.8f, 0, 16.2f), new Vector3(-5f, 0, 16.2f), new Vector3(-2.2f, 0, 16.2f), new Vector3(.4f, 0, 16.2f), new Vector3(-3.6f, 0, 20f)
    };

    [Serializable] private sealed class Mark { public string view; public float x, y, w, h; public bool drawn; }
    [Serializable] private sealed class Reading { public string name; public long[] draws = new long[Samples]; public int visible; }
    [Serializable]
    private sealed class Record
    {
        public string unity = Application.unityVersion, device = SystemInfo.graphicsDeviceName, api = SystemInfo.graphicsDeviceType.ToString(), pipeline = "Built-in";
        public int width = Width, height = Height, warmup = Warmup, samples = Samples;
        public List<Reading> readings = new List<Reading>();
        public List<Mark> marks = new List<Mark>();
    }

    private Record _record;
    private string _run;
    private Camera _player, _map;
    private Material _toy, _ghost, _light;
    private Scene _scene;

    private static string Tag => Environment.GetEnvironmentVariable("UNITY_TEST_ASSET_TAG");
    private static string WallScene => "Assets/" + Tag + "/Wall.unity";

    private static Material Paint(string shader)
    {
        Shader found = Shader.Find("Qin/" + shader);
        Assert.IsNotNull(found, shader);
        return new Material(found);
    }

    private static MeshRenderer Place(Mesh mesh, Material material, Vector3 position, int layer = ToyLayer)
    {
        var item = new GameObject(mesh.name, typeof(MeshFilter), typeof(MeshRenderer)) { layer = layer };
        item.transform.position = position;
        item.GetComponent<MeshFilter>().sharedMesh = mesh;
        MeshRenderer renderer = item.GetComponent<MeshRenderer>();
        renderer.sharedMaterial = material;
        renderer.shadowCastingMode = ShadowCastingMode.Off;
        renderer.receiveShadows = false;
        renderer.lightProbeUsage = LightProbeUsage.Off;
        renderer.reflectionProbeUsage = ReflectionProbeUsage.Off;
        return renderer;
    }

    private static Camera Eye(string name)
    {
        Camera camera = new GameObject(name).AddComponent<Camera>();
        camera.clearFlags = CameraClearFlags.SolidColor;
        camera.backgroundColor = Sky;
        camera.fieldOfView = 40;
        camera.nearClipPlane = .1f;
        camera.farClipPlane = 200;
        camera.allowHDR = false;
        camera.cullingMask = ~(1 << MapLayer);
        camera.useOcclusionCulling = false;
        camera.transform.position = new Vector3(0, 1.7f, 0);
        return camera;
    }

    private static MeshRenderer[] Trees(Material material, params Vector3[] spots)
    {
        Mesh[] kinds = { Toy.Tree(false), Toy.Tree(true) };
        return spots.Select((spot, i) => Place(kinds[i % 3 == 1 ? 1 : 0], material, spot)).ToArray();
    }

    // Occlusion data belongs to a saved scene. Bake it in its own launch, before the test.
    public static void Bake()
    {
        // Count one draw for each shadow. Screen-space shadows would draw every model once more for depth.
        foreach (GraphicsTier tier in new[] { GraphicsTier.Tier1, GraphicsTier.Tier2, GraphicsTier.Tier3 })
        {
            TierSettings settings = EditorGraphicsSettings.GetTierSettings(NamedBuildTarget.Standalone, tier);
            settings.cascadedShadowMaps = false;
            EditorGraphicsSettings.SetTierSettings(NamedBuildTarget.Standalone, tier, settings);
        }
        EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
        Material toy = Paint("Toy");
        AssetDatabase.CreateAsset(toy, "Assets/" + Tag + "/Toy.mat");
        Eye("Player");
        MeshRenderer wall = Place(Toy.Wall(11, 4), toy, new Vector3(-4, 0, 7), 0);
        GameObjectUtility.SetStaticEditorFlags(wall.gameObject, StaticEditorFlags.OccluderStatic | StaticEditorFlags.OccludeeStatic);
        foreach (MeshRenderer tree in Trees(toy, Hidden)) GameObjectUtility.SetStaticEditorFlags(tree.gameObject, StaticEditorFlags.OccludeeStatic);
        OcclusionArea area = new GameObject("Course").AddComponent<OcclusionArea>();
        area.center = new Vector3(0, 3, 10);
        area.size = new Vector3(40, 8, 36);
        Assert.IsTrue(EditorSceneManager.SaveScene(SceneManager.GetActiveScene(), WallScene));
        StaticOcclusionCulling.smallestOccluder = 1;
        StaticOcclusionCulling.smallestHole = .25f;
        Assert.IsTrue(StaticOcclusionCulling.Compute(), "No occlusion data");
        Assert.IsTrue(EditorSceneManager.SaveScene(SceneManager.GetActiveScene()));
    }

    private IEnumerator Read(string name, IEnumerable<Renderer> items)
    {
        var reading = new Reading { name = name };
        using (ProfilerRecorder draws = ProfilerRecorder.StartNew(ProfilerCategory.Render, "Draw Calls Count", 32))
        {
            Assert.IsTrue(draws.Valid);
            for (int i = -Warmup; i < Samples; i++)
            {
                yield return null;
                if (i >= 0) reading.draws[i] = draws.LastValue;
            }
        }
        reading.visible = items.Count(item => item.gameObject.activeInHierarchy && item.isVisible);
        _record.readings.Add(reading);
        Debug.Log($"Scene {name} draws {reading.draws.Min()}..{reading.draws.Max()} visible {reading.visible}");
    }

    private void Save(Camera camera, string name)
    {
        RenderTexture before = camera.targetTexture, active = RenderTexture.active;
        // Keep the authored colors. A linear target stores them unchanged.
        var target = new RenderTexture(Width, Height, 24, RenderTextureFormat.ARGB32, RenderTextureReadWrite.Linear) { antiAliasing = 8 };
        var picture = new Texture2D(Width, Height, TextureFormat.RGB24, false, true);
        try
        {
            camera.targetTexture = target;
            camera.allowMSAA = true;
            camera.Render();
            RenderTexture.active = target;
            picture.ReadPixels(new Rect(0, 0, Width, Height), 0, 0);
            File.WriteAllBytes(Path.Combine(_run, "frames", name + ".png"), picture.EncodeToPNG());
        }
        finally
        {
            RenderTexture.active = active;
            camera.targetTexture = before;
            target.Release();
            Object.Destroy(target);
            Object.Destroy(picture);
        }
    }

    private void Aim(Vector3 center, float pitch, float distance, float yaw = 0)
    {
        _map.transform.rotation = Quaternion.Euler(pitch, yaw, 0);
        _map.transform.position = center - _map.transform.forward * distance;
        _map.fieldOfView = 28;
        _map.aspect = (float)Width / Height;
    }

    private void Note(string view, Camera camera, Vector3 point, bool drawn)
    {
        camera.aspect = (float)Width / Height;
        Vector3 at = camera.WorldToViewportPoint(point);
        _record.marks.Add(new Mark { view = view, x = at.x, y = 1 - at.y, drawn = drawn });
    }

    // Paint the models the last reading skipped with the pale material, for this picture only.
    private void Map(string view, Renderer[] items, bool[] drawn, float scale, float top, params Vector2[] outline)
    {
        Shader.SetGlobalColor("_ToySky", Color.clear);
        MeshRenderer light = Place(Toy.Fan(outline), _light, Vector3.zero, MapLayer);
        Note(view + "-eye", _map, new Vector3(0, 0, -.6f), true);
        for (int i = 0; i < items.Length; i++)
        {
            items[i].transform.localScale = Vector3.one * scale;
            if (!drawn[i]) items[i].sharedMaterial = _ghost;
            Note(view, _map, items[i].transform.position + Vector3.up * top, drawn[i]);
        }
        Save(_map, view);
        foreach (Renderer item in items)
        {
            item.transform.localScale = Vector3.one;
            item.sharedMaterial = _toy;
        }
        Object.DestroyImmediate(light.gameObject);
        Shader.SetGlobalColor("_ToySky", Sky);
    }

    private static Vector2[] View(float far) => new[] { Vector2.zero, new Vector2(-Side * far, far), new Vector2(Side * far, far) };
    private static bool[] Seen(IEnumerable<Renderer> items) => items.Select(item => item.isVisible).ToArray();

    // Start each case from an empty stage with the ground, sky and one player camera.
    private void Stage(bool camera = true)
    {
        foreach (GameObject item in _scene.GetRootGameObjects()) Object.DestroyImmediate(item);
        SceneManager.SetActiveScene(_scene);
        Place(Toy.Ground(), _toy, Vector3.zero, 0);
        _map = Eye("Map");
        _map.enabled = false;
        _map.cullingMask = ~0;
        if (camera) Follow(Eye("Player"));
    }

    private void Follow(Camera player)
    {
        _player = player;
        _player.targetTexture = _target;
    }

    private RenderTexture _target;

    private void Open()
    {
        _record = new Record();
        _run = Path.GetFullPath(Path.Combine(Application.dataPath, "../.."));
        Assert.IsTrue(File.Exists(Path.Combine(_run, "unity-task.json")) && !string.IsNullOrEmpty(Tag));
        foreach (Camera other in Object.FindObjectsByType<Camera>()) other.enabled = false;
        _toy = Paint("Toy");
        _ghost = Paint("Ghost");
        _light = Paint("Ghost");
        _ghost.color = new Color(1, 1, 1, .3f);
        _light.color = new Color(1, .87f, .3f, .55f);
        Shader.SetGlobalColor("_ToySky", Sky);
        _target = new RenderTexture(Width, Height, 24, RenderTextureFormat.ARGB32);
        _scene = SceneManager.CreateScene("Stage" + SceneManager.sceneCount);
    }

    [UnityTest]
    public IEnumerator Views()
    {
        Open();
        float bias = QualitySettings.lodBias;
        QualitySettings.lodBias = 1;

        // 1. Trees all around the player. Only the ones in front of the camera need a draw.
        Stage();
        MeshRenderer[] trees = Trees(_toy, new Vector3(-2.7f, 0, 8), new Vector3(1.1f, 0, 10.5f), new Vector3(3.6f, 0, 8.4f),
            new Vector3(-10.5f, 0, 9.5f), new Vector3(10.8f, 0, 9.5f), new Vector3(-8.6f, 0, 3.6f), new Vector3(8.8f, 0, 3.4f), new Vector3(-11.4f, 0, -2.2f),
            new Vector3(11.4f, 0, -2.4f), new Vector3(-6.8f, 0, -5.6f), new Vector3(6.6f, 0, -5.4f), new Vector3(0, 0, -7f));
        yield return Pair("frustum", trees, on =>
        {
            foreach (MeshRenderer tree in trees)
            {
                tree.ResetBounds();
                if (!on) tree.bounds = new Bounds(Vector3.zero, Vector3.one * 300);
            }
        }, _ => Aim(new Vector3(0, 0, 1.2f), 50, 41), 1, 3.7f, _ => View(13));

        // 2. Ten trees in front of the camera, eight of them behind a wall.
        yield return EditorSceneManager.LoadSceneAsyncInPlayMode(WallScene, new LoadSceneParameters(LoadSceneMode.Additive));
        Stage(false);
        Scene baked = SceneManager.GetSceneByPath(WallScene);
        SceneManager.SetActiveScene(baked);
        Follow(baked.GetRootGameObjects().First(item => item.name == "Player").GetComponent<Camera>());
        trees = baked.GetRootGameObjects().Where(item => item.name == "Tree").Select(item => item.GetComponent<MeshRenderer>()).ToArray();
        foreach (GameObject item in baked.GetRootGameObjects()) if (item.TryGetComponent(out MeshRenderer renderer)) renderer.sharedMaterial = _toy;
        Assert.AreEqual(10, trees.Length);
        yield return Pair("occlusion", trees, on => _player.useOcclusionCulling = on, _ => Aim(new Vector3(0, 0, 10f), 52, 48), 1, 3.7f,
            _ => new[] { Vector2.zero, new Vector2(-Side * 6.5f, 6.5f), new Vector2(1.5f, 6.5f), new Vector2(1.5f * 21 / 6.5f, 21), new Vector2(Side * 21, 21) });
        yield return SceneManager.UnloadSceneAsync(baked);

        // 3. A second camera for the small map keeps drawing after the player closes the map.
        Stage();
        trees = Trees(_toy, new Vector3(-5.5f, 0, 12), new Vector3(-4.05f, 0, 15), new Vector3(-1.2f, 0, 13), new Vector3(1.6f, 0, 16),
            new Vector3(3.9f, 0, 14), new Vector3(5.75f, 0, 12.5f));
        Camera small = Eye("Small map");
        small.transform.SetPositionAndRotation(new Vector3(0, 40, 14), Quaternion.Euler(90, 0, 0));
        small.orthographic = true;
        small.orthographicSize = 4.9f;
        small.targetTexture = new RenderTexture(Width, Height, 24, RenderTextureFormat.ARGB32);
        yield return Pair("minimap", trees, on => small.enabled = !on, null, 1, 0, null);
        Shader.SetGlobalColor("_ToySky", Color.clear);
        Save(small, "minimap-extra");
        foreach (MeshRenderer tree in trees)
        {
            Note("minimap-screen", _player, tree.transform.position + Vector3.up * 3.7f, true);
            Note("minimap-extra", small, tree.transform.position, true);
        }
        Shader.SetGlobalColor("_ToySky", Sky);

        // 4. Mushrooms 35 cm tall. Past twelve meters they are only a few pixels high.
        Stage();
        _player.transform.rotation = Quaternion.Euler(7, 0, 0);
        Mesh mushroom = Toy.Mushroom();
        trees = new[] { new Vector2(-1.3f, 4.6f), new Vector2(1.5f, 5.8f), new Vector2(-2.9f, 8f), new Vector2(3.4f, 9f), new Vector2(.1f, 9.6f),
            new Vector2(-5.4f, 13.4f), new Vector2(-1.7f, 13.6f), new Vector2(2.3f, 13.4f), new Vector2(6f, 13.8f), new Vector2(-7.4f, 17.6f), new Vector2(-3.4f, 17.8f),
            new Vector2(.6f, 17.4f), new Vector2(4.4f, 17.8f), new Vector2(8.3f, 17.6f), new Vector2(-5.2f, 21.4f), new Vector2(2.5f, 21.4f) }
            .Select(spot => Place(mushroom, _toy, new Vector3(spot.x, 0, spot.y))).ToArray();
        yield return Pair("distance", trees, on =>
        {
            var limits = new float[32];
            limits[ToyLayer] = on ? 12 : 0;
            _player.layerCullDistances = limits;
        }, _ => Aim(new Vector3(0, 0, 9.7f), 52, 48), 5.5f, 2.3f, on => View(on ? 12 : 23));

        // 5. A house of six models. From far away one simple model replaces them.
        Stage();
        MeshRenderer[] around = Trees(_toy, new Vector3(-8.5f, 0, 33), new Vector3(9.5f, 0, 36), new Vector3(-15f, 0, 44), new Vector3(17f, 0, 47));
        Transform house = new GameObject("House").transform;
        MeshRenderer[] parts = Toy.House().Select(mesh => Place(mesh, Paint("Toy"), Vector3.zero)).ToArray();
        MeshRenderer simple = Place(Toy.SimpleHouse(), _toy, Vector3.zero);
        foreach (MeshRenderer part in parts.Append(simple)) part.transform.SetParent(house, false);
        house.SetPositionAndRotation(new Vector3(0, 0, 38), Quaternion.Euler(0, 24, 0));
        LODGroup group = house.gameObject.AddComponent<LODGroup>();
        group.SetLODs(new[] { new LOD(.3f, parts), new LOD(.01f, new Renderer[] { simple }) });
        group.RecalculateBounds();
        yield return Pair("lod", parts.Append(simple).ToArray(), on => group.ForceLOD(on ? -1 : 0), null, 1, 0, null);
        Note("lod-screen", _player, house.position + Vector3.up * 1.9f, true);
        Object.DestroyImmediate(group);
        foreach (MeshRenderer tree in around) tree.enabled = false;
        house.SetPositionAndRotation(Vector3.zero, Quaternion.identity);
        Shader.SetGlobalColor("_ToySky", Color.clear);
        Aim(new Vector3(-.1f, 1.75f, 0), 16, 17, -24);
        foreach (MeshRenderer part in parts) part.enabled = false;
        simple.enabled = true;
        Save(_map, "lod-after");
        Note("lod-after", _map, new Vector3(0, 4.1f, 0), true);
        simple.enabled = false;
        // Pull the parts apart so that each one can carry its number.
        Vector3[] apart = { Vector3.zero, new Vector3(0, 1.3f, 0), new Vector3(-2.7f, -.1f, -.9f), new Vector3(2.6f, 0, -.9f), new Vector3(1.9f, 1.3f, 0), new Vector3(0, -.3f, -2f) };
        for (int i = 0; i < parts.Length; i++)
        {
            parts[i].enabled = true;
            parts[i].transform.localPosition = apart[i];
            Bounds bounds = parts[i].bounds;
            Note("lod-before", _map, i == 0 ? new Vector3(1.2f, 1.9f, -1.4f) : i == 1 ? bounds.center + new Vector3(-.7f, 0, -1) : bounds.center + Vector3.up * bounds.extents.y, true);
        }
        Save(_map, "lod-before");

        QualitySettings.lodBias = bias;
        File.WriteAllText(Path.Combine(_run, "frames", "scene.json"), JsonUtility.ToJson(_record, true));
        foreach (GameObject item in _scene.GetRootGameObjects()) Object.DestroyImmediate(item);
    }

    // Read the frame without the models, then with the method off and on.
    private IEnumerator Pair(string name, Renderer[] items, Action<bool> set, Action<bool> aim, float scale, float top, Func<bool, Vector2[]> outline)
    {
        foreach (bool on in new[] { false, true })
        {
            string id = name + (on ? "-after" : "-before");
            set(on);
            bool[] shown = items.Select(item => item.enabled).ToArray();
            foreach (Renderer item in items) item.enabled = false;
            yield return Read(id + "-empty", items);
            for (int i = 0; i < items.Length; i++) items[i].enabled = shown[i];
            yield return Read(id, items);
            bool[] drawn = Seen(items);
            Save(_player, id + "-screen");
            if (outline == null) continue;
            aim(on);
            Map(id, items, drawn, scale, top, outline(on));
        }
    }
}
