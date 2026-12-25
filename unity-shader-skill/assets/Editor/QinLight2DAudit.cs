// Copy to an Editor folder in a review project. Unity 6.7, URP 17.7.
// Selection is explicit gameplay evidence. This probe never modifies materials or lights.
#if UNITY_EDITOR
using System;
using System.Collections.Generic;
using System.Linq;
using UnityEditor;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using UnityEngine.Tilemaps;
using Object = UnityEngine.Object;

namespace Qin.Lighting2D
{
    public static class QinLight2DAudit
    {
        [Serializable]
        public class Report
        {
            public string camera, renderer, quality;
            public List<Source> sources = new();
            public List<Receiver> receivers = new();
        }

        [Serializable]
        public class Source
        {
            public string path, type, style, normals;
            public string[] targets;
            public Vector3 position;
            public float intensity, radius, normalDistance;
            public bool enabled, cameraLayer;
        }

        [Serializable]
        public class Receiver
        {
            public string path, layer, material, normal, mask, maskRole;
            public bool inView, targeted, propertyOverrides, normalGap, maskGap;
            public string[] pointCandidates;
        }

        [MenuItem("Tools/Qin/Inspect 2D Lighting")]
        public static void InspectSelection()
        {
            Debug.Log(JsonUtility.ToJson(Inspect(Camera.main, Selection.transforms), true));
        }

        static string PathOf(Component item) => item.gameObject.scene.name + "/" +
            AnimationUtility.CalculateTransformPath(item.transform, null);

        static int SortingLayerOf(Renderer draw)
        {
            int id = draw.sortingLayerID;
            foreach (var group in draw.GetComponentsInParent<SortingGroup>(true))
            {
                if (!group.enabled) continue;
                id = group.sortingLayerID;
                if (group.sortAtRoot) break;
            }
            return id;
        }

        // Read the actual camera slot, including quality overrides. Do not add camera data.
        public static Renderer2DData RendererFor(Camera camera)
        {
            if (!camera) throw new ArgumentException("Supply the gameplay camera.");
            if (GraphicsSettings.currentRenderPipeline is not UniversalRenderPipelineAsset pipeline)
                throw new InvalidOperationException("Inspect the game's own render pipeline.");
            int slot = -1;
            if (camera.TryGetComponent(out UniversalAdditionalCameraData data))
            {
                using var settings = new SerializedObject(data);
                slot = settings.FindProperty("m_RendererIndex").intValue;
            }
            using var asset = new SerializedObject(pipeline);
            if (slot == -1) slot = asset.FindProperty("m_DefaultRendererIndex").intValue;
            var list = pipeline.rendererDataList;
            if (slot < 0 || slot >= list.Length || list[slot] is not Renderer2DData result)
                throw new InvalidOperationException("This camera needs a valid Renderer 2D slot. Preserve its current pipeline.");
            return result;
        }

        static bool StockLit(Material material) => material && material.shader &&
            material.shader.name == "Universal Render Pipeline/2D/Sprite-Lit-Default";

        static bool Enabled(Material material, string toggle) =>
            material && material.HasProperty(toggle) && material.GetFloat(toggle) > 0.5f;

        static string Channel(Material material, Sprite sprite, string toggle, string texture)
        {
            bool stock = StockLit(material);
            if (!stock && (!material || !material.HasProperty(toggle))) return "inspect shader";
            if (!stock && !Enabled(material, toggle)) return "off";
            if (sprite && sprite.GetSecondaryTextureCount() > 0)
            {
                var maps = new SecondarySpriteTexture[sprite.GetSecondaryTextureCount()];
                sprite.GetSecondaryTextures(maps);
                foreach (var entry in maps)
                    if (entry.name == texture && entry.texture) return "sprite/" + entry.texture.name;
            }
            var map = material.HasProperty(texture) ? material.GetTexture(texture) : null;
            if (map) return "material/" + map.name;
            return stock ? "unassigned" : "automatic";
        }

