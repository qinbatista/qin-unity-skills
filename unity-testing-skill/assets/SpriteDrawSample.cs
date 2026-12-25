#if UNITY_EDITOR
using System.Collections.Generic;
using UnityEditor;
using UnityEngine;

// Call from a disposable Play Mode test after the gameplay camera has settled.
// A frustum hit is a candidate for a pixel check, never proof of visibility.
public static class SpriteDrawSample
{
    public readonly struct Hit
    {
        public readonly SpriteRenderer Renderer;
        public readonly string Path;
        public readonly Vector2 ImportedRect;
        public readonly Vector2 DrawPixels;
        public readonly Vector2 CanvasPixels;
        public readonly string Check;

        public Hit(SpriteRenderer renderer, string path, Vector2 rect, Vector2 draw, Vector2 canvas, string check)
        {
            Renderer = renderer;
            Path = path;
            ImportedRect = rect;
            DrawPixels = draw;
            CanvasPixels = canvas;
            Check = check;
        }
    }

    // raster is the actual viewport resolution at the sampling pass, before any final upscale.
    public static IEnumerable<Hit> Capture(Camera camera, Vector2Int raster)
    {
        if (!camera || raster.x < 1 || raster.y < 1)
            throw new System.ArgumentException("Supply a camera and a positive viewport size.");
        var planes = GeometryUtility.CalculateFrustumPlanes(camera);
        // Include active hidden companions. Exclude project assets and inactive instances.
        foreach (var renderer in Resources.FindObjectsOfTypeAll<SpriteRenderer>())
        {
            var owner = renderer.gameObject;
            var sprite = renderer.sprite;
            if (!owner.scene.IsValid() || !owner.activeInHierarchy || !renderer.enabled || !sprite ||
                renderer.forceRenderingOff || (camera.cullingMask & (1 << owner.layer)) == 0 ||
                !GeometryUtility.TestPlanesAABB(planes, renderer.bounds))
                continue;

            string path = AssetDatabase.GetAssetPath(sprite);
            var rect = sprite.rect.size;
            string check = CheckGeometry(camera, renderer, sprite, path);
            if (check.Length > 0)
            {
                yield return new Hit(renderer, path, rect, default, default, check);
                continue;
            }

            var size = renderer.drawMode == SpriteDrawMode.Sliced ? renderer.size : rect / sprite.pixelsPerUnit;
            var pose = renderer.transform;
            var origin = camera.WorldToViewportPoint(pose.position);
            float Pixels(Vector3 offset)
            {
                Vector2 axis = camera.WorldToViewportPoint(pose.TransformPoint(offset)) - origin;
                return Vector2.Scale(axis, raster).magnitude;
            }
            Vector2 draw = new Vector2(Pixels(Vector3.right * size.x), Pixels(Vector3.up * size.y));
            Vector2 canvas = new Vector2(draw.x * sprite.texture.width / rect.x, draw.y * sprite.texture.height / rect.y);
            yield return new Hit(renderer, path, rect, draw, canvas, "verify draw");
        }
    }

    static string CheckGeometry(Camera camera, SpriteRenderer renderer, Sprite sprite, string path)
    {
        if (!camera.orthographic) return "project perspective geometry";
        if (renderer.drawMode == SpriteDrawMode.Tiled) return "measure one repeat";
        if (renderer.drawMode == SpriteDrawMode.Sliced && sprite.border != Vector4.zero) return "measure each slice";
        if (sprite.packed || !sprite.texture || string.IsNullOrEmpty(path) ||
            AssetDatabase.GetAssetPath(sprite.texture) != path || !(AssetImporter.GetAtPath(path) is TextureImporter))
            return "trace atlas or generated texture";
        if (sprite.rect.width <= 0 || sprite.rect.height <= 0 || sprite.pixelsPerUnit <= 0)
            return "check sprite geometry";
        return "";
    }
}
#endif
