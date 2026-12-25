using System;
using System.Collections;
using System.Linq;
using NUnit.Framework;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.SceneManagement;
using UnityEngine.TestTools;
using Object=UnityEngine.Object;

public sealed class GateViews
{
    [UnityTest] public IEnumerator Course()
    {
        foreach(var c in Object.FindObjectsByType<Camera>())c.enabled=false;
        var prior=SceneManager.GetActiveScene();
        var path="Assets/"+Environment.GetEnvironmentVariable("UNITY_TEST_ASSET_TAG")+"/Course.unity";
        yield return EditorSceneManager.LoadSceneAsyncInPlayMode(path,new LoadSceneParameters(LoadSceneMode.Additive));
        var scene=SceneManager.GetSceneByPath(path);
        SceneManager.SetActiveScene(scene);
        var cam=GameObject.Find("Player").GetComponent<Camera>();
        var obstacle=GameObject.Find("Obstacle");
        var r=obstacle.GetComponent<MeshRenderer>();
        Physics.SyncTransforms();
        using(var view=new ReadView(cam)){
            IEnumerator Wall(string tag){
                cam.useOcclusionCulling=false;
                yield return view.Capture(tag+"-off");
                cam.useOcclusionCulling=true;
                yield return view.Capture(tag+"-on");
            }
            Assert.IsTrue(Physics.Raycast(cam.transform.position,Vector3.forward,out var hit,24f));
            Assert.AreEqual("Divider",hit.collider.name);
            yield return Wall("wall");
            cam.useOcclusionCulling=false;
            var distant=new float[32];
            distant[8]=8;
            cam.layerCullDistances=distant;
            yield return view.Capture("wall-distance");
            cam.layerCullDistances=new float[32];
            // Walk through the side opening and look back at the obstacle.
            foreach(var end in new[]{new Vector3(5,2,-3),new Vector3(5,2,10),new Vector3(0,2,10)}){
                var start=cam.transform.position;
                Assert.IsFalse(Physics.Linecast(start,end));
                for(int i=1;i<=24;i++){
                    cam.transform.position=Vector3.Lerp(start,end,i/24f);
                    yield return null;
                }
            }
            cam.transform.LookAt(obstacle.transform.position);
            Assert.IsTrue(Physics.Raycast(cam.transform.position,cam.transform.forward,out hit,10));
            Assert.AreEqual("Obstacle",hit.collider.name);
            yield return Wall("open");
            cam.useOcclusionCulling=false;
            foreach(var angle in new[]{0,51,100}){
                cam.transform.rotation=Quaternion.Euler(9,angle,0);
                var key="yaw"+angle;
                Debug.Log("Gate "+key+" viewport="+cam.WorldToViewportPoint(obstacle.transform.position));
                r.bounds=new Bounds(obstacle.transform.position,new Vector3(48,48,48));
                yield return view.Capture(key+"-loose");
                r.ResetBounds();
                yield return view.Capture(key+"-native");
                r.forceRenderingOff=true;
                yield return view.Capture(key+"-missing");
                r.forceRenderingOff=false;
            }
            cam.transform.LookAt(obstacle.transform.position);
            var distances=new float[32];
            distances[8]=1.5f;
            yield return view.Capture("near-default");
            cam.layerCullDistances=distances;
            yield return view.Capture("near-short");
            cam.layerCullDistances=new float[32];
            cam.layerCullDistances=distant;
            yield return view.Capture("near-kept");
            cam.layerCullDistances=new float[32];
            cam.cullingMask &= ~(1<<8);
            yield return view.Capture("near-mask");
            // The collision must still block the player, including when the visual is masked.
            Assert.IsTrue(Physics.Raycast(cam.transform.position,cam.transform.forward,out hit,10));
            Assert.AreEqual("Obstacle",hit.collider.name);
            cam.cullingMask |= 1<<8;
            var mini=new GameObject("Map").AddComponent<Camera>();
            mini.CopyFrom(cam);
            var map=new RenderTexture(160,90,24);
            mini.targetTexture=map;
            mini.cullingMask=1<<8;
            yield return view.Capture("map-on");
            mini.enabled=false;
            yield return view.Capture("map-off");
            mini.targetTexture=null;
            map.Release();
            Object.Destroy(map);
            var lod=obstacle.AddComponent<LODGroup>();
            var slices=new Renderer[6];
            for(int i=0;i<slices.Length;i++){
                var tile=GameObject.CreatePrimitive(PrimitiveType.Cube);
                tile.transform.SetParent(obstacle.transform,false);
                tile.transform.localPosition=new Vector3((i+.5f)/6-.5f,0,0);
                tile.transform.localScale=new Vector3(1f/6,1,1);
                Object.Destroy(tile.GetComponent<Collider>());
                slices[i]=tile.GetComponent<Renderer>();
                slices[i].sharedMaterial=r.sharedMaterial;
                slices[i].shadowCastingMode=ShadowCastingMode.Off;
            }
            lod.SetLODs(new[]{new LOD(.4f,slices),new LOD(.01f,new Renderer[]{r})});
            lod.RecalculateBounds();
            lod.ForceLOD(0);
            yield return view.Capture("lod-detail");
            lod.ForceLOD(1);
            yield return view.Capture("lod-proxy");
            lod.ForceLOD(0);
            cam.transform.position=new Vector3(6,2,8);
            cam.transform.LookAt(obstacle.transform.position);
            yield return view.Capture("side-detail");
            lod.ForceLOD(1);
            yield return view.Capture("side-proxy");
            // Clear the gate and check visual marker submission on the finish lane.
            obstacle.SetActive(false);
            cam.transform.position=new Vector3(0,3,9);
            cam.transform.rotation=Quaternion.Euler(16,0,0);
            var mesh=obstacle.GetComponent<MeshFilter>().sharedMesh;
            var material=new Material(Shader.Find("Gate/Marker")){enableInstancing=true};
            Assert.IsTrue(SystemInfo.supportsInstancing);
            var poses=Enumerable.Range(0,24).Select(i=>Matrix4x4.TRS(
                new Vector3((i%6-2.5f)*1.12f,.42f,13+(i/6)*1.6f),Quaternion.identity,new Vector3(.27f,.84f,.27f))).ToArray();
            using(var commands=new CommandBuffer {name="Finish lane"}){
                cam.AddCommandBuffer(CameraEvent.BeforeForwardAlpha,commands);
                foreach(int count in new[]{1,6,24}){
                    commands.Clear();
                    for(int i=0;i<count;i++)commands.DrawMesh(mesh,poses[i],material,0,0);
                    yield return view.Capture("posts"+count+"-single");
                    commands.Clear();
                    commands.DrawMeshInstanced(mesh,0,material,0,poses,count);
                    yield return view.Capture("posts"+count+"-group");
                }
                cam.RemoveCommandBuffer(CameraEvent.BeforeForwardAlpha,commands);
            }
            Object.Destroy(material);
            yield return GateTrials.Meshes(cam, view, mesh, r.sharedMaterial);
            // A side-scroller on a separate layer. The same barrier moves through the viewport.
            cam.transform.SetPositionAndRotation(new Vector3(0,0,-10),Quaternion.identity);
            cam.orthographic=true;
            cam.orthographicSize=4.5f;
            cam.cullingMask=1<<9;
            SpriteRenderer SpriteAt(string name, int w,int h, Func<int,int,string> color){
                var img=new Texture2D(w,h,TextureFormat.RGBA32,false){filterMode=FilterMode.Point};
                for(int y=0;y<h;y++)for(int x=0;x<w;x++){
                    ColorUtility.TryParseHtmlString("#"+color(x,y),out var c);
                    img.SetPixel(x,y,c);
                }
                img.Apply();
                var sr=new GameObject(name).AddComponent<SpriteRenderer>();
                sr.gameObject.layer=9;
                sr.sprite=Sprite.Create(img,new Rect(0,0,w,h),new Vector2(.5f,.5f),10f,0,SpriteMeshType.FullRect);
                return sr;
            }
            var city=SpriteAt("Roof",160,90,(x,y)=>{
                if(y<20)return y==19?"85E8CC":y==18?"2FA397":y>14?"294156":"192639";
                if((x-134)*(x-134)+(y-69)*(y-69)<67)return "FBDC91";
                int height=28+(x/13)*17%26;
                if(y<height)return x%13<10&&x%4==2&&y%6<2?"629FBC":"2E506A";
                return y<46?"416982":y<60?"345C79":"203A5F";
            });
            var sign=SpriteAt("Warning",18,20,(x,y)=>{
                if(y==0||y==19||x==0||x==17)return "2E2136";
                if(y>=6&&y<13)return (x+y)%6<3?"FFC44F":"272739";
                return y==4||y==15?"FFDFB7":"F85F4C";
            });
            sign.sortingOrder=1;
            foreach(int dx in new[]{0,5,8}){
                sign.transform.position=new Vector3(3+dx,-1.5f,0);
                sign.bounds=new Bounds(sign.transform.position,Vector3.one*50);
                yield return view.Capture("side2d"+dx+"-loose");
                sign.ResetBounds();
                yield return view.Capture("side2d"+dx+"-native");
            }
            yield return GateTrials.Sprites(view, sign);
            yield return GateTrials.Tiles(view);
            sign.transform.position=new Vector3(3,-1.5f,0);
            yield return GateTrials.ColorPass(cam, view);
            yield return GateTrials.Masks(cam, view);
            yield return GateTrials.Shadows(cam, view);
            foreach(var item in new[]{city,sign}){
                Object.Destroy(item.sprite.texture);
                Object.Destroy(item.sprite);
            }

        }
        SceneManager.SetActiveScene(prior);
        yield return SceneManager.UnloadSceneAsync(scene);
    }
}
