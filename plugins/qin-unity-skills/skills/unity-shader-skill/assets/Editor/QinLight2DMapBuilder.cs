// Optional Editor tool for the receiving game's Common Shader installation.
#if UNITY_EDITOR
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.SceneManagement;
using Channels = Qin.Lighting2D.CommonMapGenerator.Channels;

namespace Qin.Lighting2D
{
    public static class QinLight2DMapBuilder
    {
        [Serializable]
        public sealed class Result
        {
            public int createdNormals, createdMasks, bound;
            public List<string> review = new();
        }

        [MenuItem("Tools/Qin/Generate Missing 2D Maps")]
        static void Generate()
        {
            Debug.Log(JsonUtility.ToJson(Build(Camera.main, Selection.transforms), true));
        }

        static string Check(QinLight2DAudit.Receiver item, SpriteRenderer draw, out string path)
        {
            path = null;
            if (!draw || !draw.sprite) return "review tile or empty sprite";
            if (!item.lit || !item.targeted || !draw.sharedMaterial || draw.sharedMaterials.Length != 1 ||
                draw.sharedMaterial.shader.name != CommonShader2D.ShaderName)
                return "review lighting, shader and material slots";
            if (item.propertyOverrides || draw.GetComponentInParent<Animator>(true) ||
                draw.GetComponentInParent<Animation>(true) || draw.sprite.packed || draw.sprite.GetSecondaryTextureCount() != 0)
                return "check property blocks, animation, atlas and secondary maps";
            path = AssetDatabase.GetAssetPath(draw.sprite);
            if (!path.StartsWith("Assets/", StringComparison.Ordinal) ||
                AssetImporter.GetAtPath(path) is not TextureImporter importer ||
                importer.spriteImportMode != SpriteImportMode.Single ||
                !new[] { ".png", ".jpg", ".jpeg" }.Contains(Path.GetExtension(path).ToLowerInvariant()))
                return "use an unpacked single PNG or JPEG in Assets";
            return null;
        }

        // Assign scene overrides only. Authored inputs and shared source materials remain untouched.
        public static Result Build(Camera camera, Transform[] independent = null, Renderer[] regions = null)
        {
            var scene = SceneManager.GetActiveScene();
            if (EditorApplication.isPlayingOrWillChangePlaymode || PrefabStageUtility.GetCurrentPrefabStage() != null ||
                !camera || camera.gameObject.scene != scene)
                throw new InvalidOperationException("Use the active scene's gameplay camera in Edit Mode.");
            var scan = QinLight2DAudit.Inspect(camera, independent, regions);
            var result = new Result();
            var materials = new Dictionary<(Material, string, bool, bool, bool), Material>();
            var outputs = new Dictionary<(string, Channels, bool), Texture2D>();
            // Use the most detailed view of a reused source, independent of enumeration order.
            var scales = scan.receivers.Select(r => r.draw).OfType<SpriteRenderer>()
                .Where(r => r.sprite && r.gameObject.scene == scene)
                .GroupBy(r => r.sprite)
                .ToDictionary(g => g.Key, g => Mathf.Max(.01f, g.Max(r => Mathf.Abs(r.transform.lossyScale.y))));
            var layers = scan.sources.Where(l => l.cameraLayer).ToArray();
            foreach (var item in scan.receivers)
            {
                if (item.draw.gameObject.scene != scene || !(item.normalGap || item.maskGap)) continue;
                var draw = item.draw as SpriteRenderer;
                string reason = Check(item, draw, out string source);
                if (reason != null)
                {
                    result.review.Add(item.path + ": " + reason);
                    continue;
                }
                bool normal = item.normalGap && item.receivesNormals;
                bool actor = item.maskRole == "independent";
                bool mask = item.maskGap;
                if (item.normalGap && !normal) result.review.Add(item.path + ": verify a normal-enabled local light");
                var styles = layers.Where(l => l.targets.Contains(item.layer)).Select(l => l.style.Split('/').Last()).ToArray();
                if (mask && (!(styles.Contains("R") || (actor && styles.Contains("G"))) ||
                    styles.Any(channel => channel != "None" && channel != "R" && channel != "G")))
                {
                    result.review.Add(item.path + ": verify the R/edge and G/interaction channel contract");
                    mask = false;
                }
                if (!normal && !mask) continue;

                var old = draw.sharedMaterial;
                var key = (old, source, normal, mask, actor && mask);
                if (!materials.TryGetValue(key, out var material))
                {
                    material = new Material(old);
                    float units = draw.sprite.pixelsPerUnit * 2 * camera.orthographicSize;
                    int step = camera.orthographic && camera.pixelHeight > 0 ?
                        Mathf.Clamp(Mathf.RoundToInt(units / (camera.pixelHeight *
                            scales[draw.sprite])), 1, 4) : 1;
                    step = Mathf.Min(step, Mathf.Max(draw.sprite.texture.width, draw.sprite.texture.height));
                    void Bind(string slot, string toggle, Channels channel, bool proximity)
                    {
                        if (!material.GetTexture(slot))
                        {
                            var id = (source, channel, proximity);
                            if (!outputs.TryGetValue(id, out var map))
                            {
                                var files = CommonMapGenerator.Generate(source, channel, step: step,
                                    lighting: true, proximity: proximity);
                                map = AssetDatabase.LoadAssetAtPath<Texture2D>(files[0]);
                                if (!map) throw new InvalidDataException(files[0]);
                                outputs.Add(id, map);
                                if (channel == Channels.Normal) result.createdNormals++;
                                else result.createdMasks++;
                            }
                            material.SetTexture(slot, map);
                        }
                        material.SetFloat(toggle, 1);
                    }
                    if (normal) Bind("_NormalMap", "_UseNormalMap", Channels.Normal, false);
                    if (mask) Bind("_MaskTex", "_UseMaskMap", Channels.Mask, actor);
                    CommonShader2D.RefreshMaps(material);
                    string name = Path.ChangeExtension(source, null) + (mask ? actor ? "_Interaction" : "_Region" : "_Lit");
                    AssetDatabase.CreateAsset(material, AssetDatabase.GenerateUniqueAssetPath(name + ".mat"));
                    materials.Add(key, material);
                }
                Undo.RecordObject(draw, "Bind missing 2D maps");
                draw.sharedMaterial = material;
                if (PrefabUtility.IsPartOfPrefabInstance(draw))
                    PrefabUtility.RecordPrefabInstancePropertyModifications(draw);
                result.bound++;
            }
            if (result.bound > 0)
            {
                EditorSceneManager.MarkSceneDirty(scene);
                AssetDatabase.SaveAssets();
            }
            return result;
        }
    }
}
#endif
