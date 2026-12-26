// Clips are capture IDs. They are independent of the archived performance runs.
const studies = [
  {
    "id": "direct",
    "term": "Direct Light",
    "title": "直接光",
    "color": "#ffd394",
    "methods": [
      {
        "id": "direct",
        "name": "Direct Light",
        "tab": "直接光",
        "clips": [
          "direct",
          "static"
        ],
        "labels": [
          "Realtime|实时直接光",
          "Baked|烘焙直接光"
        ],
        "setting": "Light → Mode → Realtime / Baked|同一盏聚光灯 · 间接强度 0（烘焙侧）",
        "gain": "Realtime lights the car and moving balls.|实时光照亮车和球，球会投影。",
        "cost": "Baked saves the live shadow pass.|烘焙省去实时阴影，球未使用探针，呈黑色。",
        "math": "max(0, N·L) × attenuation × shadow|左侧逐帧计算，右侧车身读取贴图。",
        "note": 1,
        "manual": "Light modes"
      }
    ]
  },
  {
    "id": "indirect",
    "term": "Indirect Light",
    "title": "间接光",
    "color": "#8ddeda",
    "methods": [
      {
        "id": "live",
        "name": "Realtime GI",
        "tab": "实时间接光",
        "clips": [
          "direct",
          "surface"
        ],
        "labels": [
          "Direct|直接光",
          "+ Realtime GI|加实时反弹"
        ],
        "setting": "Renderer + Volume → Surface Cache GI|保留实时主灯，关闭烘焙间接光。",
        "gain": "Bounce follows changing surfaces and light.|车和球都能接收实时反弹光。",
        "cost": "GPU tracing and cache updates|缩小覆盖范围，检查动态表面和收敛。",
        "math": "Direct + Surface Cache GI|门板自发光可参与实时反弹。",
        "note": 5,
        "manual": "Surface Cache GI"
      },
      {
        "id": "bounce",
        "name": "Baked GI",
        "tab": "烘焙间接光",
        "clips": [
          "direct",
          "lightmap"
        ],
        "labels": [
          "Direct|直接光",
          "+ Baked GI|加烘焙反弹"
        ],
        "setting": "Mixed → Baked Indirect → Generate Lighting|直接光仍实时计算，静态车身烘焙间接光。",
        "gain": "Static surfaces read lightmaps.|车身和地面采样光照贴图，球仍只有直接光。",
        "cost": "Texture memory · rebake after lighting edits|门板切换使用两套独立烘焙数据。",
        "math": "Direct + lightmap irradiance|同一盏主灯，间接光最多反弹两次。",
        "note": 6,
        "manual": "Light modes"
      },
      {
        "id": "probes",
        "name": "Light Probes",
        "tab": "光探针",
        "clips": [
          "lightmap",
          "probes"
        ],
        "labels": [
          "Probes Off|球体探针关",
          "Blend Probes|球体探针开"
        ],
        "setting": "Mesh Renderer → Light Probes → Blend Probes|车身保留光照贴图，球体插值采样。",
        "gain": "Baked bounce reaches moving balls.|动态球体也能接收静态环境的间接光。",
        "cost": "Check leaks near walls and doors.|沿球的路径布点，检查穿墙漏光。",
        "math": "5 × 3 × 8 = 120 probes|移动球体插值周围探针的球谐系数。",
        "note": 12,
        "manual": "Light modes"
      }
    ]
  },
  {
    "id": "reflection",
    "term": "Cubemap",
    "title": "环境反射",
    "color": "#aebdff",
    "methods": [
      {
        "id": "cube",
        "name": "Baked · Static",
        "tab": "烘焙 · 静态物体",
        "clips": [
          "probesGlow",
          "staticCube"
        ],
        "labels": [
          "Reflections Off|关闭反射",
          "Baked · Car|车身采样"
        ],
        "setting": "Reflection Probe → Baked → Bake|固定车身和车库采样烘焙反射。",
        "gain": "A fixed environment on glossy surfaces.|看车漆和地面上的门板倒影。",
        "cost": "No runtime recapture|移动球体不会被写进烘焙贴图。",
        "math": "R = reflect(−V, N) → cubemap|沿反射方向采样环境。",
        "note": 7,
        "manual": "Reflection probe types"
      },
      {
        "id": "spheres",
        "name": "Baked · Dynamic",
        "tab": "烘焙 · 动态物体",
        "clips": [
          "staticCube",
          "bothCube"
        ],
        "labels": [
          "Car Only|仅静态场景",
          "Car + Balls|场景和动态球"
        ],
        "setting": "Mesh Renderer → Reflection Probes → Blend Probes|让球体采样同一张烘焙反射贴图。",
        "gain": "The moving ball reflects the room.|看蓝球上的门板反光随位置变化。",
        "cost": "The captured room stays fixed.|球可读取贴图，贴图里没有移动的球。",
        "math": "Box Projection · 128 × 128 × 6|启用盒投影，校正室内反射方向。",
        "note": 7,
        "manual": "Reflection probe types"
      },
      {
        "id": "refresh",
        "name": "Realtime",
        "tab": "实时反射",
        "clips": [
          "bothCube",
          "realtimeCube"
        ],
        "labels": [
          "Baked|烘焙反射",
          "Realtime|实时反射"
        ],
        "setting": "Realtime → Every Frame → No Time Slicing|车和球均接收反射，只改变捕获方式。",
        "gain": "The capture includes visible moving objects.|探针可拍到移动球体，观察车身倒影。",
        "cost": "Refresh only when visible changes matter.|每帧重拍六面，优先试按需刷新。",
        "math": "6 × 128² = 98,304 texels / update|每次更新六面，不含过滤和绘制成本。",
        "note": 7,
        "manual": "Reflection probe types"
      }
    ]
  },
  {
    "id": "final",
    "term": "Final",
    "title": "最终效果",
    "color": "var(--mint)",
    "methods": [
      {
        "id": "final",
        "name": "Optimized",
        "tab": "最终效果",
        "clips": [
          "bothCube"
        ],
        "labels": [],
        "setting": "Mixed → Baked Indirect · Soft Shadows|一盏实时直射主灯，阴影图集 1024。",
        "gain": "Lightmaps + Light Probes + baked reflections|静态场景用贴图，活动球用光探针，反射共用。",
        "cost": "No live GI cache or cubemap redraw.|保留动态阴影，反射中没有移动球体。",
        "math": "Direct + baked diffuse + baked specular|保留三扇发光门，灯光改变后重新烘焙。",
        "note": 11,
        "manual": "Reflection probe types"
      }
    ]
  }
];
