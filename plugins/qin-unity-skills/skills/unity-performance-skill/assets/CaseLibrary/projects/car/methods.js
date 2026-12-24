// Pair keys refer to experiments and their baselines in data.js.
const studies = [
  {
    "id": "direct",
    "title": "直接光",
    "term": "Direct Light",
    "color": "#ffd394",
    "methods": [
      {
        "id": "paths",
        "name": "Light Paths",
        "tab": "光路对比",
        "ray": "paths",
        "pair": [
          "Indirect Diffuse Off|关闭间接漫反射",
          "Indirect Diffuse On|开启间接漫反射",
          "direct"
        ],
        "reverse": true,
        "gain": "Shadow fill|暗部补光",
        "cost": "GI data|光照数据",
        "math": "ρ × (E direct + E indirect) / π",
        "setting": "Lightmaps + Light Probes + Ambient|贴图、探针、环境漫反射",
        "note": 1
      },
      {
        "id": "spot",
        "name": "Spot Light",
        "tab": "聚光灯",
        "ray": "spot",
        "pair": [
          "Point Light|点光源",
          "Spot Light|聚光灯",
          "point"
        ],
        "reverse": true,
        "gain": "Focused beam|定向照明",
        "cost": "Cone limit|锥角限制",
        "math": "max(0, N·L) × Attenuation × Cone × Shadow",
        "setting": "Spot Angle 80° · Range 7 m|锥角 80° · 范围 7 米",
        "note": 3
      },
      {
        "id": "point",
        "name": "Point Light",
        "tab": "点光源",
        "ray": "point",
        "pair": [
          "Spot Light|聚光灯",
          "Point Light|点光源",
          "point"
        ],
        "gain": "360° coverage|全向照明",
        "cost": "Up to 6 shadow views|最多六面投影",
        "math": "max(0, N·L) × Attenuation × Shadow",
        "setting": "Type → Point · Soft Shadows|点光源 · 软阴影",
        "note": 3
      },
      {
        "id": "sun",
        "name": "Directional Light",
        "tab": "方向光",
        "ray": "sun",
        "pair": [
          "Spot Light|聚光灯",
          "Directional Light|方向光",
          "sun"
        ],
        "gain": "Parallel rays|平行光",
        "cost": "Shadow coverage|阴影覆盖范围",
        "math": "max(0, N·L) × Shadow",
        "setting": "Intensity 1.3 · 1 Cascade|强度 1.3 · 单级阴影",
        "note": 1
      },
      {
        "id": "area",
        "name": "Area Light",
        "tab": "面光源",
        "ray": "area",
        "slider": "Width|发光面宽度",
        "gain": "Soft penumbra|自然半影",
        "cost": "Rebake|需要重烘",
        "math": "∫ Visibility × Radiance × Geometry dA",
        "setting": "Area → Baked|面光源 → 烘焙",
        "note": 9
      },
      {
        "id": "cookie",
        "name": "Light Cookie",
        "tab": "灯光遮罩",
        "ray": "cookie",
        "slider": "Aperture|遮罩开口",
        "gain": "Projected pattern|投射图案",
        "cost": "Texture lookup|贴图采样",
        "math": "Light × Cookie",
        "setting": "Spot → 2D · Point → Cubemap|聚光灯用二维图 · 点光源用六面图",
        "note": 4
      }
    ]
  },
  {
    "id": "indirect",
    "title": "间接光",
    "term": "Indirect Light",
    "color": "#8ddeda",
    "methods": [
      {
        "id": "live",
        "name": "Realtime GI",
        "tab": "实时间接光",
        "ray": "bounce",
        "pair": [
          "Moving Spot|移动聚光灯",
          "Surface Cache GI|实时反弹",
          "surface"
        ],
        "gain": "Dynamic bounce|反弹光实时更新",
        "cost": "Cache updates|缓存更新",
        "math": "Surface Cache → Indirect Diffuse",
        "setting": "Surface Cache GI · Size 22|表面缓存 · 范围 22",
        "note": 5
      },
      {
        "id": "bounce",
        "name": "Baked GI",
        "tab": "烘焙间接光",
        "ray": "bounce",
        "pair": [
          "Indirect Diffuse Off|关闭间接漫反射",
          "Indirect Diffuse On|开启间接漫反射",
          "direct"
        ],
        "reverse": true,
        "gain": "Color bleed|反弹染色",
        "cost": "Static bounce|反弹光固定",
        "math": "∑ Incoming light × Reflectance × Visibility",
        "setting": "Baked GI → Generate Lighting|烘焙全局光照 → 生成光照",
        "note": 6
      },
      {
        "id": "probes",
        "name": "Light Probes",
        "tab": "光探针",
        "ray": "probes",
        "pair": [
          "Probes Off|关闭光探针",
          "Blend Probes|混合光探针",
          "probes"
        ],
        "gain": "Moving receivers|移动物体受光",
        "cost": "Light leaks|漏光风险",
        "math": "5 × 3 × 7 = 105",
        "setting": "Light Probes → Blend Probes|光探针 → 混合探针",
        "note": 12
      },
      {
        "id": "sky",
        "name": "Environment",
        "tab": "环境光",
        "ray": "sky",
        "slider": "Sky Intensity|天空亮度",
        "gain": "Sky fill|天空补光",
        "cost": "Local occlusion|局部遮挡有限",
        "math": "∫ Sky × max(0, N·L) dω",
        "setting": "Environment Lighting → Skybox|环境光 → 天空盒",
        "note": 7
      },
      {
        "id": "emission",
        "name": "Emission",
        "tab": "自发光",
        "ray": "emission",
        "slider": "Intensity|发光强度",
        "gain": "Mesh lighting|网格发光",
        "cost": "Bake time|烘焙时间",
        "math": "Emission × Visibility × Geometry",
        "setting": "Emission → Baked GI|自发光 → 烘焙全局光照",
        "note": 9
      },
      {
        "id": "ao",
        "name": "Ambient Occlusion",
        "tab": "环境遮蔽",
        "ray": "ao",
        "pair": [
          "AO Off|关闭遮蔽",
          "GTAO|环境遮蔽",
          "noAO"
        ],
        "reverse": true,
        "gain": "Contact depth|接触层次",
        "cost": "Depth samples|深度采样",
        "math": "Ambient × Visibility",
        "setting": "Renderer → GTAO|渲染器 → 环境遮蔽",
        "note": 8
      }
    ]
  },
  {
    "id": "reflection",
    "title": "环境反射",
    "term": "Cubemap",
    "color": "#a5c9ff",
    "methods": [
      {
        "id": "cube",
        "name": "Baked Probe",
        "tab": "烘焙反射",
        "ray": "cube",
        "pair": [
          "Environment|环境回退",
          "Baked Cubemap|烘焙六面图",
          "none"
        ],
        "reverse": true,
        "gain": "No runtime capture|运行时无需重拍",
        "cost": "Static environment|环境固定",
        "math": "R = reflect(−V, N) → Cubemap",
        "setting": "Reflection Probe → Baked → Bake|反射探针 → 烘焙模式 → 烘焙",
        "note": 7
      },
      {
        "id": "custom",
        "name": "Custom",
        "tab": "指定贴图",
        "ray": "cube",
        "pair": [
          "Baked Probe|烘焙探针",
          "Custom Cubemap|指定六面图",
          "custom"
        ],
        "gain": "Art direction|可指定环境",
        "cost": "Manual updates|手动更新",
        "math": "Sample(Cubemap, R, mip)",
        "setting": "Reflection Probe → Custom|反射探针 → 自定义",
        "note": 10
      },
      {
        "id": "once",
        "name": "Via Scripting",
        "tab": "按需刷新",
        "ray": "cube",
        "pair": [
          "Baked Probe|烘焙探针",
          "Render Once|启动时捕获一次",
          "once"
        ],
        "gain": "Event refresh|按事件更新",
        "cost": "Capture spike|捕获帧峰值",
        "math": "RenderProbe() × 1",
        "setting": "Realtime → Via Scripting|实时 → 脚本控制",
        "note": 10
      },
      {
        "id": "each",
        "name": "Every Frame",
        "tab": "每帧刷新",
        "ray": "cube",
        "pair": [
          "Baked Probe|烘焙探针",
          "Every Frame|每帧刷新",
          "each"
        ],
        "gain": "Live reflections|动态倒影",
        "cost": "6 views per frame|每帧渲染六面",
        "math": "6 × 128² = 98,304 px",
        "setting": "Every Frame → No Time Slicing|每帧刷新 → 不分帧",
        "note": 10
      },
      {
        "id": "sliced",
        "name": "Time Slicing",
        "tab": "分帧刷新",
        "ray": "cube",
        "pair": [
          "Every Frame|每帧刷新",
          "Individual Faces|分面刷新",
          "sliced"
        ],
        "gain": "Lower peaks|降低峰值",
        "cost": "Update latency|更新延迟",
        "math": "6 faces → multiple frames",
        "setting": "Time Slicing → Individual Faces|分帧 → 逐面更新",
        "note": 10
      },
      {
        "id": "box",
        "name": "Box Projection",
        "tab": "盒投影",
        "ray": "box",
        "pair": [
          "Box Off|关闭盒投影",
          "Box Projection|开启盒投影",
          "noBox"
        ],
        "reverse": true,
        "gain": "Parallax correction|校正视差",
        "cost": "Ray–box test|射线求交",
        "math": "R′ = Hit − Probe Position",
        "setting": "Reflection Probe → Box Projection|反射探针 → 盒投影",
        "note": 10
      }
    ]
  },
  {
    "id": "baking",
    "title": "烘焙光照",
    "term": "Baked Light",
    "color": "#ceb1ff",
    "methods": [
      {
        "id": "bake",
        "name": "Baked",
        "tab": "全烘焙",
        "ray": "bake",
        "pair": [
          "Realtime|实时主灯",
          "Baked Lightmap|烘焙光照贴图",
          "static"
        ],
        "gain": "Static shadows|静态阴影",
        "cost": "Lightmap memory|贴图内存",
        "math": "UV2 → Lightmap",
        "setting": "Baked GI → Baked → Generate Lighting|烘焙全局光照 → 烘焙灯 → 生成光照",
        "note": 6
      },
      {
        "id": "realtime",
        "name": "Realtime",
        "tab": "实时光",
        "ray": "spot",
        "pair": [
          "Light Off|关灯",
          "Realtime|实时主灯",
          "off"
        ],
        "reverse": true,
        "gain": "Moving lights|支持移动光源",
        "cost": "Per-frame shading|逐帧着色",
        "math": "BRDF × Irradiance × Visibility",
        "setting": "Light → Mode → Realtime|光源 → 模式 → 实时",
        "note": 1
      },
      {
        "id": "shadow",
        "name": "Shadows",
        "tab": "实时阴影",
        "ray": "shadow",
        "pair": [
          "Shadows Off|关闭阴影",
          "Soft Shadows|软阴影",
          "bare"
        ],
        "reverse": true,
        "gain": "Contact shadows|接触阴影",
        "cost": "Shadow samples|阴影图采样",
        "math": "Depth − Bias ≤ Shadow Map",
        "setting": "Shadows → Soft Shadows|阴影 → 软阴影",
        "note": 2
      },
      {
        "id": "mixed",
        "name": "Mixed",
        "tab": "混合光",
        "ray": "mixed",
        "pair": [
          "Realtime|实时主灯",
          "Baked Indirect|烘焙间接光",
          "indirect"
        ],
        "gain": "Live highlights|实时高光",
        "cost": "Fixed bounce|反弹光固定",
        "math": "Realtime Direct + Baked Indirect",
        "setting": "Mixed → Baked Indirect|混合 → 烘焙间接光",
        "note": 11
      },
      {
        "id": "mask",
        "name": "Shadowmask",
        "tab": "阴影遮罩",
        "ray": "bake",
        "pair": [
          "Baked Indirect|烘焙间接光",
          "Shadowmask|阴影遮罩",
          "mask"
        ],
        "gain": "Distant shadows|远处静态阴影",
        "cost": "Mask texture|遮罩贴图",
        "math": "RGBA → 4 channels",
        "setting": "Mixed Lighting → Shadowmask|混合光照 → 阴影遮罩",
        "note": 11
      },
      {
        "id": "distance",
        "name": "Distance Shadowmask",
        "tab": "距离阴影遮罩",
        "ray": "shadow",
        "pair": [
          "Shadowmask|阴影遮罩",
          "Distance Mask|距离阴影遮罩",
          "distance"
        ],
        "gain": "Near-field detail|近景细节",
        "cost": "Near-field rendering|近景实时投影",
        "math": "Near → Realtime · Far → Mask",
        "setting": "Quality → Distance Shadowmask|质量 → 距离阴影遮罩",
        "note": 11
      }
    ]
  }
];
