Shader "Qin/Ghost"
{
    // A flat see-through tint. Depth goes first so the parts of one object never add up.
    Properties { _Color ("Color", Color) = (1,1,1,.3) }
    SubShader {
        Tags { "Queue"="Transparent" }
        Pass { ZWrite On ColorMask 0 }
        Pass {
            ZWrite Off
            Blend SrcAlpha OneMinusSrcAlpha
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #include "UnityCG.cginc"
            float4 _Color;
            struct V { float4 clip : SV_POSITION; float3 normal : TEXCOORD0; };
            V vert(appdata_base v) {
                V o;
                o.clip = UnityObjectToClipPos(v.vertex);
                o.normal = UnityObjectToWorldNormal(v.normal);
                return o;
            }
            half4 frag(V i) : SV_Target {
                float light = .8 + .2 * saturate(dot(normalize(i.normal), normalize(float3(-.45, .8, -.5))));
                return half4(_Color.rgb * light, _Color.a);
            }
            ENDCG
        }
    }
}
