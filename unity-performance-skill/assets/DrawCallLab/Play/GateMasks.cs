using System.Collections;
using System.Collections.Generic;
using NUnit.Framework;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;
using Object = UnityEngine.Object;

static partial class GateTrials
{
    public static IEnumerator Masks(Camera cam, ReadView view)
    {
        var events = new GameObject("Pointer").AddComponent<EventSystem>();
        var panel = new GameObject("Loot", typeof(RectTransform), typeof(Canvas), typeof(GraphicRaycaster));
        panel.layer = 9;
        var canvas = panel.GetComponent<Canvas>();
        canvas.renderMode = RenderMode.ScreenSpaceCamera;
        canvas.worldCamera = cam;
        canvas.planeDistance = 2;
        canvas.sortingOrder = 20;
        Image Box(string label, Transform parent, Vector2 size, Color32 color)
        {
            var go = new GameObject(label, typeof(RectTransform), typeof(Image));
            go.layer = 9;
            go.transform.SetParent(parent, false);
            var image = go.GetComponent<Image>();
            image.rectTransform.sizeDelta = size;
            image.color = color;
            image.raycastTarget = false;
            return image;
        }
        Box("Frame", panel.transform, new Vector2(380,176), new Color32(30,37,60,255));
        var clip = Box("Viewport", panel.transform, new Vector2(360,156), Color.white);
        var stencil = clip.gameObject.AddComponent<Mask>();
        stencil.showMaskGraphic = false;
        var rect = clip.gameObject.AddComponent<RectMask2D>();
        var rail = Box("Strip", clip.transform, new Vector2(840,220), new Color32(80,106,151,255));
        rail.raycastTarget = true;
        for (int i = 0; i < 9; i++) {
            var item = Box("Item", rail.transform, new Vector2(80,124),
                i % 3 == 0 ? new Color32(242,117,93,255) : new Color32(60,209,172,255));
            item.rectTransform.anchoredPosition = new Vector2((i - 4) * 92,0);
            Box("Seal", item.transform, new Vector2(40,40), new Color32(255,236,179,255))
                .rectTransform.localRotation = Quaternion.Euler(0,0,45);
        }
        var alpha = new Texture2D(120,52,TextureFormat.RGBA32,false) {filterMode=FilterMode.Point};
        for(int y=0;y<52;y++) for(int x=0;x<120;x++) {
            float dx = Mathf.Max(0, Mathf.Abs(x - 59.5f) - 40);
            float dy = Mathf.Max(0, Mathf.Abs(y - 25.5f) - 6);
            alpha.SetPixel(x,y,dx*dx + dy*dy > 400 ? Color.clear : Color.white);
        }
        alpha.Apply();
        var sprite = Sprite.Create(alpha, new Rect(0,0,120,52), Vector2.one*.5f,100,0,SpriteMeshType.FullRect);
        bool HitsStrip(float x)
        {
            var hit = new List<RaycastResult>();
            var screen = RectTransformUtility.WorldToScreenPoint(cam, clip.rectTransform.TransformPoint(new Vector3(x,0)));
            panel.GetComponent<GraphicRaycaster>().Raycast(new PointerEventData(events) {position=screen}, hit);
            return hit.Exists(result => result.gameObject == rail.gameObject);
        }
        foreach (string pose in new[]{"strip", "scroll", "corners"}) {
            rail.rectTransform.anchoredPosition = new Vector2(pose == "scroll" ? -39 : 0, 0);
            clip.sprite = pose == "corners" ? sprite : null;
            foreach (bool simple in new[]{false, true}) {
                rect.enabled = simple;
                stencil.enabled = !simple;
                clip.enabled = !simple;
                Canvas.ForceUpdateCanvases();
                yield return view.Capture(pose + (simple ? "-rect" : "-stencil"));
                Assert.IsTrue(HitsStrip(0), "Missing center hit");
                Assert.IsFalse(HitsStrip(-210), "Strip leaked outside the clip");
            }
        }
        Object.Destroy(panel);
        Object.Destroy(events.gameObject);
        Object.Destroy(sprite);
        Object.Destroy(alpha);
    }
}
