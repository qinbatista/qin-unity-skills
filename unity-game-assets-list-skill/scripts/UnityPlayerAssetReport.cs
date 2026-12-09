using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;
using UnityEditor;
using UnityEditor.Build.Content;
using UnityEditor.Build.Profile;
using UnityEngine;
using UnityEngine.Rendering;

namespace Qin.UnityAssets
{
    public static class UnityPlayerAssetReport
    {
        [Serializable]
        private sealed class Inventory
        {
            public string schema = "unity-player-assets/1";
            public string editorVersion = Application.unityVersion;
            public string target;
            public string profile;
            public string capturedAt = DateTime.UtcNow.ToString("o");
            public string[] scenes;
            public string[] issues;
            public Asset[] assets;
        }

        [Serializable]
        private sealed class Asset
        {
            public string path;
            public string type;
            public long bytes;
            public string[] includedBy;
        }

        private static readonly HashSet<string> CompilerInputs = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            ".meta", ".cs", ".dll", ".asmdef", ".asmref", ".hlsl", ".cginc", ".rsp"
        };

        public static void Run()
        {
            var output = Environment.GetEnvironmentVariable("QIN_PLAYER_ASSETS_OUTPUT");
            if (!Application.isBatchMode || string.IsNullOrEmpty(output) || !Path.IsPathRooted(output))
                throw new InvalidOperationException("Run this exporter in an isolated Unity batch project.");

            var target = EditorUserBuildSettings.activeBuildTarget;
            var profile = BuildProfile.GetActiveBuildProfile();
            var settings = new BuildSettings { target = target, group = BuildPipeline.GetBuildTargetGroup(target) };
            var paths = new Dictionary<string, HashSet<string>>(StringComparer.Ordinal);
            var issues = new List<string>();
            using var usage = new BuildUsageTagSet();
            using var cache = new BuildUsageCache();

            var scenes = (profile != null ? profile.GetScenesForBuild() : EditorBuildSettings.scenes)
                .Where(scene => scene.enabled).Select(scene => scene.path).Distinct(StringComparer.Ordinal).ToArray();
            foreach (var scene in scenes)
            {
                if (AssetDatabase.LoadAssetAtPath<SceneAsset>(scene) == null)
                    throw new InvalidOperationException("Enabled player scene is missing: " + scene);
                var dependencies = ContentBuildInterface.CalculatePlayerDependenciesForScene(scene, settings, usage, cache);
                Add(paths, scene, "scene");
                RecordObjects(paths, dependencies.referencedObjects, "scene");
            }

            AddObjectRoots(paths, PlayerSettingAssets(), target, "player-settings");

            foreach (var path in AssetDatabase.GetAllAssetPaths())
            {
                if (!IsProjectAsset(path) || !path.Contains("/Resources/") || AssetDatabase.IsValidFolder(path))
                    continue;
                var guid = AssetDatabase.GUIDFromAssetPath(path);
                var objects = ContentBuildInterface.GetPlayerObjectIdentifiersInAsset(guid, target);
                if (objects.Length == 0)
                    continue;
                Add(paths, path, "resources");
                RecordObjects(paths, ContentBuildInterface.GetPlayerDependenciesForObjects(objects, target, null), "resources");
            }

            var streaming = Application.streamingAssetsPath;
            if (Directory.Exists(streaming))
            {
                foreach (var file in Directory.EnumerateFiles(streaming, "*", SearchOption.AllDirectories))
                {
                    var relative = Path.GetRelativePath(streaming, file).Replace('\\', '/');
                    if (!relative.Split('/').Any(part => part.StartsWith(".", StringComparison.Ordinal)) &&
                        !relative.EndsWith(".meta", StringComparison.OrdinalIgnoreCase))
                        Add(paths, "Assets/StreamingAssets/" + relative, "streaming-assets");
                }
            }

            AddressablesPlayerAssetReport.Collect(path => Add(paths, path, "local-addressables"), issues);

            var inventory = new Inventory
            {
                target = target.ToString(),
                profile = profile != null ? profile.name : "",
                scenes = scenes,
                issues = issues.ToArray(),
                assets = paths.OrderBy(pair => pair.Key, StringComparer.Ordinal)
                    .Select(pair => Describe(pair.Key, pair.Value)).Where(asset => asset != null).ToArray()
            };
            File.WriteAllText(output, JsonUtility.ToJson(inventory), new UTF8Encoding(false));
        }

