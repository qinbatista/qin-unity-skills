Shader "Qin/GlowTwice"
{
    // The core in one pass and the ring in another.
    SubShader {
        Tags { "Queue"="Transparent" }
        ZWrite Off
        Blend One One
        Pass {
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #include "Glow.cginc"
            float4 frag(V i) : SV_Target { return float4(core(i), 0); }
            ENDCG
        }
        Pass {
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #include "Glow.cginc"
            float4 frag(V i) : SV_Target { return float4(ring(i), 0); }
            ENDCG
        }
    }
}
