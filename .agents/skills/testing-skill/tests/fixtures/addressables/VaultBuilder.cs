using System;
using System.IO;
using UnityEditor;
using UnityEditor.AddressableAssets;
using UnityEditor.AddressableAssets.Settings;
using UnityEditor.AddressableAssets.Settings.GroupSchemas;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;
using UnityEngine;

// The standalone benchmark has no dependency on a private game or remote catalog.
public static class VaultBuilder
{
    public static void Build()
    {
        string output = Environment.GetEnvironmentVariable("VAULT_BUILD");
        if (string.IsNullOrEmpty(output)) throw new ArgumentException("Supply VAULT_BUILD in the task workspace.");
        PlayerSettings.companyName = "QinSkillTests";
        PlayerSettings.productName = "Crystal Vault";
        PlayerSettings.bundleVersion = "1.0";
        PlayerSettings.SetApplicationIdentifier(NamedBuildTarget.iOS, "com.qin.unityskills.loadprobe");
        PlayerSettings.SetScriptingBackend(NamedBuildTarget.iOS, ScriptingImplementation.IL2CPP);
        PlayerSettings.SetManagedStrippingLevel(NamedBuildTarget.iOS, ManagedStrippingLevel.Minimal);
        PlayerSettings.iOS.sdkVersion = iOSSdkVersion.DeviceSDK;
        PlayerSettings.iOS.appleDeveloperTeamID = Environment.GetEnvironmentVariable("VAULT_TEAM");
        PlayerSettings.iOS.appleEnableAutomaticSigning = true;
        PlayerSettings.insecureHttpOption = InsecureHttpOption.AlwaysAllowed;
        PlayerSettings.defaultInterfaceOrientation = UIOrientation.LandscapeLeft;
        PlayerSettings.iOS.buildNumber = "2";

        var settings = AddressableAssetSettingsDefaultObject.GetSettings(true);
        settings.BuildAddressablesWithPlayerBuild = AddressableAssetSettings.PlayerBuildOption.DoNotBuildWithPlayer;
        settings.profileSettings.SetValue(settings.activeProfileId, AddressableAssetSettings.kRemoteLoadPath, VaultTrial.Prefix);
        var png = Map();
        AddMap(settings, png, "vault-local", 2048, false);
        AddMap(settings, png, "vault-remote", 2048, true);
        AddMap(settings, png, "vault-mini", 1024, false);
        var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
        var camera = new GameObject("Vault").AddComponent<Camera>();
        camera.clearFlags = CameraClearFlags.SolidColor;
        camera.backgroundColor = new Color32(8, 17, 34, 255);
        camera.gameObject.AddComponent<VaultTrial>();
        if (!EditorSceneManager.SaveScene(scene, "Assets/Vault.unity")) throw new IOException("Scene save failed");
        AssetDatabase.SaveAssets();
        AddressableAssetSettings.BuildPlayerContent(out var content);
        if (!string.IsNullOrEmpty(content.Error)) throw new InvalidOperationException(content.Error);
        var report = BuildPipeline.BuildPlayer(new BuildPlayerOptions {
            scenes = new[] { "Assets/Vault.unity" }, target = BuildTarget.iOS,
            locationPathName = output, options = BuildOptions.None
        });
        if (report.summary.result != BuildResult.Succeeded) throw new InvalidOperationException("Player build failed");
    }

    static void AddMap(AddressableAssetSettings settings, byte[] png, string key, int size, bool remote)
    {
        string path = "Assets/" + key + ".png";
        File.WriteAllBytes(path, png);
        AssetDatabase.ImportAsset(path, ImportAssetOptions.ForceSynchronousImport);
        var importer = (TextureImporter)AssetImporter.GetAtPath(path);
        importer.mipmapEnabled = false;
        importer.isReadable = false;
        importer.textureCompression = TextureImporterCompression.Uncompressed;
        importer.SetPlatformTextureSettings(new TextureImporterPlatformSettings {
            name = "iPhone", overridden = true, maxTextureSize = size, format = TextureImporterFormat.RGBA32
        });
        importer.SaveAndReimport();
        var group = settings.FindGroup(key) ?? settings.CreateGroup(key, false, false, false, null,
            typeof(BundledAssetGroupSchema), typeof(ContentUpdateGroupSchema));
        var schema = group.GetSchema<BundledAssetGroupSchema>();
        schema.UseDefaultSchemaSettings = false;
        schema.UseAssetBundleCache = true;
        schema.Compression = BundledAssetGroupSchema.BundleCompressionMode.LZ4;
        schema.Timeout = 20;
        schema.RetryCount = 0;
        if (!schema.BuildPath.SetVariableByName(settings, remote ? AddressableAssetSettings.kRemoteBuildPath : AddressableAssetSettings.kLocalBuildPath) ||
            !schema.LoadPath.SetVariableByName(settings, remote ? AddressableAssetSettings.kRemoteLoadPath : AddressableAssetSettings.kLocalLoadPath))
            throw new InvalidOperationException("Missing build or load path");
        settings.CreateOrMoveEntry(AssetDatabase.AssetPathToGUID(path), group).address = key;
        EditorUtility.SetDirty(schema);
    }

    // Draw one tiled cavern. Each import uses exactly the same PNG bytes.
    static byte[] Map()
    {
        const int size = 2048;
        var texture = new Texture2D(size, size, TextureFormat.RGBA32, false);
        var pixels = new Color32[size * size];
        var random = new System.Random(1819);
        var points = VaultTrial.Stops;
        for (int ty=0; ty<64; ty++)
        for (int tx=0; tx<64; tx++)
        {
            Vector2 p = new Vector2(tx + .5f, 63.5f - ty) / 64f;
            float distance = 1;
            int room = -1;
            for (int i=0; i<points.Length; i++)
            {
                Vector2 v = p - points[i];
                if (v.magnitude < .105f) room = i;
                if (i==0) continue;
                Vector2 a = points[i-1] - points[i];
                distance = Mathf.Min(distance,(v - a*Mathf.Clamp01(Vector2.Dot(v,a)/a.sqrMagnitude)).magnitude);
            }
            bool floor = room>=0 || distance < .055f;
            bool rock = !floor && (distance < .092f || Mathf.PerlinNoise(tx*.14f,ty*.14f)>.47f);
            int shade = random.Next(0,14);
            var color = floor ? new Color32(49,103,126,255) : rock ? new Color32(35,54,89,255) : new Color32(10,25,51,255);
            for (int y=0; y<32; y++)
            for (int x=0; x<32; x++)
            {
                int bevel = (y<3 || x<1) ? -10 : y>29 ? 17 : 0;
                int d = shade+bevel;
                pixels[(ty*32+y)*size+tx*32+x] = new Color32((byte)(color.r+d),(byte)(color.g+d),(byte)(color.b+d),255);
            }
        }
        texture.SetPixels32(pixels);
        texture.Apply(false);
        var bytes = texture.EncodeToPNG();
        UnityEngine.Object.DestroyImmediate(texture);
        return bytes;
    }
}