        // Provide independent or interactive roots after tracing gameplay and pool ownership.
        // Regions are additional composite draws that need a selective response (e.g. a storm).
        public static Report Inspect(Camera camera, Transform[] independent, params Renderer[] regions)
        {
            var data = RendererFor(camera);
            var report = new Report { camera = PathOf(camera), renderer = AssetDatabase.GetAssetPath(data),
                quality = QualitySettings.names[QualitySettings.GetQualityLevel()] };
            var planes = GeometryUtility.CalculateFrustumPlanes(camera);
            bool Included(Component item) => (camera.cullingMask & (1 << item.gameObject.layer)) != 0;
            var lights = Object.FindObjectsByType<Light2D>(FindObjectsInactive.Include, FindObjectsSortMode.None);
            using var renderer = new SerializedObject(data);
            var styles = renderer.FindProperty("m_LightBlendStyles");
            foreach (var lamp in lights)
            {
                int index = lamp.blendStyleIndex;
                string style = "invalid";
                if (index >= 0 && index < styles.arraySize)
                {
                    var slot = styles.GetArrayElementAtIndex(index);
                    var channel = slot.FindPropertyRelative("maskTextureChannel");
                    style = index + "/" + data.lightBlendStyles[index].name + "/" + channel.enumNames[channel.enumValueIndex];
                }
                report.sources.Add(new Source {
                    path = PathOf(lamp), type = lamp.lightType.ToString(), style = style,
                    targets = (lamp.targetSortingLayers ?? Array.Empty<int>()).Select(SortingLayer.IDToName).ToArray(),
                    position = lamp.transform.position, intensity = lamp.intensity,
                    radius = lamp.lightType == Light2D.LightType.Point ? lamp.pointLightOuterRadius : 0,
                    normals = lamp.normalMapQuality.ToString(), normalDistance = lamp.normalMapDistance,
                    enabled = lamp.isActiveAndEnabled, cameraLayer = Included(lamp)
                });
            }

            foreach (var draw in Object.FindObjectsByType<Renderer>(FindObjectsInactive.Include, FindObjectsSortMode.None))
            {
                if (!(draw is SpriteRenderer || draw is TilemapRenderer) || draw.GetComponentInParent<Canvas>(true)) continue;
                int layer = SortingLayerOf(draw);
                var bounds = draw.bounds;
                var matching = lights.Where(l => l.isActiveAndEnabled && Included(l) && l.targetSortingLayers?.Contains(layer) == true).ToArray();
                // An XY bounds overlap is a candidate only. Verify the camera pixels with the light off/on.
                bool Near(Light2D lamp)
                {
                    var pos = lamp.transform.position;
                    pos.z = bounds.center.z;
                    return bounds.SqrDistance(pos) <= lamp.pointLightOuterRadius * lamp.pointLightOuterRadius;
                }
                var sprite = (draw as SpriteRenderer)?.sprite;
                var mat = draw.sharedMaterial;
                bool required = independent != null && Array.Exists(independent, root => root && draw.transform.IsChildOf(root));
                bool region = regions != null && regions.Contains(draw);
                string normal = Channel(mat, sprite, "_UseNormalMap", "_NormalMap");
                string mask = Channel(mat, sprite, "_UseMaskMap", "_MaskTex");
                bool lit = StockLit(mat) || Enabled(mat, "_ReceiveLights") ||
                    Enabled(mat, "_UseNormalMap") || Enabled(mat, "_UseMaskMap");
                bool Missing(string channel) => channel is "off" or "automatic" or "inspect shader" or "unassigned";
                report.receivers.Add(new Receiver {
                    path = PathOf(draw), layer = SortingLayer.IDToName(layer), material = mat ? mat.name : "none",
                    inView = Included(draw) && draw.enabled && draw.gameObject.activeInHierarchy && !draw.forceRenderingOff &&
                        GeometryUtility.TestPlanesAABB(planes, bounds),
                    targeted = matching.Length > 0, propertyOverrides = draw.HasPropertyBlock(),
                    pointCandidates = matching.Where(l => l.lightType == Light2D.LightType.Point && Near(l)).Select(PathOf).ToArray(),
                    normal = normal, mask = mask,
                    normalGap = (lit || required || region) && Missing(normal),
                    maskGap = (required || region) && Missing(mask),
                    maskRole = required ? "independent" : region ? "region" : "review"
                });
            }
            return report;
        }
    }
}
#endif
