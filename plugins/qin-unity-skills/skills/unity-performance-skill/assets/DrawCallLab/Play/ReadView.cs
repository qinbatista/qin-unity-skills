using System;
using System.Collections;
using System.IO;
using System.Linq;
using NUnit.Framework;
using Unity.Profiling;
using UnityEngine;
using UnityEngine.Rendering;

public sealed class ReadView : IDisposable
{
    readonly Camera camera;
    readonly RenderTexture target;
    readonly ProfilerRecorder[] counters;
    readonly string root;
    readonly string[] series={"Draw Calls Count","SetPass Calls Count","Triangles Count"};
    const int N=24;
    public ReadView(Camera cam)
    {
        root=Environment.GetEnvironmentVariable("VIEWS");
        Directory.CreateDirectory(root);
        camera=cam;
        target=new RenderTexture(800,450,24,RenderTextureFormat.ARGB32);
        Assert.IsTrue(target.Create());
        camera.targetTexture=target;
        counters=series.Select(s=>ProfilerRecorder.StartNew(ProfilerCategory.Render,s,64)).ToArray();
        Assert.IsTrue(counters.All(c=>c.Valid));
    }
    [Serializable] class Row
    {
        public string name,unity,device,pipeline;
        public Matrix4x4 view,projection;
        public long[] draws=new long[N],passes=new long[N],triangles=new long[N];
    }
    public IEnumerator Capture(string name)
    {
        var row=new Row {name=name,unity=Application.unityVersion,device=SystemInfo.graphicsDeviceName+" "+SystemInfo.graphicsDeviceType,
            pipeline=GraphicsSettings.currentRenderPipeline?.name??"Built-in",view=camera.worldToCameraMatrix,projection=camera.projectionMatrix};
        for(int i=-12;i<N;i++){
            yield return null;
            if(i<0)continue;
            row.draws[i]=counters[0].LastValue;
            row.passes[i]=counters[1].LastValue;
            row.triangles[i]=counters[2].LastValue;
        }
        var tex=new Texture2D(target.width,target.height,TextureFormat.RGB24,false);
        var prev=RenderTexture.active;
        try {
            RenderTexture.active=target;
            tex.ReadPixels(new Rect(0,0,target.width,target.height),0,0);
            File.WriteAllBytes(Path.Combine(root,name+".png"),tex.EncodeToPNG());
            File.WriteAllText(Path.Combine(root,name+".json"),JsonUtility.ToJson(row,true));
        } finally {
            RenderTexture.active=prev;
            UnityEngine.Object.Destroy(tex);
        }
        Debug.Log($"View {name} draws={row.draws.Min()}..{row.draws.Max()} pass={row.passes.Min()}..{row.passes.Max()} tris={row.triangles.Min()}..{row.triangles.Max()}");
        Assert.Greater(row.draws.Min(),0);
    }
    public void Dispose(){
        camera.targetTexture=null;
        target.Release();
        UnityEngine.Object.Destroy(target);
        foreach(var rec in counters)rec.Dispose();
    }
}
