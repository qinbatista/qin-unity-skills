Shader "Gate/Marker"
{
    SubShader {
        Pass {
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_instancing
            #include "UnityCG.cginc"
            struct V { float4 vertex : POSITION; UNITY_VERTEX_INPUT_INSTANCE_ID };
            float4 vert(V v) : SV_POSITION {
                UNITY_SETUP_INSTANCE_ID(v);
                return UnityObjectToClipPos(v.vertex);
            }
            half4 frag() : SV_Target { return half4(.1, .92, .86, 1); }
            ENDCG
        }
    }
}
