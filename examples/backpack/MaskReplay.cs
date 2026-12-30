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

// Capture the same vertical ScrollRect twice, switching only the clip on its Viewport.
public sealed class MaskReplay
{
    private const int Width = 688, Height = 584, Step = 138, Rows = 7, Frames = 97;
    private readonly List<Object> _owned = new List<Object>();
    private string _run;
    private RenderTexture _target;
    private Texture2D _capture;

    [Serializable]
    private sealed class Reading
    {
        public string unity = Application.unityVersion, device = SystemInfo.graphicsDeviceName, api = SystemInfo.graphicsDeviceType.ToString();
        public int popMaterials, pageCount;
        public long empty;
        public int[] offsets = new int[Frames];
        public long[] draws = new long[Frames];
    }

    private T Own<T>(T item) where T : Object
    {
        _owned.Add(item);
        return item;
    }

    private Texture2D Texture(int w, int h)
    {
        return Own(new Texture2D(w, h, TextureFormat.RGBA32, false) { filterMode = FilterMode.Point, wrapMode = TextureWrapMode.Clamp });
    }

    private Texture2D Load(string name)
    {
        Texture2D texture = Texture(2, 2);
        Assert.IsTrue(texture.LoadImage(File.ReadAllBytes(Path.Combine(_run, "input", name + ".png"))));
        return texture;
    }

    private Sprite Cut(Texture2D atlas, int x, int y, int w, int h)
    {
        return Own(Sprite.Create(atlas, new Rect(x, y, w, h), Vector2.one * .5f, 100, 0, SpriteMeshType.FullRect));
    }

    // One shared page for the slot and the twelve independently movable item sprites.
    private Sprite[] Inventory(Texture2D panel)
    {
        const int stride = 116, slotX = 6 * stride + 1;
        Texture2D art = Load("items");
        Texture2D page = Texture(6 * stride + 128, 2 * stride);
        page.SetPixels32(new Color32[page.width * page.height]);
        Sprite[] sprites = new Sprite[13];
        for (int i = 0; i < 12; i++)
        {
            int left = i % 6 * stride + 2, bottom = i / 6 * stride + 2;
            for (int y = 0; y < 112; y++)
            for (int x = 0; x < 112; x++)
            {
                page.SetPixel(left + x, bottom + y, art.GetPixelBilinear((i % 4 + (x + .5f) / 112) / 4, (2 - i / 4 + (y + .5f) / 112) / 3));
            }
            sprites[i] = Cut(page, left, bottom, 112, 112);
        }
        page.SetPixels(slotX, 1, 126, 126, panel.GetPixels(43, 332, 126, 126));
        sprites[12] = Cut(page, slotX, 1, 126, 126);
        page.Apply(false);
        // Clear the static wells. Both slot and item now move with the scroll content.
        panel.SetPixels(37, 50, 552, 414, Enumerable.Repeat(panel.GetPixel(38, 283), 552 * 414).ToArray());
        panel.Apply(false);
        return sprites;
    }

    private static RectTransform Box(Transform parent, string name, int w, int h, int x, int y)
    {
        RectTransform box = (RectTransform)new GameObject(name, typeof(RectTransform)).transform;
        box.SetParent(parent, false);
        box.anchorMin = box.anchorMax = box.pivot = Vector2.up;
        box.sizeDelta = new Vector2(w, h);
        box.anchoredPosition = new Vector2(x, -y);
        return box;
    }

    private static Image Draw(Transform parent, string name, Sprite sprite, int x, int y)
    {
        Image image = Box(parent, name, (int)sprite.rect.width, (int)sprite.rect.height, x, y).gameObject.AddComponent<Image>();
        image.sprite = sprite;
        image.raycastTarget = false;
        return image;
    }

    private void Save(string name)
    {
        RenderTexture previous = RenderTexture.active;
        try
        {
            RenderTexture.active = _target;
            _capture.ReadPixels(new Rect(0, 0, Width, Height), 0, 0);
            File.WriteAllBytes(Path.Combine(_run, "frames", name + ".png"), _capture.EncodeToPNG());
        }
        finally { RenderTexture.active = previous; }
    }

