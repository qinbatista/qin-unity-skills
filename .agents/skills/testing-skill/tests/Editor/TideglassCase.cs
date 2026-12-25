using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using NUnit.Framework;
using Qin.Lighting2D;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using UnityEngine.TestTools;
using UnityEngine.Tilemaps;
using Object = UnityEngine.Object;

public class TideglassCase
{
    const string Folder="Assets/Tideglass/";
    const string Scene=Folder+"Tideglass.unity";
    static string Out(string file)=>Path.Combine(Environment.GetEnvironmentVariable("UNITY_TASK_RUN"),file);
    readonly Dictionary<string,Sprite> sprites=new();
    readonly int[] layers={SortingLayer.NameToID("Background"),SortingLayer.NameToID("Front")};
    Material flat,world;

    void Prepare(){
        ShaderUtil.allowAsyncCompilation=false;
        var data=ScriptableObject.CreateInstance<Renderer2DData>();
        AssetDatabase.CreateAsset(data,Folder+"Renderer.asset");
        var settings=new SerializedObject(data);
        var styles=settings.FindProperty("m_LightBlendStyles");
        for(int i=0;i<3;i++){
            var style=styles.GetArrayElementAtIndex(i);
            style.FindPropertyRelative("name").stringValue=new[]{"World","Sonar","Proximity"}[i];
            style.FindPropertyRelative("maskTextureChannel").intValue=i;
            style.FindPropertyRelative("blendMode").intValue=i==0?1:0;
        }
        settings.FindProperty("m_LightRenderTextureScale").floatValue=1;
        settings.ApplyModifiedPropertiesWithoutUndo();
        EditorUtility.SetDirty(data);
        var pipe=UniversalRenderPipelineAsset.Create(data);
        pipe.supportsHDR=true;
        pipe.msaaSampleCount=1;
        AssetDatabase.CreateAsset(pipe,Folder+"Pipeline.asset");
        GraphicsSettings.defaultRenderPipeline=pipe;
        QualitySettings.renderPipeline=pipe;
        world=new Material(Shader.Find(CommonShader2D.ShaderName));
        world.SetFloat("_ReceiveLights",1);
        world.SetFloat("_NormalStrength",1.45f);
        flat=new Material(world);
        flat.SetFloat("_ReceiveLights",0);
        AssetDatabase.CreateAsset(world,Folder+"World.mat");
        AssetDatabase.CreateAsset(flat,Folder+"Unlit.mat");
        foreach(string key in new[]{"Skiff","Bubble","Cell","Arch","Reef","Blocks","Lock","Ocean"})
            sprites.Add(key,TideArt.Draw(key));
        AssetDatabase.SaveAssets();
    }

    SpriteRenderer Draw(string asset,float x,float y,int order,string layer="Front",bool lit=true){
        var r=new GameObject(asset).AddComponent<SpriteRenderer>();
        r.sprite=sprites[asset];
        r.transform.position=new Vector3(x,y);
        r.sortingLayerName=layer;
        r.sortingOrder=order;
        r.sharedMaterial=lit?world:flat;
        return r;
    }

    Light2D Lamp(string name,int slot,Color color,float strength,float radius=0,Transform parent=null){
        var go=new GameObject(name);go.SetActive(false);
        var l=go.AddComponent<Light2D>();
        if(parent)go.transform.SetParent(parent,false);
        l.lightType=radius>0?Light2D.LightType.Point:Light2D.LightType.Global;
        l.targetSortingLayers=slot==2?new[]{layers[1]}:layers;
        l.blendStyleIndex=slot;l.color=color;l.intensity=strength;
        if(radius>0){
            l.pointLightOuterRadius=radius;l.pointLightInnerRadius=radius*.11f;
            l.falloffIntensity=.53f;
            var so=new SerializedObject(l);
            so.FindProperty("m_NormalMapQuality").intValue=(int)Light2D.NormalMapQuality.Accurate;
            so.FindProperty("m_NormalMapDistance").floatValue=1.18f;
            so.ApplyModifiedPropertiesWithoutUndo();
        }
        go.SetActive(true);
        return l;
    }

