Shader "Qin/Toy"
{
    // Vertex colors with one soft light. The player view fades into the sky.
    SubShader { Pass {
        CGPROGRAM
        #pragma vertex vert
        #pragma fragment frag
        #pragma multi_compile_instancing
        #include "UnityCG.cginc"
        struct V { float4 clip : SV_POSITION; float4 color : COLOR; float3 normal : TEXCOORD0; float depth : TEXCOORD1; };
        float4 _ToySky;
        float _ToyNight;
        V vert(appdata_full v) {
            V o;
            UNITY_SETUP_INSTANCE_ID(v);
            o.clip = UnityObjectToClipPos(v.vertex);
            o.color = v.color;
            o.normal = UnityObjectToWorldNormal(v.normal);
            o.depth = -UnityObjectToViewPos(v.vertex).z;
            return o;
        }
        half4 frag(V i) : SV_Target {
            float light = .66 + .36 * saturate(dot(normalize(i.normal), normalize(float3(-.45, .8, -.5))));
            half3 c = i.color.rgb * light * (1 - _ToyNight * half3(.86, .8, .62));
            return half4(lerp(c, _ToySky.rgb, _ToySky.a * saturate((i.depth - 30) / 110)), 1);
        }
        ENDCG
    } }
}
