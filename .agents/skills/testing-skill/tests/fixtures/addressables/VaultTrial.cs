using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.Runtime.InteropServices;
using UnityEngine;
using UnityEngine.AddressableAssets;
using UnityEngine.ResourceManagement.AsyncOperations;
using Clock = System.Diagnostics.Stopwatch;

public sealed class VaultTrial : MonoBehaviour
{
    public const string Prefix = "http://127.0.0.1:18214";
    public static readonly Vector2[] Stops = { new(.18f,.78f), new(.31f,.33f), new(.67f,.64f), new(.79f,.18f) };
    [DllImport("__Internal")] static extern long VaultFootprint();
    [DllImport("__Internal")] static extern long VaultTextureBytes(IntPtr pointer);

    [Serializable] public class Snapshot
    {
        public long footprint, textureBytes;
        public int textures, bundles;
    }
    [Serializable] public class Visit
    {
        public int round, size, pickups;
        public string route;
        public long needed, received, pendingAfter;
        public double downloadMs, openMs, reuseMs;
        public Snapshot before, disk, visible, held, retired;
        public bool same;
        public int releaseFrames;
    }
    [Serializable] public class Report
    {
        public string model = SystemInfo.deviceModel, system = SystemInfo.operatingSystem;
        public string unity = Application.unityVersion, status, transport, execution;
        public List<Visit> visits = new();
    }
    Report report;
    Texture2D map;
    string phase = "Preparing", file;
    int collected;
    Vector2 hero;
    bool screenshot;

    void Save(string state)
    {
        report.status = state;
        File.WriteAllText(file, JsonUtility.ToJson(report, true));
        Debug.Log("VAULT " + state);
    }

    static Snapshot Measure()
    {
        var s = new Snapshot();
        foreach (var tex in Resources.FindObjectsOfTypeAll<Texture2D>())
        {
            if (!tex.name.StartsWith("vault-", StringComparison.Ordinal)) continue;
            s.textures++;
            s.textureBytes += VaultTextureBytes(tex.GetNativeTexturePtr());
        }
        foreach (var b in AssetBundle.GetAllLoadedAssetBundles())
            s.bundles++;
        s.footprint = VaultFootprint();
        return s;
    }

    static void Require(bool valid, string message)
    {
        if (!valid) throw new InvalidOperationException(message);
    }

    IEnumerator Start()
    {
        report = new Report();
        file = Path.Combine(Application.persistentDataPath,"visits.json");
        Screen.sleepTimeout = SleepTimeout.NeverSleep;
        Application.targetFrameRate = 60;
        var origin = Environment.GetEnvironmentVariable("VAULT_ORIGIN");
        Require(Uri.TryCreate(origin, UriKind.Absolute, out var host) && host.Scheme=="http" && host.IsDefaultPort==false, "Supply the test HTTP origin");
        report.execution = Environment.GetEnvironmentVariable("VAULT_EXECUTION");
        report.transport = origin==Prefix ? "loopback" : "LAN";
        Addressables.InternalIdTransformFunc = loc => loc.InternalId.Replace(Prefix, origin);
        Save("initializing");
        var init = Addressables.InitializeAsync(false);
        yield return init;
        Require(init.Status==AsyncOperationStatus.Succeeded,"Initialization");
        Addressables.Release(init);
        for (int i=0;i<40;i++) yield return null;
        // Warm up the interface and measurement code away from the timed samples.
        Measure();
        for (int i=1;i<=3;i++)
        {
            yield return VisitMap(i,"local","vault-local");
            yield return VisitMap(i,"mini","vault-mini");
            yield return ClearRemote();
            yield return VisitMap(i,"direct","vault-remote");
            yield return ClearRemote();
            yield return VisitMap(i,"download","vault-remote");
            yield return VisitMap(i,"cached","vault-remote");
        }
        phase = "15 visits complete";
        Save("PASS");
        Screen.sleepTimeout = SleepTimeout.SystemSetting;
    }

    static IEnumerator ClearRemote()
    {
        var clear = Addressables.ClearDependencyCacheAsync("vault-remote",false);
        yield return clear;
        bool ok = clear.Status==AsyncOperationStatus.Succeeded;
        Addressables.Release(clear);
        Require(ok,"Clear test key");
    }