    [UnityTest]
    public IEnumerator Scroll()
    {
        _run = Path.GetFullPath(Path.Combine(Application.dataPath, "../.."));
        string tag = Environment.GetEnvironmentVariable("UNITY_TEST_ASSET_TAG");
        Assert.IsTrue(File.Exists(Path.Combine(_run, "unity-task.json")) && !string.IsNullOrEmpty(tag));
        Assert.IsTrue(Directory.Exists(Path.Combine(Application.dataPath, tag)));
        Camera[] active = Object.FindObjectsByType<Camera>().Where(c => c.enabled).ToArray();
        foreach (Camera other in active) other.enabled = false;
        Camera camera = Own(new GameObject("Backpack")).AddComponent<Camera>();
        try
        {
            camera.clearFlags = CameraClearFlags.SolidColor;
            camera.orthographic = true;
            _target = Own(new RenderTexture(Width, Height, 24, RenderTextureFormat.ARGB32));
            Assert.IsTrue(_target.Create());
            camera.targetTexture = _target;
            _capture = Texture(Width, Height);
            Canvas canvas = Own(new GameObject("Loot", typeof(RectTransform), typeof(Canvas))).GetComponent<Canvas>();
            canvas.renderMode = RenderMode.ScreenSpaceCamera;
            canvas.worldCamera = camera;
            canvas.planeDistance = 2;
            GraphicRaycaster raycaster = canvas.gameObject.AddComponent<GraphicRaycaster>();
            EventSystem events = Own(new GameObject("Pointer")).AddComponent<EventSystem>();
            Image scene = Draw(canvas.transform, "Forest", Cut(Load("scene"), 100, 96, Width, Height), 0, 0);
            scene.color = new Color(.55f, .65f, .75f);
            Texture2D panel = Load("panel");
            Sprite[] icons = Inventory(panel);
            Image frame = Draw(canvas.transform, "Backpack", Cut(panel, 0, 0, 626, 560), 31, 12);
            RectTransform viewport = Box(frame.transform, "Viewport", 552, 414, 37, 96);
            Image shape = viewport.gameObject.AddComponent<Image>();
            shape.raycastTarget = false;
            Mask stencil = viewport.gameObject.AddComponent<Mask>();
            stencil.showMaskGraphic = false;
            RectMask2D rect = viewport.gameObject.AddComponent<RectMask2D>();
            ScrollRect scroll = frame.gameObject.AddComponent<ScrollRect>();
            scroll.viewport = viewport;
            scroll.content = Box(viewport, "Content", 552, Rows * Step, 0, 0);
            scroll.horizontal = scroll.inertia = false;
            scroll.movementType = ScrollRect.MovementType.Clamped;
            int[] order = { 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 3, 2, 7, 0, 9, 6, 1, 4, 5, 10, 11, 8, 7, 3, 0, 2 };
            var rows = new RectTransform[Rows];
            for (int row = 0; row < rows.Length; row++) rows[row] = Box(scroll.content, "Row", 552, Step, 0, row * Step);
            for (int i = 0; i < order.Length; i++)
            {
                RectTransform row = rows[i / 4];
                int x = 6 + i % 4 * Step, y = 6;
                Image slot = Draw(row, "Slot", icons[12], x, y);
                slot.raycastTarget = true;
                Draw(row, "Item", icons[order[i]], x + 7, y + 7);
            }
            bool Hit(int x, int y)
            {
                var results = new List<RaycastResult>();
                raycaster.Raycast(new PointerEventData(events) { position = new Vector2(x, y) }, results);
                return results.Any(hit => hit.gameObject.name == "Slot");
            }
            foreach (string id in new[] { "mask", "rect" })
            {
                bool useMask = id == "mask";
                stencil.enabled = useMask;
                shape.enabled = useMask;
                rect.enabled = !useMask;
                var reading = new Reading { pageCount = icons.Select(i => i.texture).Distinct().Count() };
                scroll.verticalNormalizedPosition = 1;
                Canvas.ForceUpdateCanvases();
                using (ProfilerRecorder draws = ProfilerRecorder.StartNew(ProfilerCategory.Render, "Draw Calls Count", 32))
                {
                    Assert.IsTrue(draws.Valid);
                    for (int j = 0; j < 16; j++) yield return null;
                    reading.popMaterials = shape.canvasRenderer.popMaterialCount;
                    for (int i = 0; i < Frames; i++)
                    {
                        int offset = Mathf.RoundToInt(2 * Step * (1 - Mathf.Cos(Mathf.PI * i / (Frames - 1))));
                        // Use the same set of visible rows on both paths, independent of the clipping component.
                        for (int row = 0; row < rows.Length; row++) rows[row].gameObject.SetActive(row * Step + 6 < offset + 414 && (row + 1) * Step - 6 > offset);
                        scroll.verticalNormalizedPosition = 1 - (float)offset / (4 * Step);
                        Canvas.ForceUpdateCanvases();
                        yield return null;
                        yield return null;
                        reading.offsets[i] = Mathf.RoundToInt(scroll.content.anchoredPosition.y);
                        Assert.AreEqual(offset, reading.offsets[i]);
                        reading.draws[i] = draws.LastValue;
                        if (i == 0 || i == 16 || i == Frames - 1)
                        {
                            Assert.IsTrue(Hit(137, 407), "Missing item");
                            Assert.IsFalse(Hit(137, i == 0 ? 9 : 500), "Item outside window");
                        }
                        Save(id + "-" + i);
                    }
                }
                Assert.AreEqual(useMask ? 1 : 0, reading.popMaterials);
                Assert.AreEqual(1, reading.pageCount);
                Assert.IsTrue(reading.draws.All(count => count == (useMask ? 6 : 4)), "Unexpected frame cost");
                // Hide the items to separate their single batch from the clip and the background.
                scroll.content.gameObject.SetActive(false);
                using (ProfilerRecorder draws = ProfilerRecorder.StartNew(ProfilerCategory.Render, "Draw Calls Count", 32))
                {
                    for (int j = 0; j < 16; j++) yield return null;
                    reading.empty = draws.LastValue;
                }
                Save(id + "-empty");
                scroll.content.gameObject.SetActive(true);
                Debug.Log($"{id} draws {reading.draws.Min()}..{reading.draws.Max()}, without items {reading.empty}, pops {reading.popMaterials}");
                File.WriteAllText(Path.Combine(_run, "frames", id + ".json"), JsonUtility.ToJson(reading));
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
