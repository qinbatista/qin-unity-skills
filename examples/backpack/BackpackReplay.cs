using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using NUnit.Framework;
using Unity.Profiling;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.TestTools;
using UnityEngine.UI;
using Object = UnityEngine.Object;

// Play Mode only, in the isolated gallery receiver. One fixed camera, one Canvas, one material.
public sealed class BackpackReplay
{
    private const int Width = 1440, Height = 810, Tile = 112;
    private readonly List<Object> _owned = new List<Object>();
    private RenderTexture _target;
    private Texture2D _capture;
    private string _input, _output;

    [Serializable]
    private sealed class Reading
    {
        public string unity = Application.unityVersion, device = SystemInfo.graphicsDeviceName, api = SystemInfo.graphicsDeviceType.ToString();
        public int health, potions, iconTextures;
        public long[] draws = new long[24], passes = new long[24], triangles = new long[24];
    }

    private T Own<T>(T item) where T : Object
    {
        _owned.Add(item);
        return item;
    }

    private Texture2D Texture(int width, int height)
    {
        return Own(new Texture2D(width, height, TextureFormat.RGBA32, false) { filterMode = FilterMode.Point, wrapMode = TextureWrapMode.Clamp });
    }

    private Texture2D Load(string name)
    {
        Texture2D texture = Texture(2, 2);
        Assert.IsTrue(texture.LoadImage(File.ReadAllBytes(Path.Combine(_input, name + ".png"))));
        return texture;
    }

    private Sprite Cut(Texture2D source, int x, int y, int width, int height)
    {
        return Own(Sprite.Create(source, new Rect(x, y, width, height), Vector2.one * .5f, 100, 0, SpriteMeshType.FullRect));
    }

    private Sprite Layer(string name)
    {
        Texture2D texture = Load(name);
        return Cut(texture, 0, 0, texture.width, texture.height);
    }

    private static Image Place(Transform parent, string name, Sprite sprite, int x, int y)
    {
        Image image = new GameObject(name, typeof(RectTransform), typeof(Image)).GetComponent<Image>();
        image.transform.SetParent(parent, false);
        image.sprite = sprite;
        image.raycastTarget = false;
        image.SetNativeSize();
        image.rectTransform.anchorMin = image.rectTransform.anchorMax = Vector2.up;
        image.rectTransform.anchoredPosition = new Vector2(x, -y);
        return image;
    }

    // Generate both bindings from the exact same 112 px samples. Eight transparent pixels surround each atlas cell.
    private void Prepare(Sprite[] loose, Sprite[] packed)
    {
        Texture2D art = Load("items");
        Assert.AreEqual(new Vector2(1448, 1086), new Vector2(art.width, art.height));
        Texture2D page = Texture(512, 384);
        page.SetPixels32(new Color32[page.width * page.height]);
        for (int i = 0; i < loose.Length; i++)
        {
            int col = i % 4, row = 2 - i / 4;
            Color32[] pixels = new Color32[Tile * Tile];
            for (int y = 0; y < Tile; y++)
            for (int x = 0; x < Tile; x++)
                pixels[y * Tile + x] = art.GetPixelBilinear((col + (x + .5f) / Tile) / 4, (row + (y + .5f) / Tile) / 3);
            Texture2D icon = Texture(Tile, Tile);
            icon.SetPixels32(pixels);
            icon.Apply(false);
            loose[i] = Cut(icon, 0, 0, Tile, Tile);
            int left = col * 128 + 8, bottom = row * 128 + 8;
            page.SetPixels32(left, bottom, Tile, Tile, pixels);
            packed[i] = Cut(page, left, bottom, Tile, Tile);
        }
        page.Apply(false);
        File.WriteAllBytes(Path.Combine(_output, "page.png"), page.EncodeToPNG());
    }

    private void Save(string name)
    {
        RenderTexture previous = RenderTexture.active;
        try
        {
            RenderTexture.active = _target;
            _capture.ReadPixels(new Rect(0, 0, Width, Height), 0, 0);
            File.WriteAllBytes(Path.Combine(_output, name + ".png"), _capture.EncodeToPNG());
        }
        finally { RenderTexture.active = previous; }
    }

    private IEnumerator Sample(string name, Image[] icons, int hp, int count)
    {
        Reading data = new Reading { health = hp, potions = count, iconTextures = icons.Where(icon => icon.enabled).Select(icon => icon.mainTexture).Distinct().Count() };
        using (ProfilerRecorder draws = ProfilerRecorder.StartNew(ProfilerCategory.Render, "Draw Calls Count", 64))
        using (ProfilerRecorder passes = ProfilerRecorder.StartNew(ProfilerCategory.Render, "SetPass Calls Count", 64))
        using (ProfilerRecorder triangles = ProfilerRecorder.StartNew(ProfilerCategory.Render, "Triangles Count", 64))
        {
            Assert.IsTrue(draws.Valid && passes.Valid && triangles.Valid);
            for (int i = -12; i < data.draws.Length; i++)
            {
                yield return null;
                if (i < 0) continue;
                data.draws[i] = draws.LastValue;
                data.passes[i] = passes.LastValue;
                data.triangles[i] = triangles.LastValue;
            }
        }
        Assert.Greater(data.draws.Min(), 0);
        Save(name);
        File.WriteAllText(Path.Combine(_output, name + ".json"), JsonUtility.ToJson(data));
        Debug.Log($"Backpack {name} draws {data.draws.Min()}..{data.draws.Max()}");
    }

