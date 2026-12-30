// A bright core and a colored ring. Whole 8-bit steps keep two additions within one step of a single one.
#include "UnityCG.cginc"
struct V { float4 clip : SV_POSITION; float2 uv : TEXCOORD0; };
float4 _GlowShow; // The core and the ring can be shown alone for a picture.
V vert(appdata_base v) { V o; o.clip = UnityObjectToClipPos(v.vertex); o.uv = v.texcoord.xy; return o; }
float3 whole(float3 c) { return floor(c * 255 + .5) / 255; }
float3 core(V i) { return whole(saturate(1.5 - length(i.uv) * 5) * float3(1, .93, .62) * _GlowShow.x); }
float3 ring(V i) { float r = (length(i.uv) - .58) / .2; return whole(exp(-r * r) * float3(.95, .42, .08) * _GlowShow.y); }
