Shader "Gate/Damage"
{
    Properties {
        _MainTex ("Scene", 2D) = "white" {}
        _Flash ("Hit", Float) = 0
    }
    SubShader {
        Pass {
            ZTest Always Cull Off ZWrite Off
            CGPROGRAM
            #pragma vertex vert_img
            #pragma fragment frag
            #include "UnityCG.cginc"
            sampler2D _MainTex;
            float _Flash;
            half4 frag(v2f_img i) : SV_Target {
                half4 src = tex2D(_MainTex, i.uv);
                float2 uv = i.uv * 2 - 1;
                half weight = smoothstep(.3, .95, dot(uv, uv)) * _Flash;
                return half4(lerp(src.rgb, half3(.94, .085, .04), weight), src.a);
            }
            ENDCG
        }
    }
}