    [UnityTest]
    public IEnumerator Compare()
    {
        string run = Path.GetFullPath(Path.Combine(Application.dataPath, "../.."));
        string tag = Environment.GetEnvironmentVariable("UNITY_TEST_ASSET_TAG");
        Assert.IsTrue(File.Exists(Path.Combine(run, "unity-task.json")) && !string.IsNullOrEmpty(tag));
        Assert.IsTrue(Directory.Exists(Path.Combine(Application.dataPath, tag)));
        _input = Path.Combine(run, "input");
        _output = Directory.CreateDirectory(Path.Combine(run, "frames")).FullName;
        Camera[] active = Object.FindObjectsByType<Camera>().Where(c => c.enabled).ToArray();
        foreach (Camera other in active) other.enabled = false;
        Camera camera = Own(new GameObject("Tea house")).AddComponent<Camera>();
        try
        {
            camera.clearFlags = CameraClearFlags.SolidColor;
            camera.orthographic = true;
            _target = Own(new RenderTexture(Width, Height, 24, RenderTextureFormat.ARGB32));
            Assert.IsTrue(_target.Create());
            camera.targetTexture = _target;
            _capture = Texture(Width, Height);
            Canvas canvas = Own(new GameObject("Inventory", typeof(RectTransform), typeof(Canvas))).GetComponent<Canvas>();
            canvas.renderMode = RenderMode.ScreenSpaceCamera;
            canvas.worldCamera = camera;
            canvas.planeDistance = 2;
            GraphicRaycaster raycaster = canvas.gameObject.AddComponent<GraphicRaycaster>();
            EventSystem events = Own(new GameObject("Pointer")).AddComponent<EventSystem>();
            Place(canvas.transform, "Tea house", Layer("scene"), 720, 405);
            Sprite empty = Layer("hp0"), full = Layer("hp1"), two = Layer("stock2"), one = Layer("stock1");
            Image hearts = Place(canvas.transform, "Health", empty, 165, 83);
            Image panel = Place(canvas.transform, "Pack", Layer("panel"), 1057, 392);
            Sprite[] loose = new Sprite[12], packed = new Sprite[12];
            Prepare(loose, packed);
            Image[] icons = new Image[12];
            for (int i = 0; i < icons.Length; i++)
            {
                icons[i] = Place(panel.transform, "Item " + i, loose[i], 106 + i % 4 * 138, 165 + i / 4 * 138);
                icons[i].raycastTarget = true;
            }
            Image stock = Place(panel.transform, "Stock", two, 148, 208);
            Button potion = icons[0].gameObject.AddComponent<Button>();
            potion.transition = Selectable.Transition.None;
            int hp = 2, count = 2;
            potion.onClick.AddListener(() =>
            {
                if (count == 0 || hp == 3) return;
                ++hp;
                --count;
                hearts.sprite = full;
                stock.sprite = one;
            });
            foreach (string role in new[] { "loose", "atlas" })
            {
                hp = count = 2;
                hearts.sprite = empty;
                stock.sprite = two;
                for (int i = 0; i < icons.Length; i++) icons[i].sprite = role == "loose" ? loose[i] : packed[i];
                for (int i = 0; i <= 15; i++)
                {
                    float t = 1 - i / 15f;
                    panel.rectTransform.anchoredPosition = new Vector2(1057 + Mathf.Round(720 * t * t * t), -392);
                    yield return null;
                    Save(role + "-open-" + i);
                }
                foreach (Image icon in icons) icon.enabled = false;
                yield return Sample(role + "-base", icons, hp, count);
                foreach (Image icon in icons) icon.enabled = true;
                yield return Sample(role + "-ready", icons, hp, count);
                PointerEventData pointer = new PointerEventData(events) { position = new Vector2(850, Height - 277) };
                List<RaycastResult> hits = new List<RaycastResult>();
                raycaster.Raycast(pointer, hits);
                Assert.IsNotEmpty(hits);
                Assert.AreSame(potion.gameObject, hits[0].gameObject);
                Assert.IsTrue(ExecuteEvents.Execute(hits[0].gameObject, pointer, ExecuteEvents.pointerClickHandler));
                Assert.AreEqual(3, hp);
                Assert.AreEqual(1, count);
                for (int i = 0; i <= 18; i++)
                {
                    float size = Mathf.Sin(Mathf.PI * i / 18);
                    hearts.transform.localScale = Vector3.one * (1 + size * .14f);
                    icons[0].transform.localScale = Vector3.one * (1 - size * .20f);
                    yield return null;
                    Save(role + "-heal-" + i);
                }
                yield return Sample(role + "-used", icons, hp, count);
            }
        }
        finally
        {
            camera.targetTexture = null;
            if (_target) _target.Release();
            for (int i = _owned.Count - 1; i >= 0; i--) Object.Destroy(_owned[i]);
            _owned.Clear();
            foreach (Camera other in active) other.enabled = true;
        }
    }
}