    IEnumerator VisitMap(int round, string route, string key)
    {
        phase = route + " / " + round;
        Save(phase);
        var v = new Visit { route=route, round=round };
        report.visits.Add(v);
        collected = 0;
        hero = Stops[0];
        var size = Addressables.GetDownloadSizeAsync(key);
        yield return size;
        Require(size.Status==AsyncOperationStatus.Succeeded,"GetDownloadSize");
        v.needed = size.Result;
        Addressables.Release(size);
        for (int i=0;i<15;i++) yield return null;
        v.before = Measure();
        Require((route=="download" || route=="direct") == (v.needed>0),"Unexpected cache state");
        var clock = new Clock();
        if (route=="download")
        {
            Save("fetch");
            clock.Start();
            var fetch = Addressables.DownloadDependenciesAsync(key,false);
            if (!fetch.IsDone) yield return fetch;
            clock.Stop();
            v.downloadMs = clock.Elapsed.TotalMilliseconds;
            v.received = fetch.GetDownloadStatus().DownloadedBytes;
            bool success = fetch.Status == AsyncOperationStatus.Succeeded;
            Addressables.Release(fetch);
            if (!success) Save("download failed");
            Require(success,"Remote bundle not reachable");
            for (int i=0;i<30;i++) yield return null;
        }
        v.disk = Measure();
        clock.Restart();
        var first = Addressables.LoadAssetAsync<Texture2D>(key);
        if (!first.IsDone) yield return first;
        clock.Stop();
        v.openMs = clock.Elapsed.TotalMilliseconds;
        Require(first.Status==AsyncOperationStatus.Succeeded, "Map missing");
        if (route=="direct") v.received = first.GetDownloadStatus().DownloadedBytes;
        map = first.Result;
        v.size = map.width;
        Require(map.width==(route=="mini"?1024:2048) && !map.isReadable && map.mipmapCount==1 && map.format==TextureFormat.RGBA32,"Import settings");
        for (int i=0;i<12;i++) yield return null;
        v.visible = Measure();

        clock.Restart();
        var second = Addressables.LoadAssetAsync<Texture2D>(key);
        if (!second.IsDone) yield return second;
        clock.Stop();
        v.reuseMs = clock.Elapsed.TotalMilliseconds;
        v.same = first.Result==second.Result;
        Addressables.Release(first);
        for (int i=0;i<8;i++) yield return null;
        v.held = Measure();
        Require(v.same && map && v.held.textures==1,"Retained handle");
        for (int i=1;i<Stops.Length;i++)
        {
            for (int f=1;f<=16;f++)
            {
                hero = Vector2.Lerp(Stops[i-1],Stops[i], f/16f);
                yield return null;
            }
            if (Vector2.Distance(hero,Stops[i])<.02f) collected++;
            if (!screenshot && i==1 && route=="download" && report.execution=="capture")
            {
                screenshot=true;
                ScreenCapture.CaptureScreenshot("vault.png");
                for (int f=0;f<8;f++) yield return null;
            }
        }
        v.pickups = collected;
        map = null;
        Addressables.Release(second);
        for (int f=1;f<=120;f++)
        {
            yield return null;
            var sample = Measure();
            if (sample.textures==0 && sample.bundles==v.before.bundles) { v.releaseFrames=f; break; }
        }
        for (int f=0;f<30;f++) yield return null;
        v.retired = Measure();
        var pending = Addressables.GetDownloadSizeAsync(key);
        yield return pending;
        Require(pending.Status==AsyncOperationStatus.Succeeded,"Cache readback");
        v.pendingAfter = pending.Result;
        Addressables.Release(pending);
        Save("retired " + phase);
        Require(v.retired.textures==0 && v.releaseFrames>0 && v.pickups==3 && v.pendingAfter==0,"Retirement");
    }

    void OnGUI()
    {
        if (Event.current.type!=EventType.Repaint) return;
        float size = Screen.height;
        float left = (Screen.width-size)*.5f;
        GUI.color = Color.white;
        if (map)
        {
            GUI.DrawTexture(new Rect(left,0,size,size),map);
            for (int i=1;i<Stops.Length;i++)
                Marker(Stops[i], i>collected ? new Color(1,.74f,.20f) : new Color(.2f,.7f,.71f),.049f);
            Marker(hero,new Color(.56f,1,.87f),.069f);
            Marker(hero,new Color(.1f,.3f,.39f),.032f);
        }
        var style = GUI.skin.label;
        style.fontSize = (int)(size*.04f);
        GUI.color = new Color(.62f,1,.87f);
        GUI.Label(new Rect(left*.25f,size*.36f,left*.75f,size*.18f),"CRYSTAL\nVAULT",style);
        GUI.color = Color.white;
        style.fontSize = (int)(size*.027f);
        GUI.Label(new Rect(left*.25f,size*.55f,left*.75f,size*.2f),phase,style);
        style.fontSize = (int)(size*.04f);
        GUI.Label(new Rect(left+size+left*.21f,size*.41f,left*.78f,size*.2f),"RELICS\n"+collected+" / 3",style);
    }

    void Marker(Vector2 p, Color color, float radius)
    {
        float size = Screen.height;
        Vector2 at = p*size+new Vector2((Screen.width-size)*.5f,0);
        var previous = GUI.matrix;
        GUIUtility.RotateAroundPivot(45, at);
        GUI.color = color;
        GUI.DrawTexture(new Rect(at.x-radius*size/2,at.y-radius*size/2,radius*size,radius*size),Texture2D.whiteTexture);
        GUI.matrix = previous;
    }
}