        private static void AddObjectRoots(Dictionary<string, HashSet<string>> paths, UnityEngine.Object[] roots, BuildTarget target, string source)
        {
            if (roots.Length == 0)
                return;
            foreach (var root in roots)
                Add(paths, AssetDatabase.GetAssetPath(root), source);
            RecordObjects(paths, ContentBuildInterface.GetPlayerDependenciesForObjects(roots, target, null), source);
        }

        private static UnityEngine.Object[] PlayerSettingAssets()
        {
            var assets = new List<UnityEngine.Object>(PlayerSettings.GetPreloadedAssets());
            assets.Add(GraphicsSettings.defaultRenderPipeline);
            var graphics = AssetDatabase.LoadAllAssetsAtPath("ProjectSettings/GraphicsSettings.asset").FirstOrDefault();
            if (graphics != null)
            {
                using var settings = new SerializedObject(graphics);
                foreach (var field in new[] { "m_AlwaysIncludedShaders", "m_PreloadedShaders" })
                {
                    var entries = settings.FindProperty(field);
                    if (entries == null)
                        continue;
                    for (var i = 0; i < entries.arraySize; i++)
                        assets.Add(entries.GetArrayElementAtIndex(i).objectReferenceValue);
                }
            }
            return assets.Where(asset => asset != null).Distinct().ToArray();
        }

        private static void RecordObjects(Dictionary<string, HashSet<string>> paths, IEnumerable<ObjectIdentifier> objects, string source)
        {
            foreach (var guid in objects.Select(item => item.guid).Distinct())
                Add(paths, AssetDatabase.GUIDToAssetPath(guid), source);
        }

        private static bool IsProjectAsset(string path)
        {
            if (string.IsNullOrEmpty(path) ||
                !(path.StartsWith("Assets/", StringComparison.Ordinal) || path.StartsWith("Packages/", StringComparison.Ordinal)))
                return false;

            return !path.Split('/').Any(part => part.Equals("Editor", StringComparison.OrdinalIgnoreCase) ||
                part.Equals("Editor Default Resources", StringComparison.OrdinalIgnoreCase)) &&
                !CompilerInputs.Contains(Path.GetExtension(path));
        }

        private static void Add(Dictionary<string, HashSet<string>> paths, string path, string source)
        {
            if (source != "streaming-assets" && !IsProjectAsset(path))
                return;
            if (!paths.TryGetValue(path, out var sources))
            {
                sources = new HashSet<string>(StringComparer.Ordinal);
                paths.Add(path, sources);
            }
            sources.Add(source);
        }

        private static Asset Describe(string path, IEnumerable<string> sources)
        {
            var absolute = path;
            if (path.StartsWith("Packages/", StringComparison.Ordinal))
            {
                var package = UnityEditor.PackageManager.PackageInfo.FindForAssetPath(path);
                if (package == null || !path.StartsWith(package.assetPath + "/", StringComparison.Ordinal))
                    return null;
                absolute = Path.Combine(package.resolvedPath, path.Substring(package.assetPath.Length + 1));
            }
            var file = new FileInfo(absolute);
            if (!file.Exists)
                return null;
            return new Asset
            {
                path = path,
                type = AssetDatabase.GetMainAssetTypeAtPath(path)?.Name ?? "File",
                bytes = file.Length,
                includedBy = sources.OrderBy(source => source, StringComparer.Ordinal).ToArray()
            };
        }
    }
}
