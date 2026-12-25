using System;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;

public static class GateSetup
{
    public static void Bake()
    {
        string root="Assets/"+Environment.GetEnvironmentVariable("UNITY_TEST_ASSET_TAG")+"/";
        var scene=EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
        var camera=new GameObject("Player").AddComponent<Camera>();
        camera.clearFlags=CameraClearFlags.SolidColor;
        camera.backgroundColor=new Color32(28,38,55,255);
        camera.nearClipPlane=.1f;
        camera.farClipPlane=55;
        camera.fieldOfView=60;
        camera.transform.position=new Vector3(0,2,-3);
        camera.allowHDR=camera.allowMSAA=false;
        Material Surface(string name, string hex){
            var m=new Material(Shader.Find("Gate/Course"));
            ColorUtility.TryParseHtmlString("#"+hex,out var c);
            m.color=c;
            string file=root+name+".mat";
            if(AssetDatabase.LoadAssetAtPath<Material>(file)!=null)AssetDatabase.DeleteAsset(file);
            AssetDatabase.CreateAsset(m,file);
            return m;
        }
        var stone=Surface("wall","355883");
        var floor=Surface("floor","1d334a");
        var hazard=Surface("barrier","ff6546");
        var trim=Surface("reflector","ffcb65");
        GameObject Box(string name,Vector3 at, Vector3 size,Material m,bool wall=false){
            var o=GameObject.CreatePrimitive(PrimitiveType.Cube);
            o.name=name;
            o.transform.position=at;
            o.transform.localScale=size;
            var r=o.GetComponent<Renderer>();
            r.sharedMaterial=m;
            r.shadowCastingMode=ShadowCastingMode.Off;
            r.receiveShadows=false;
            if(wall)GameObjectUtility.SetStaticEditorFlags(o,StaticEditorFlags.OccluderStatic|StaticEditorFlags.OccludeeStatic);
            return o;
        }
        Box("Floor",new Vector3(0,-.5f,7),new Vector3(26,1,30),floor,true);
        Box("Ceiling",new Vector3(0,8.5f,7),new Vector3(26,1,30),floor,true);
        foreach(int s in new[]{-1,1}){
            Box("Side",new Vector3(12.5f*s,4,7),new Vector3(1,8,30),stone,true);
            Box("End",new Vector3(0,4,7+14.5f*s),new Vector3(26,8,1),stone,true);
        }
        Box("Divider",new Vector3(-5,4,8),new Vector3(14,8,1),stone,true);
        var obstacle=Box("Obstacle",new Vector3(0,1,14),new Vector3(2,2,2),hazard);
        obstacle.layer=8;
        for(int i=0;i<7;i++)
            Box("Marker",new Vector3(5,.008f,i*3),new Vector3(.16f,.01f,1.4f),trim);
        var area=new GameObject("Course").AddComponent<OcclusionArea>();
        area.center=new Vector3(0,4,7);
        area.size=new Vector3(24,8,28);
        if(!EditorSceneManager.SaveScene(scene,root+"Course.unity"))throw new Exception("Scene save failed");
        StaticOcclusionCulling.smallestOccluder=1;
        StaticOcclusionCulling.smallestHole=.25f;
        bool ok=StaticOcclusionCulling.Compute();
        EditorSceneManager.SaveScene(scene);
        AssetDatabase.SaveAssets();
        Debug.Log("Gate baked "+ok);
        if(!ok)throw new Exception("No occlusion data");
    }
}
