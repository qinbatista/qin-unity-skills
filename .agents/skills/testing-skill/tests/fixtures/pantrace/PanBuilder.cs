using System;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;
using UnityEngine;

public static class PanBuilder
{
    public static void Build()
    {
        PlayerSettings.companyName = "QinSkillTests";
        PlayerSettings.productName = "Pan Trace";
        PlayerSettings.bundleVersion = "1.0";
        PlayerSettings.SetApplicationIdentifier(NamedBuildTarget.iOS, "com.qin.unityskills.pantrace");
        PlayerSettings.SetScriptingBackend(NamedBuildTarget.iOS, ScriptingImplementation.IL2CPP);
        PlayerSettings.iOS.sdkVersion = iOSSdkVersion.DeviceSDK;
        PlayerSettings.iOS.appleDeveloperTeamID = Environment.GetEnvironmentVariable("PROBE_TEAM");
        PlayerSettings.iOS.appleEnableAutomaticSigning = true;
        var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
        var camera = new GameObject("Pan").AddComponent<Camera>();
        camera.clearFlags = CameraClearFlags.SolidColor;
        camera.backgroundColor = new Color32(8, 28, 41, 255);
        camera.orthographic = true;
        camera.transform.position = new Vector3(0, 0, -10);
        camera.gameObject.AddComponent<PanTrace>();
        if (!EditorSceneManager.SaveScene(scene, "Assets/Trace.unity")) throw new InvalidOperationException("Scene save");
        var result = BuildPipeline.BuildPlayer(new BuildPlayerOptions {
            scenes = new[] { "Assets/Trace.unity" }, target = BuildTarget.iOS, options = BuildOptions.None,
            locationPathName = Environment.GetEnvironmentVariable("PROBE_BUILD")
        });
        if (result.summary.result != BuildResult.Succeeded) throw new InvalidOperationException("Player export");
    }
}