    TideglassDevice Device(string art,float x,float y){
        var draw=Draw(art,x,y,12);
        var d=draw.gameObject.AddComponent<TideglassDevice>();
        d.sensor=d.gameObject.AddComponent<CircleCollider2D>();
        d.sensor.isTrigger=true;d.sensor.radius=4.5f;d.center=y;
        d.status=Lamp("Excitation",2,new Color(.03f,.55f,.95f),1.28f,3.05f,d.transform);
        return d;
    }

    void Tiles(){
        // Deliberate control. The tile sprites already have both maps.
        string path=AssetDatabase.GetAssetPath(sprites["Blocks"]);
        var maps=CommonMapGenerator.Generate(path,CommonMapGenerator.Channels.Normal|CommonMapGenerator.Channels.Mask);
        var importer=(TextureImporter)AssetImporter.GetAtPath(path);
        importer.secondarySpriteTextures=new[]{
            new SecondarySpriteTexture{name="_NormalMap",texture=AssetDatabase.LoadAssetAtPath<Texture2D>(maps[0])},
            new SecondarySpriteTexture{name="_MaskTex",texture=AssetDatabase.LoadAssetAtPath<Texture2D>(maps[1])}
        };
        importer.SaveAndReimport();
        var tile=ScriptableObject.CreateInstance<Tile>();
        tile.sprite=AssetDatabase.LoadAssetAtPath<Sprite>(path);
        AssetDatabase.CreateAsset(tile,Folder+"Masonry.asset");
        var grid=new GameObject("Seafloor").AddComponent<Grid>();
        grid.cellSize=new Vector3(4f/3f,4f/3f,0);
        var map=new GameObject("Mapped floor").AddComponent<Tilemap>();
        map.transform.SetParent(grid.transform,false);
        var render=map.gameObject.AddComponent<TilemapRenderer>();
        render.sortingLayerName="Background";render.sortingOrder=3;
        // Native Sprite Lit consumes tile secondary textures directly.
        render.sharedMaterial=AssetDatabase.LoadAssetAtPath<Material>("Packages/com.unity.render-pipelines.universal/Runtime/Materials/Sprite-Lit-Default.mat");
        for(int x=-7;x<18;x++)map.SetTile(new Vector3Int(x,-4,0),tile);
    }

    void Build(){
        EditorSceneManager.NewScene(NewSceneSetup.EmptyScene,NewSceneMode.Single);
        Prepare();
        var eye=new GameObject("Dive camera").AddComponent<Camera>();
        eye.tag="MainCamera";eye.transform.position=new Vector3(0,0,-10);
        eye.orthographic=true;eye.orthographicSize=4.5f;
        eye.clearFlags=CameraClearFlags.SolidColor;eye.backgroundColor=new Color(.01f,.04f,.1f);
        eye.GetUniversalAdditionalCameraData().SetRenderer(0);
        Draw("Ocean",6.9f,0,-100,"Background",false);
        var echoes=new List<Renderer>();
        for(int i=0;i<6;i++){
            var r=Draw("Arch",-6.6f+5.7f*i,-.88f+.51f*Mathf.Sin(i*2),-10,"Background");
            r.transform.rotation=Quaternion.Euler(0,0,Mathf.Sin(i*2.3f)*7);
            echoes.Add(r);
        }
        Tiles();
        for(int i=0;i<11;i++){
            var reef=Draw("Reef",-8.2f+3.1f*i,-3.94f+.36f*Mathf.Sin(i*2),22);
            reef.flipX=i%2==0;
            reef.transform.localScale=Vector3.one*(.83f+.18f*Mathf.Cos(i*4.3f));
        }
        var pilot=Draw("Skiff",-5.5f,-.5f,20).gameObject.AddComponent<TideglassPilot>();
        pilot.gameObject.AddComponent<Rigidbody2D>().bodyType=RigidbodyType2D.Kinematic;
        pilot.view=eye;
        pilot.sonarSurfaces=echoes.ToArray();
        pilot.cores=new[]{Device("Cell",-1.3f,1.04f),Device("Cell",6.1f,-1.74f),Device("Cell",12.6f,1.4f)};
        pilot.dock=Device("Lock",18.5f,-.76f);
        pilot.wake=Enumerable.Range(0,9).Select(i=>Draw("Bubble",0,0,18,"Front",false).transform).ToArray();
        pilot.switches=Array.Empty<Renderer>();
        pilot.baseMaterials=pilot.litMaterials=Array.Empty<Material>();
        Lamp("Water",0,new Color(.38f,.73f,1f),.42f);
        pilot.flash=Lamp("Sonar",1,new Color(.08f,.78f,1),0);
        pilot.beam=Lamp("Searchlight",0,new Color(1,.74f,.40f),2.95f,5.35f,pilot.transform);
        pilot.beam.transform.localPosition=new Vector3(1.24f,-.08f,0);
        Lamp("Lock beacon",0,new Color(.14f,.93f,1),2.9f,4.2f,pilot.dock.transform).transform.localPosition=new Vector3(-1f,1f,0);
        AssetDatabase.SaveAssets();
        Assert.That(EditorSceneManager.SaveScene(eye.gameObject.scene,Scene));
        EditorBuildSettings.scenes=new[]{new EditorBuildSettingsScene(Scene,true)};
        EditorSceneManager.OpenScene(Scene);
    }

