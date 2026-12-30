Shader "Qin/GlowOnce"
{
    // The core and the ring added in one pass.
    SubShader {
        Tags { "Queue"="Transparent" }
        ZWrite Off
        Blend One One
        Pass {
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #include "Glow.cginc"
            float4 frag(V i) : SV_Target { return float4(core(i) + ring(i), 0); }
            ENDCG
        }
    }
}
