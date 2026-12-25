// Copy to an Editor folder in a review project. Unity 6.7, URP 17.7.
// Explicit selections supplement component evidence. This probe never modifies materials or lights.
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
            public string path, layer, material, normal, mask, maskRole, evidence;
            [NonSerialized] public Renderer draw;
            public bool lit, receivesNormals;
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

        static string ActorEvidence(Renderer draw, Transform[] roots)
        {
            if (roots != null && Array.Exists(roots, root => root && draw.transform.IsChildOf(root)))
                return "selected root";
            if (draw is not SpriteRenderer) return "";
            var body = draw.GetComponentInParent<Rigidbody2D>(true);
            if (body && body.bodyType != RigidbodyType2D.Static) return "moving Rigidbody2D";
            foreach (var hit in draw.GetComponentsInParent<Collider2D>(true))
            {
                if (!hit.isTrigger) continue;
                foreach (var script in hit.GetComponents<MonoBehaviour>())
                    if (script && script is not Light2D &&
                        script.GetType().FullName != "Qin.Lighting2D.CommonSpriteMaps" &&
                        !(script.GetType().Namespace ?? "").StartsWith("UnityEngine.", StringComparison.Ordinal))
                        return "trigger + " + script.GetType().Name;
            }
            return "";
        }

        static string TileChannel(Material material, Sprite[] used, string toggle, string texture)
        {
            if (used.Length == 0) return "empty";
            int assigned = used.Count(sprite => {
                string value = Channel(material, sprite, toggle, texture);
                return value.StartsWith("sprite/") || value.StartsWith("material/");
            });
            return (assigned == used.Length ? "tiles/" : "partial/") + assigned + "/" + used.Length;
        }

        // An explicit root also covers script-only actors without physics.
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
                string evidence = ActorEvidence(draw, independent);
                bool required = evidence.Length > 0;
                bool region = regions != null && regions.Contains(draw);
                bool lit = StockLit(mat) || Enabled(mat, "_ReceiveLights") ||
                    Enabled(mat, "_UseNormalMap") || Enabled(mat, "_UseMaskMap");
                bool common = mat && mat.shader && mat.shader.name == "Qin/2D/Common Shader";
                bool receiver = (lit || (common && (evidence == "selected root" || region))) && Included(draw);
                Sprite[] used = null;
                if (draw is TilemapRenderer && draw.TryGetComponent(out Tilemap map))
                {
                    used = new Sprite[map.GetUsedSpritesCount()];
                    int count = map.GetUsedSpritesNonAlloc(used);
                    if (count != used.Length) Array.Resize(ref used, count);
                }
                string Status(string toggle, string texture) => used != null ? TileChannel(mat, used, toggle, texture)
                    : sprite ? Channel(mat, sprite, toggle, texture) : "empty";
                string normal = Status("_UseNormalMap", "_NormalMap");
                string mask = Status("_UseMaskMap", "_MaskTex");
                bool Missing(string channel) => channel is "off" or "automatic" or "unassigned" || channel.StartsWith("partial/");
                report.receivers.Add(new Receiver {
                    path = PathOf(draw), layer = SortingLayer.IDToName(layer), material = mat ? mat.name : "none",
                    inView = Included(draw) && draw.enabled && draw.gameObject.activeInHierarchy && !draw.forceRenderingOff &&
                        GeometryUtility.TestPlanesAABB(planes, bounds),
                    targeted = matching.Length > 0, propertyOverrides = draw.HasPropertyBlock(),
                    pointCandidates = matching.Where(l => l.lightType == Light2D.LightType.Point && Near(l)).Select(PathOf).ToArray(),
                    draw = draw, lit = lit, normal = normal, mask = mask,
                    receivesNormals = matching.Any(l => l.lightType != Light2D.LightType.Global &&
                        l.normalMapQuality != Light2D.NormalMapQuality.Disabled),
                    evidence = required ? evidence : region ? "selected region" : "",
                    normalGap = receiver && Missing(normal),
                    maskGap = receiver && (required || region) && Missing(mask),
                    maskRole = required ? "independent" : region ? "region" : "review"
                });
            }
            return report;
        }
    }
}
#endif