    static QinLight2DAudit.Report Scan(string label){
        var info=QinLight2DAudit.Inspect(Camera.main,Array.Empty<Transform>());
        File.WriteAllText(Out(label+".json"),JsonUtility.ToJson(info,true));
        Debug.Log($"TIDE {label} lights={info.sources.Count} draws={info.receivers.Count} normals={info.receivers.Count(d=>d.normalGap)} masks={info.receivers.Count(d=>d.maskGap)}");
        return info;
    }

    void Generate(){
        var initial=Scan("before");
        Assert.That(initial.sources.Count(x=>x.type=="Point"),Is.EqualTo(6));
        Assert.That(initial.receivers.Count(r=>r.maskGap),Is.EqualTo(5));
        Assert.That(initial.receivers.Count(r=>r.normalGap),Is.EqualTo(22));
        Assert.That(initial.receivers.Single(x=>x.draw is TilemapRenderer).normal,Is.EqualTo("tiles/1/1"));
        Assert.That(initial.receivers.Count(r=>r.evidence.StartsWith("trigger")),Is.EqualTo(4));
        Assert.That(initial.receivers.Count(r=>r.evidence.StartsWith("moving")),Is.EqualTo(1));
        var old=initial.receivers.ToDictionary(x=>x.draw,x=>x.draw.sharedMaterial);
        var ids=AssetDatabase.FindAssets("t:Texture2D",new[]{Folder+"Art"}).Select(AssetDatabase.GUIDToAssetPath)
            .ToDictionary(x=>x,x=>AssetDatabase.GetAssetDependencyHash(x));
        var result=QinLight2DMapBuilder.Build(Camera.main);
        Debug.Log("TIDE build "+JsonUtility.ToJson(result));
        Assert.That(result.review,Is.Empty);
        Assert.That(result.createdNormals,Is.EqualTo(5));
        Assert.That(result.createdMasks,Is.EqualTo(3));
        Assert.That(result.bound,Is.EqualTo(22));
        foreach(var item in ids)Assert.That(AssetDatabase.GetAssetDependencyHash(item.Key),Is.EqualTo(item.Value));
        Assert.That(world.GetTexture("_NormalMap"),Is.Null);
        var p=Object.FindFirstObjectByType<TideglassPilot>();
        // The level explicitly marks which stonework can echo sonar. This is separate
        // from the blind actor pass. No geometry classifier can infer that art direction.
        var keep=p.sonarSurfaces.First().sharedMaterial.GetTexture("_NormalMap");
        var echo=QinLight2DMapBuilder.Build(Camera.main,regions:p.sonarSurfaces);
        Debug.Log("TIDE sonar "+JsonUtility.ToJson(echo));
        Assert.That(echo.createdNormals,Is.Zero);
        Assert.That(echo.createdMasks,Is.EqualTo(1));
        Assert.That(echo.bound,Is.EqualTo(6));
        Assert.That(p.sonarSurfaces.All(r=>r.sharedMaterial.GetTexture("_NormalMap")==keep),Is.True);
        p.switches=old.Keys.Where(d=>old[d]!=d.sharedMaterial).ToArray();
        p.baseMaterials=p.switches.Select(d=>old[d]).ToArray();
        p.litMaterials=p.switches.Select(d=>d.sharedMaterial).ToArray();
        Assert.That(p.litMaterials.Distinct().Count(),Is.EqualTo(5));
        foreach(var r in initial.receivers){
            if(!r.normalGap){Assert.That(r.draw.sharedMaterial,Is.SameAs(old[r.draw]));continue;}
            var mat=r.draw.sharedMaterial;
            string normal=AssetDatabase.GetAssetPath(mat.GetTexture("_NormalMap"));
            Assert.That(((TextureImporter)AssetImporter.GetAtPath(normal)).textureType,Is.EqualTo(TextureImporterType.NormalMap));
            var mask=mat.GetTexture("_MaskTex");
            bool sonar=p.sonarSurfaces.Contains(r.draw);
            Assert.That(mask!=null,Is.EqualTo(r.maskGap||sonar));
            if(!mask)continue;
            var path=AssetDatabase.GetAssetPath(mask);
            Assert.That(((TextureImporter)AssetImporter.GetAtPath(path)).sRGBTexture,Is.False);
            var t=new Texture2D(2,2);
            t.LoadImage(File.ReadAllBytes(path));
            var pixels=t.GetPixels32();
            if(sonar)Assert.That(pixels.Any(c=>c.g!=0),Is.False);
            else Assert.That(pixels.Count(c=>c.g>100 && c.r<25),Is.GreaterThan(100));
            Assert.That(pixels.Any(c=>c.r>100),Is.True);
            Assert.That(pixels.Any(c=>c.b>0),Is.False);
            Object.DestroyImmediate(t);
        }
        EditorSceneManager.MarkSceneDirty(p.gameObject.scene);
        Assert.That(EditorSceneManager.SaveScene(p.gameObject.scene,Scene));
        EditorSceneManager.OpenScene(Scene);
        var after=Scan("after");
        Assert.That(after.receivers.Any(x=>x.maskGap||x.normalGap),Is.False);
        var saved=Object.FindFirstObjectByType<TideglassPilot>();
        var repeat=QinLight2DMapBuilder.Build(Camera.main,regions:saved.sonarSurfaces);
        Assert.That(repeat.bound+repeat.createdNormals+repeat.createdMasks,Is.Zero);
        Debug.Log("TIDE verified sources + reload + second bake");
    }

