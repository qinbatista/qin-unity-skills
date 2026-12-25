using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering.Universal;

public sealed class TideglassPilot : MonoBehaviour
{
    public Camera view;
    public TideglassDevice[] cores;
    public TideglassDevice dock;
    public Transform[] wake;
    public Light2D flash, beam;
    public Renderer[] sonarSurfaces, switches;
    public Material[] baseMaterials, litMaterials;
    public bool automatic;
    public int collected { get; private set; }
    public bool won { get; private set; }
    public bool enhanced => normals || masks;
    bool normals, masks, idleCulling;
    readonly Dictionary<(Material, bool), Material> comparison = new();
    public float Countdown { get; private set; }
    float clock,pulse;
    Vector2 drift;

    void Awake() => Restart();
    public void Restart()
    {
        clock=0; Countdown=40; pulse=0; drift=Vector2.zero; collected=0;won=false;
        transform.position=new Vector3(-5.5f,-.5f,0);
        transform.localScale=Vector3.one;
        transform.rotation=Quaternion.identity;
        foreach(var core in cores)core.gameObject.SetActive(true);
        dock.transform.rotation=Quaternion.identity;
        view.transform.position=new Vector3(0,0,-10);
        Show(true);
    }
    public void Show(bool on) => Compare(on,on,on);
    public void Compare(bool normalOn,bool maskOn,bool cull=true)
    {
        normals=normalOn; masks=maskOn; idleCulling=cull;
        for(int i=0;i<switches.Length;i++){
            var source=litMaterials[i];
            if(normals==masks){
                switches[i].sharedMaterial=normals?source:baseMaterials[i];
                continue;
            }
            if(!comparison.TryGetValue((source,normals),out var variant)){
                variant=new Material(source);
                variant.SetFloat(normals?"_UseMaskMap":"_UseNormalMap",0);
                comparison.Add((source,normals),variant);
            }
            switches[i].sharedMaterial=variant;
        }
        ApplyLights();
    }
    void OnDestroy()
    {
        foreach(var mat in comparison.Values)Destroy(mat);
        comparison.Clear();
    }
    void LightDevice(TideglassDevice device)
    {
        bool nearby=device.gameObject.activeInHierarchy&&device.InRange(transform.position);
        device.status.intensity=nearby?1.28f:0;
        device.status.enabled=!idleCulling||nearby;
    }
    void ApplyLights()
    {
        flash.intensity=pulse*pulse*1.33f;
        flash.enabled=!idleCulling||pulse>0;
        foreach(var core in cores)LightDevice(core);
        LightDevice(dock);
    }
    void Update()
    {
        if(automatic)return;
        if(Input.GetKeyDown(KeyCode.R))Restart();
        if(Input.GetKeyDown(KeyCode.L))Show(!enhanced);
        if(Input.GetKeyDown(KeyCode.N))Compare(!normals,masks);
        if(Input.GetKeyDown(KeyCode.M))Compare(normals,!masks);
        if(Input.GetKeyDown(KeyCode.Space))pulse=1;
        int Press(KeyCode a,KeyCode b) => Input.GetKey(a)||Input.GetKey(b)?1:0;
        Step(new Vector2(Press(KeyCode.D,KeyCode.RightArrow)-Press(KeyCode.A,KeyCode.LeftArrow),
                         Press(KeyCode.W,KeyCode.UpArrow)-Press(KeyCode.S,KeyCode.DownArrow)),Time.deltaTime);
    }
    public void Step(Vector2 stick,float dt)
    {
        dt=Mathf.Min(dt,.05f);
        clock+=dt;
        if(!won&&Countdown>0){
            Countdown=Mathf.Max(0,Countdown-dt);
            drift=Vector2.MoveTowards(drift,Vector2.ClampMagnitude(stick,1)*3.55f,dt*14);
            Vector2 p=(Vector2)transform.position+drift*dt;
            p.x=Mathf.Clamp(p.x,-6.45f,19.1f);p.y=Mathf.Clamp(p.y,-2.78f,2.97f);
            transform.position=p;
            if(Mathf.Abs(drift.x)>.1f)transform.localScale=new Vector3(Mathf.Sign(drift.x),1,1);
            transform.rotation=Quaternion.Euler(0,0,transform.localScale.x*drift.y*4f);
            foreach(var c in cores){
                if(!c.gameObject.activeSelf)continue;
                c.Float(clock);
                if(Vector2.Distance(c.transform.position,p)<.94f){
                    c.gameObject.SetActive(false);collected++;pulse=1;
                }
            }
            if(collected==cores.Length && Vector2.Distance(dock.transform.position,p)<1.65f){
                won=true;pulse=1;
            }
        }
        if(won)dock.transform.Rotate(0,0,dt*55);
        pulse=Mathf.Max(0,pulse-dt*1.45f);
        var eye=view.transform.position;
        eye.x=Mathf.Lerp(eye.x,Mathf.Clamp(transform.position.x+1.8f,0,13.8f),1-Mathf.Exp(-4*dt));
        view.transform.position=eye;
        beam.intensity=2.95f+.09f*Mathf.Sin(clock*7);
        for(int i=0;i<wake.Length;i++){
            float t=Mathf.Repeat(clock*.78f+i*.13f,1);
            wake[i].position=transform.TransformPoint(-1.18f-2.55f*t,.48f*t*t+.14f*Mathf.Sin(14*t+i),0);
            wake[i].localScale=Vector3.one*(1-t)*.74f;
        }
        ApplyLights();
    }

    void OnGUI()
    {
        if(automatic)return;
        GUI.matrix=Matrix4x4.Scale(Vector3.one*(Screen.width/1440f));
        var title=new GUIStyle(GUI.skin.label){fontSize=23,fontStyle=FontStyle.Bold};
        GUI.Box(new Rect(26,24,409,52),"");
        GUI.Label(new Rect(43,33,390,38),$"TIDEGLASS    {collected}/3     {Mathf.CeilToInt(Countdown)}s     {(normals?"N":"–")}  {(masks?"M":"–")}",title);
        string hint=won?"Docked!   R to replay":Countdown<=0?"Out of air   R to retry":collected==cores.Length?"Enter the circular lock":"Collect the three amber cores";
        GUI.Box(new Rect(910,24,506,52),"");
        GUI.Label(new Rect(932,33,470,38),hint,title);
        GUI.Label(new Rect(30,Screen.height*1440f/Screen.width-48,1260,40),"WASD / arrows   Pilot       Space   Pulse       L   Compare       N   Normal       M   Mask       R   Restart",title);
    }
}
