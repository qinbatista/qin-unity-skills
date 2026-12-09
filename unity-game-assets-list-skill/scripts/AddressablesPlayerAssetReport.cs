using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Reflection;
using UnityEditor.Build.Reporting;
using UnityEngine;

namespace Qin.UnityAssets
{
    // Keep the Player scan usable in projects without Addressables. The version-specific
    // adapter joins the active content builder's native receipts and staged outputs.
    internal static class AddressablesPlayerAssetReport
    {
        private const BindingFlags Instance = BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic;
        private const BindingFlags Static = BindingFlags.Static | BindingFlags.Public | BindingFlags.NonPublic;

        internal static void Collect(Action<string> admit, List<string> issues)
        {
            var assembly = AppDomain.CurrentDomain.GetAssemblies()
                .FirstOrDefault(item => item.GetName().Name == "Unity.Addressables.Editor");
            if (assembly == null)
                return;

            try
            {
                var defaults = assembly.GetType("UnityEditor.AddressableAssets.AddressableAssetSettingsDefaultObject", true);
                var settings = defaults.GetProperty("Settings", Static).GetValue(null);
                if (settings == null)
                    return;

                var builder = Member(settings, "ActivePlayerDataBuilder");
                const string builders = "UnityEditor.AddressableAssets.Build.DataBuilders.";
                var packed = assembly.GetType(builders + "BuildScriptPackedMode", true);
                var schemaDriven = assembly.GetType(builders + "BuildScriptSchemaDriven");
                if (builder == null || !(packed.IsInstanceOfType(builder) || schemaDriven?.IsInstanceOfType(builder) == true))
                    throw new InvalidOperationException("The active Addressables builder has no supported native output contract.");

                var processor = assembly.GetTypes().Single(type => type.Name == "AddressablesPlayerBuildProcessor");
                if (processor.GetProperty("BuildAddressablesOverride", Static)?.GetValue(null) != null ||
                    !(bool)processor.GetMethod("ShouldBuildAddressablesForPlayerBuild", Static).Invoke(null, new[] { settings }))
                    throw new InvalidOperationException("This project uses custom or separately staged Addressables content.");

                ValidateBuildPaths(settings);

                var config = assembly.GetType("UnityEditor.AddressableAssets.Settings.ProjectConfigData", true);
                config.GetProperty("GenerateBuildLayout", Static).SetValue(null, true);
                var format = config.GetProperty("BuildLayoutReportFileFormat", Static);
                format.SetValue(null, Enum.Parse(format.PropertyType, "JSON"));

                var build = settings.GetType().GetMethods(Static).Single(method => method.Name == "BuildPlayerContent" &&
                    method.GetParameters().Length == 1 && method.GetParameters()[0].IsOut);
                var result = new object[] { null };
                build.Invoke(null, result);
                if (result[0] == null || !string.IsNullOrEmpty(Member(result[0], "Error") as string))
                    throw new InvalidOperationException("Addressables content build failed: " + Member(result[0], "Error"));

                var streamingPaths = ((IEnumerable)processor.GetMethod("GetStreamingAssetPaths", Static).Invoke(null, null))
                    .Cast<object>().Select(pair => WorkspacePath((string)Member(pair, "Key"))).ToArray();
                foreach (var path in BundleAssets(assembly, result[0], streamingPaths))
                    admit(path);
                foreach (var path in ContentDirectoryAssets(result[0], streamingPaths))
                    admit(path);
            }
            catch (Exception error)
            {
                issues.Add("addressables-incomplete");
                Debug.LogWarning("Addressables inventory is incomplete: " + error.GetBaseException().Message);
            }
        }

        private static void ValidateBuildPaths(object settings)
        {
            foreach (var group in Items(settings, "groups"))
            {
                foreach (var schema in Items(group, "Schemas"))
                {
                    var reference = Member(schema, "BuildPath");
                    if (reference == null)
                        continue;
                    var path = (string)reference.GetType().GetMethod("GetValue", new[] { settings.GetType() })
                        .Invoke(reference, new[] { settings });
                    WorkspacePath(path);
                }
            }
        }

