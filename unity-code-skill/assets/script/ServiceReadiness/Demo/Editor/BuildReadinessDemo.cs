using System;
using System.IO;
using UnityEditor;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.SceneManagement;

public static class BuildReadinessDemo
{
    public static void Build()
    {
        string output = Environment.GetEnvironmentVariable("READINESS_DEMO_OUTPUT");
        if (string.IsNullOrWhiteSpace(output) || !Path.IsPathRooted(output)) throw new InvalidOperationException("Set an absolute READINESS_DEMO_OUTPUT.");
        Scene scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
        new GameObject("Check").AddComponent<ReadinessDemo>();
        const string scenePath = "Assets/ReadinessDemo.unity";
        if (!EditorSceneManager.SaveScene(scene, scenePath)) throw new InvalidOperationException("Scene save failed.");
        PlayerSettings.companyName = "Qin Samples";
        PlayerSettings.productName = "Service Readiness Demo";
        BuildReport report = BuildPipeline.BuildPlayer(new[] { scenePath }, output, EditorUserBuildSettings.activeBuildTarget, BuildOptions.None);
        if (report.summary.result != BuildResult.Succeeded) throw new InvalidOperationException(report.summary.result.ToString());
    }
}
