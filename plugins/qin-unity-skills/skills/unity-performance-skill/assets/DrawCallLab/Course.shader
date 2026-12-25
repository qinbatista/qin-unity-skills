Shader "Gate/Course"
{
    Properties { _Color ("Color", Color) = (1,1,1,1) }
    SubShader { Pass {
        CGPROGRAM
        #pragma vertex vert
        #pragma fragment frag
        #include "UnityCG.cginc"
        struct V { float4 clip : SV_POSITION; float3 pos : TEXCOORD0; float3 normal : TEXCOORD1; };
        float4 _Color;
        V vert(appdata_base v) {
            V o;
            o.clip = UnityObjectToClipPos(v.vertex);
            o.pos = mul(unity_ObjectToWorld,v.vertex).xyz;
            o.normal = UnityObjectToWorldNormal(v.normal);
            return o;
        }
        half4 frag(V i) : SV_Target {
            float3 p=i.pos;
            float x=abs(i.normal.x)>.5?p.z:p.x;
            half3 c=_Color.rgb;
            if(c.r>.93 && c.g<.65) {
                if(p.y<.16 || p.y>1.87 || (p.y>.62 && p.y<1.36)) c=half3(.08,.11,.18);
                if(p.y>.72 && p.y<1.26 && frac(2*(x+.62*p.y))<.5) c=half3(1,.78,.28);
                if(abs(p.y-.38)<.05 || abs(p.y-1.6)<.05) c=half3(1,.85,.68);
            } else if(c.b>c.r && abs(i.normal.y)<.5) {
                if(frac(x*.333)<.018 || frac(p.y*.5)<.025) c*=.62;
                if(p.y<.25 || p.y>7) c*=.45;
                if(abs(p.y-.49)<.035 || abs(p.y-6.95)<.06) c=half3(.27,.91,.92);
                if(p.y>3 && p.y<3.33 && abs(frac(x*.333)-.5)<.38) c*=1.24;
            } else if(c.b>c.r) {
                if(frac(x*.25)<.01 || frac(p.z*.25)<.01)c*=1.38;
                if(abs(abs(x-5)-1.84)<.035 && p.y<.1)c=half3(.6,.75,.83);
            }
            return half4(c*(1-.24*abs(i.normal.x)),1);
        }
        ENDCG
    } }
}