        private static IEnumerable<string> BundleAssets(Assembly assembly, object result, string[] streamingPaths)
        {
            var local = new HashSet<string>(StringComparer.Ordinal);
            foreach (var bundle in Items(result, "AssetBundleBuildResults"))
            {
                var file = WorkspacePath((string)Member(bundle, "FilePath"));
                if (!streamingPaths.Any(root => IsWithin(root, file)))
                    continue;
                var name = (string)Member(bundle, "InternalBundleName");
                if (!File.Exists(file) || string.IsNullOrEmpty(name) || !local.Add(name))
                    throw new InvalidOperationException("A local Addressables bundle has no unique staged file.");
            }
            if (local.Count == 0)
                yield break;

            // The scratch Library starts without Addressables build receipts.
            var layout = Path.Combine("Library", "com.unity.addressables", "buildlayout.json");
            var type = assembly.GetType("UnityEditor.AddressableAssets.Build.Layout.BuildLayout", true);
            if (!File.Exists(layout))
                throw new InvalidOperationException("The content builder did not write its layout report.");
            var report = type.GetMethod("Open", Static).Invoke(null, new object[] { layout, true, true });
            if (report == null || !string.IsNullOrEmpty(Member(report, "BuildError") as string))
                throw new InvalidOperationException("The Addressables layout could not be read.");
            var bundles = Items(report, "Groups").SelectMany(group => Items(group, "Bundles"))
                .Concat(Items(report, "BuiltInBundles"));
            foreach (var bundle in bundles)
            {
                if (!local.Remove((string)Member(bundle, "InternalName")))
                    continue;
                foreach (var file in Items(bundle, "Files"))
                {
                    foreach (var asset in Items(file, "Assets").Concat(Items(file, "OtherAssets")))
                        yield return (string)Member(asset, "AssetPath");
                }
            }
            if (local.Count != 0)
                throw new InvalidOperationException("Some staged bundles are missing from the native layout.");
        }

        private static IEnumerable<string> ContentDirectoryAssets(object result, string[] streamingPaths)
        {
            foreach (var directory in Items(result, "ContentDirectoryBuildResults"))
            {
                var contentPath = WorkspacePath((string)Member(directory, "ContentDirectoryPath"));
                if (!streamingPaths.Any(root => IsWithin(root, contentPath)))
                    continue;
                var reportPath = WorkspacePath((string)Member(directory, "BuildReportDirectory"));
                var report = BuildReport.LoadReport(Path.Combine(reportPath, "LastBuild.buildreport"));
                if (report == null || report.summary.result != BuildResult.Succeeded)
                    throw new InvalidOperationException("The local Content Directory has no successful native build report.");
                foreach (var section in report.packedAssets)
                    foreach (var asset in section.contents)
                        yield return asset.sourceAssetPath;
            }
        }

        private static string WorkspacePath(string value)
        {
            var root = Directory.GetCurrentDirectory();
            if (string.IsNullOrWhiteSpace(value) || value.Contains("[") || value.Contains("{"))
                throw new InvalidOperationException("An Addressables output path is unresolved.");
            var path = Path.GetFullPath(value);
            if (!IsWithin(root, path) || path == root)
                throw new InvalidOperationException("Addressables output must be inside the isolated project.");
            return path;
        }

        private static bool IsWithin(string root, string path)
        {
            var relative = Path.GetRelativePath(root, path);
            return !Path.IsPathRooted(relative) && relative != ".." && !relative.StartsWith(".." + Path.DirectorySeparatorChar, StringComparison.Ordinal);
        }

        private static object Member(object target, string name)
        {
            if (target == null)
                return null;
            var type = target.GetType();
            return type.GetProperty(name, Instance)?.GetValue(target) ?? type.GetField(name, Instance)?.GetValue(target);
        }

        private static IEnumerable<object> Items(object target, string name)
        {
            return Member(target, name) is IEnumerable items ? items.Cast<object>() : Enumerable.Empty<object>();
        }
    }
}
