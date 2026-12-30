Shader "Qin/Shade"
{
    // The Toy look with one real shadow.
    SubShader {
        Pass {
            Tags { "LightMode"="ForwardBase" }
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_fwdbase
            #include "UnityCG.cginc"
            #include "AutoLight.cginc"
            struct V { float4 pos : SV_POSITION; float4 color : COLOR; float3 normal : TEXCOORD0; float depth : TEXCOORD1; SHADOW_COORDS(2) };
            float4 _ToySky;
            V vert(appdata_full v) {
                V o;
                o.pos = UnityObjectToClipPos(v.vertex);
                o.color = v.color;
                o.normal = UnityObjectToWorldNormal(v.normal);
                o.depth = -UnityObjectToViewPos(v.vertex).z;
                TRANSFER_SHADOW(o);
                return o;
            }
            half4 frag(V i) : SV_Target {
                float light = .66 + .36 * saturate(dot(normalize(i.normal), normalize(float3(-.45, .8, -.5))));
                half3 c = i.color.rgb * light * lerp(.5, 1, SHADOW_ATTENUATION(i));
                return half4(lerp(c, _ToySky.rgb, _ToySky.a * saturate((i.depth - 30) / 110)), 1);
            }
            ENDCG
        }
        Pass {
            Tags { "LightMode"="ShadowCaster" }
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_shadowcaster
            #include "UnityCG.cginc"
            struct V { V2F_SHADOW_CASTER; };
            V vert(appdata_base v) { V o; TRANSFER_SHADOW_CASTER_NORMALOFFSET(o) return o; }
            float4 frag(V i) : SV_Target { SHADOW_CASTER_FRAGMENT(i) }
            ENDCG
        }
    }
}
