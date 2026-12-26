// Original teaching samples. Related captures verify the named behavior in their own scenes.
const effectCode = {
  id:'effects', title:'Shader & VFX',
  rules:[
    {
      id:'orb-light', title:'火球亮心和光晕', language:'HLSL', filename:'FireOrb.hlsl',
      why:'把火球的两层叠光合到一个片元函数。只算一次到中心的距离平方，亮心和外圈共用。',
      context:'片元函数 · 加色混合 One One · UV 范围 0–1',
      focus:'dot(p, p)', number:23, time:53,
      code:`float3 FireOrb(float2 uv, float fade)
{
    float2 p = uv * 2.0 - 1.0;
    float r2 = dot(p, p);
    float glow = saturate(1.0 - r2);
    float core = 1.0 - smoothstep(0.02, 0.16, r2);
    float3 orange = float3(1.0, 0.24, 0.04);
    float3 gold = float3(0.35, 0.70, 0.52);
    return (orange * glow * glow + gold * core)
        * saturate(fade);
}`,
      check:'同一混合、遮挡和排序才能合并。用帧调试器检查绘制次数，再对照中心亮度和边缘。'
    },
    {
      id:'impact-sparks', title:'命中只发一簇火花', language:'C#', filename:'ImpactSparks.cs',
      why:'箭命中时只发坐标和颜色。共用一个粒子系统，省掉爆点的创建、跟随和销毁。',
      context:'绑定火花粒子 · 世界空间 · 关闭持续发射',
      focus:'sparks.Emit', number:25, time:52,
      code:`using UnityEngine;

public sealed class ImpactSparks : MonoBehaviour
{
    [SerializeField] ParticleSystem sparks = null;

    public void Hit(Vector3 point, Color32 color)
    {
        var burst = new ParticleSystem.EmitParams {
            position = point,
            startColor = color
        };
        sparks.Emit(burst, 8);
    }
}`,
      check:'命中回调只调用一次 Hit。移动发射器，旧火花应留在原地。连打两处都要看得见。'
    },
    {
      id:'hit-flash', title:'单贴图受击闪白', language:'HLSL', filename:'HitFlash.hlsl',
      why:'角色受击时，直接混合已采样的颜色。让动画把闪白强度从 1 拉回 0，省掉第二张白色精灵。',
      context:'片元函数 · 非预乘颜色 · 预乘之前调用',
      focus:'lerp(', time:43,
      code:`float4 HitFlash(float4 texel, float flash)
{
    float k = saturate(flash);
    float3 white = float3(1.0, 1.0, 1.0);
    texel.rgb = lerp(texel.rgb, white, k);
    return texel;
}`,
      check:'输入原贴图颜色。强度为 0 时恢复原色，透明边缘保持原透明度。只让受击角色变白。'
    },
    {
      id:'step-dust', title:'落脚时才扬尘', language:'C#', filename:'StepDust.cs',
      why:'把每帧轮询走路进度的逻辑移到落脚动画事件。每次触地只发 4 粒尘土。',
      context:'挂在 Animator 上 · 绑定世界空间的脚底粒子',
      focus:'dust.Emit', time:65,
      code:`using UnityEngine;

public sealed class StepDust : MonoBehaviour
{
    [SerializeField] ParticleSystem dust = null;
    public bool Grounded { get; set; }

    public void FootDown()
    {
        if (!Grounded) return;
        dust.Emit(4);
    }
}`,
      check:'角色控制器同步 Grounded。关闭持续发射，在落脚帧调用 FootDown。检查空中、站立和动作混合时都没有多发。'
    },
    {
      id:'water-ring', title:'浅水脚印画一圈', language:'HLSL', filename:'FootRipple.hlsl',
      why:'脚印只需要扩散和淡出。让进度控制半径和透明度，直接算出一圈遮罩，省掉逐帧水面模拟。',
      context:'片元函数 · 正方形 UV · 返回透明度遮罩',
      focus:'abs(', number:32, time:66,
      code:`float FootRipple(float2 uv, float progress)
{
    float t = saturate(progress);
    float radius = lerp(0.05, 0.45, t);
    float distanceToRing = abs(length(uv - 0.5) - radius);
    float mask = 1.0 - smoothstep(0.008, 0.024,
                                  distanceToRing);
    return mask * (1.0 - t);
}`,
      check:'进度到 1 时完全透明。两次落脚各自计时。需要绕过障碍或波浪相互作用时，保留水面模拟。'
    },
    {
      id:'chain-hit', title:'连击只传位置', language:'C#', filename:'ChainHit.cs',
      why:'连打三只怪，只给同一个特效发三次 Hit。复用事件参数，让前一击自然播完。',
      context:'绑定 VisualEffect · Hit 事件读取世界坐标 position',
      focus:'effect.SendEvent', number:24, time:68,
      code:`using UnityEngine;
using UnityEngine.VFX;

public sealed class ChainHit : MonoBehaviour
{
    [SerializeField] VisualEffect effect = null;
    VFXEventAttribute hit;

    void Awake()
    {
        hit = effect.CreateVFXEventAttribute();
    }

    public void Strike(Vector3 point)
    {
        hit.SetVector3("position", point);
        effect.SendEvent("Hit", hit);
    }

    void OnDestroy() => hit?.Dispose();
}`,
      check:'固定同一个特效资源。连续调用 Strike 后移动镜头，确认三处位置独立，旧火花没有被重置。'
    }
  ]
};