    static int VisiblePoints(Renderer2DData data){
        var flags=System.Reflection.BindingFlags.Instance|System.Reflection.BindingFlags.NonPublic;
        var cull=typeof(Renderer2DData).GetProperty("lightCullResult",flags).GetValue(data);
        var lights=(List<Light2D>)cull.GetType().GetProperty("visibleLights").GetValue(cull);
        return lights.Count(l=>l.lightType==Light2D.LightType.Point);
    }

    [UnityTest, Timeout(600000)]
    public IEnumerator CurrentGame(){
        Build();
        yield return null;
        Generate();
        yield return new EnterPlayMode();
        yield return null;
        var cam=Camera.main;
        var data=QinLight2DAudit.RendererFor(cam);
        bool record=Environment.GetEnvironmentVariable("TIDEGLASS_RECORD")=="1";
        if(record)Directory.CreateDirectory(Out("main"));
        var p=Object.FindFirstObjectByType<TideglassPilot>();
        p.automatic=true;
        p.Restart();
        var target=new RenderTexture(1920,1080,24,RenderTextureFormat.ARGB32,RenderTextureReadWrite.sRGB);
        target.Create();cam.targetTexture=target;
        var tex=new Texture2D(1920,1080,TextureFormat.RGB24,false);
        var check=new Texture2D(1920,1080,TextureFormat.RGB24,false);
        byte[] Read(string name){
            RenderTexture.active=target;
            check.ReadPixels(new Rect(0,0,1920,1080),0,0,false);
            RenderTexture.active=null;
            if(name!=null)File.WriteAllBytes(Out(name+".jpg"),check.EncodeToJPG(96));
            return check.GetRawTextureData<byte>().ToArray();
        }
        int before=0,after=0,frames=0,changes=0;
        int[] toggled={0,0};
        for(int i=0;i<450;i++){
            var point=p.collected<3?p.cores[p.collected]:p.dock;
            int count=p.collected;
            p.Step(((Vector2)(point.transform.position-p.transform.position)).normalized*.51f,1f/30);
            if(p.collected!=count||(!p.won&&i==0))Debug.Log($"TIDE frame={i} cores={p.collected}");
            yield return null;
            bool sample=i==30||i==143||i==304||i==394;
            if(!record && !sample && i%10!=0)continue;
            float center=cam.WorldToViewportPoint(p.transform.position).x*1920;
            float x=Mathf.Clamp(Mathf.Round(center-358),0,960);
            for(int side=0;side<2;side++){
                p.Show(side==1);
                cam.Render();
                int visible=VisiblePoints(data);
                if(side==0)before+=visible;else after+=visible;
                if(sample&&side==0)Read("Pre"+i);
                RenderTexture.active=target;
                tex.ReadPixels(new Rect(x,0,960,1080),side*960,0,false);
                RenderTexture.active=null;
            }
            frames++;
            if(record){
                File.WriteAllBytes(Out($"main/{i:D5}.jpg"),tex.EncodeToJPG(96));
                bool normalClip=i>=96&&i<186,maskClip=i>=235&&i<325;
                if(normalClip||maskClip){
                    p.Compare(!normalClip,!maskClip);
                    cam.Render();
                    RenderTexture.active=target;
                    tex.ReadPixels(new Rect(x,0,960,1080),0,0,false);
                    RenderTexture.active=null;
                    int frame=normalClip?450+i-96:540+i-235;
                    File.WriteAllBytes(Out($"main/{frame:D5}.jpg"),tex.EncodeToJPG(96));
                    p.Show(true);cam.Render();
                }
            }
            if(!sample)continue;
            var full=Read("Post"+i);
            var names=new[]{"_UseNormalMap","_UseMaskMap"};
            for(int j=0;j<names.Length;j++){
                p.Compare(j!=0,j!=1);
                cam.Render();
                var without=Read((j==0?"NoNormal":"NoMask")+i);
                p.Show(true);
                int diff=0;
                for(int k=0;k<full.Length;k+=3)
                    if(Math.Abs(full[k]-without[k])+Math.Abs(full[k+1]-without[k+1])+Math.Abs(full[k+2]-without[k+2])>15)diff++;
                toggled[j]+=diff;
                Debug.Log($"TIDE frame={i} {names[j]} changedPixels={diff}");
            }
            cam.Render();
            Assert.That(Read(null).SequenceEqual(full),Is.True,"Restoring both maps must restore the same frame.");
            p.Compare(true,true,false);
            cam.Render();
            Assert.That(Read(null).SequenceEqual(full),Is.True,"Disabling idle lights must preserve lit pixels.");
            p.Show(true);
            if(i==30){
                p.beam.enabled=false;cam.Render();
                var dark=Read("HeadlampOff");
                p.beam.enabled=true;cam.Render();
                int changed=0;
                for(int k=0;k<full.Length;k+=3)if(Math.Abs(full[k]-dark[k])>8)changed++;
                Debug.Log($"TIDE headlamp red delta >8 pixels={changed}");
                Assert.That(changed,Is.GreaterThan(10000));
                Assert.That(Read(null).SequenceEqual(full),Is.True);
            }
            changes++;
        }
        Debug.Log($"TIDE culling matched full light pixels at {changes} poses");
        Debug.Log($"TIDE frames={frames} visible point instances={before}->{after} normals={toggled[0]} masks={toggled[1]} docked={p.won}");
        Assert.That(changes,Is.EqualTo(4));
        Assert.That(toggled.Min(),Is.GreaterThan(1000));
        Assert.That(after,Is.LessThan(before));
        Assert.That(p.won&&p.collected==3);
        p.Restart();
        for(int t=0;t<811;t++)p.Step(Vector2.zero,.05f);
        Assert.That(!p.won&&p.Countdown==0);
        p.Restart();
        Assert.That(!p.won&&p.collected==0&&p.cores.All(c=>c.gameObject.activeSelf));
        cam.targetTexture=null;
        target.Release();
        Object.Destroy(target);Object.Destroy(tex);Object.Destroy(check);
        yield return new ExitPlayMode();
    }
}
