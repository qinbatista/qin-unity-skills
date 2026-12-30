Shader "Qin/Flash"
{
    // A colored frame around the screen. At strength 0 it copies the picture unchanged.
    Properties { _MainTex ("Screen", 2D) = "white" {} _Color ("Color", Color) = (1,0,0,1) _Strength ("Strength", Float) = 0 }
    SubShader { ZTest Always ZWrite Off Cull Off Pass {
        CGPROGRAM
        #pragma vertex vert_img
        #pragma fragment frag
        #include "UnityCG.cginc"
        sampler2D _MainTex;
        float4 _Color;
        float _Strength;
        half4 frag(v2f_img i) : SV_Target {
            float2 edge = abs(i.uv - .5) * 2;
            float amount = saturate(smoothstep(.35, 1.05, length(edge * edge)) + .12) * _Strength;
            half4 c = tex2D(_MainTex, i.uv);
            return half4(lerp(c.rgb, _Color.rgb, amount), c.a);
        }
        ENDCG
    } }
}
