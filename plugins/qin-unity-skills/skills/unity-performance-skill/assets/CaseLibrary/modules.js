const topics = [
  {
    "id": "texture",
    "ownerApproved": true,
    "title": "素材优化",
    "names": {
      "module": "Asset Optimization",
      "texture": [
        "降低尺寸上限",
        "Max Size"
      ],
      "slice": [
        "固定四角",
        "Sliced Corners"
      ],
      "ripple": [
        "着色器替代贴图",
        "Procedural Shader"
      ],
      "atlas": "Frame Reuse",
      "gradient": [
        "平铺渐变",
        "Repeat"
      ],
      "caps": [
        "固定两端",
        "Sliced Ends"
      ],
      "blocks": "Texture Size",
      "shape": [
        "曲线地形",
        "Sprite Shape"
      ],
      "group:slice": [
        "切片优化",
        "Sliced"
      ],
      "option:slice": "Fixed Corners",
      "option:caps": "Fixed Ends"
    },
    "methodGroups": [
      {
        "title": "Sliced 切片优化",
        "variants": [
          [
            "slice",
            "固定四角"
          ],
          [
            "caps",
            "固定两端"
          ]
        ]
      }
    ],
    "items": [
      [
        "texture",
        "降低 Max Size"
      ],
      [
        "slice",
        "Sliced 固定四角"
      ],
      [
        "ripple",
        "Shader 替代贴图"
      ],
      [
        "atlas",
        "倒序复用动画帧"
      ],
      [
        "gradient",
        "Repeat 平铺渐变"
      ],
      [
        "caps",
        "Sliced 固定两端"
      ],
      [
        "blocks",
        "按块估算贴图大小"
      ],
      [
        "shape",
        "曲线地形"
      ]
    ]
  },
  {
    "id": "lighting",
    "ownerApproved": true,
    "title": "2D 光照",
    "names": {
      "module": "2D Lighting",
      "lighting-2d": "Teahouse"
    },
    "items": [
      [
        "lighting-2d",
        "茶屋"
      ]
    ]
  },
  {
    "id": "car",
    "ownerApproved": true,
    "title": "3D 光照",
    "names": {
      "module": "3D Lighting",
      "car": "Six-Wheeler"
    },
    "items": [
      [
        "car",
        "六轮车"
      ]
    ]
  },
  {
    "id": "batch",
    "ownerApproved": true,
    "title": "减少绘制调用",
    "aliases": [
      "Draw Call Reduce"
    ],
    "categories": [
      {
        "id": "ui",
        "title": "界面与图集",
        "cases": [
          "backpack",
          "masks"
        ],
        "records": {
          "canvas": "backpack",
          "sprites": "backpack"
        }
      },
      {
        "id": "scene",
        "title": "场景与相机",
        "cases": [
          "frustum",
          "occlusion",
          "cameras",
          "lod"
        ]
      },
      {
        "id": "mesh",
        "title": "网格合批",
        "cases": [
          "draws",
          "instances",
          "combine"
        ]
      },
      {
        "id": "2d",
        "title": "精灵与瓦片",
        "cases": [
          "tint",
          "sorting",
          "tiles"
        ]
      },
      {
        "id": "passes",
        "title": "渲染通道",
        "cases": [
          "passes",
          "casters",
          "blit"
        ]
      }
    ],
    "films": {
      "masks": "demos/batch/scroll.html",
      "frustum": "demos/batch/scene.html?show=frustum",
      "occlusion": "demos/batch/scene.html?show=occlusion",
      "cameras": "demos/batch/scene.html?show=cameras",
      "lod": "demos/batch/scene.html?show=lod",
      "draws": "demos/batch/mesh.html?show=draws",
      "instances": "demos/batch/mesh.html?show=instances",
      "combine": "demos/batch/mesh.html?show=combine",
      "tint": "demos/batch/sprites.html?show=tint",
      "sorting": "demos/batch/sprites.html?show=sorting",
      "tiles": "demos/batch/sprites.html?show=tiles",
      "passes": "demos/batch/passes.html?show=passes",
      "casters": "demos/batch/passes.html?show=casters",
      "blit": "demos/batch/passes.html?show=blit"
    },
    "preview": {
      "id": "backpack",
      "title": "背包图集",
      "path": "demos/batch/backpack.html"
    },
    "names": {
      "category:ui": "UI & Atlases",
      "category:scene": "Scene & Camera",
      "category:mesh": "Batching",
      "category:2d": "2D Sprites",
      "category:passes": "Passes",
      "module": "Draw Call Reduction",
      "backpack": "Sprite Atlas",
      "draws": "Static Batching",
      "frustum": "Frustum Culling",
      "occlusion": "Occlusion Culling",
      "cameras": "Camera Filtering",
      "instances": "GPU Instancing",
      "lod": "LOD",
      "group:frustum": "Visibility",
      "option:frustum": "Frustum",
      "option:occlusion": "Occlusion",
      "option:cameras": "Camera",
      "group:draws": "Batching",
      "option:draws": "Static",
      "option:instances": "Instancing",
      "canvas": [
        "画布图集",
        "Canvas Atlas"
      ],
      "sprites": "Badge Atlas",
      "tint": "Per-Sprite Tint",
      "passes": [
        "合并着色通道",
        "Merge Passes"
      ],
      "group:canvas": "UI Draws",
      "option:canvas": "Canvas Icons",
      "option:sprites": "Badges",
      "option:masks": "Mask",
      "group:tint": "2D Draws",
      "option:tint": "Tint",
      "option:sorting": "Order",
      "option:tiles": "Tilemap",
      "group:passes": "Pass Costs",
      "option:passes": "FX Pass",
      "option:casters": "Shadows",
      "option:blit": "Blit",
      "combine": "Mesh Combining",
      "option:combine": "Combine",
      "sorting": "Sprite Sorting",
      "tiles": "Tile Batching",
      "masks": "RectMask2D",
      "casters": "Shadow Casters",
      "blit": "Fullscreen Blit"
    },
    "methodGroups": [
      {
        "title": "可见性剔除",
        "variants": [
          [
            "frustum",
            "视锥"
          ],
          [
            "occlusion",
            "遮挡"
          ],
          [
            "cameras",
            "相机"
          ]
        ]
      },
      {
        "title": "网格合批",
        "variants": [
          [
            "draws",
            "静态合批"
          ],
          [
            "instances",
            "实例化"
          ],
          [
            "combine",
            "手动合并"
          ]
        ]
      },
      {
        "title": "界面绘制",
        "variants": [
          [
            "canvas",
            "画布图标"
          ],
          [
            "sprites",
            "按钮徽章"
          ],
          [
            "masks",
            "遮罩"
          ]
        ]
      },
      {
        "title": "精灵与瓦片",
        "variants": [
          [
            "tint",
            "染色"
          ],
          [
            "sorting",
            "排序"
          ],
          [
            "tiles",
            "瓦片"
          ]
        ]
      },
      {
        "title": "渲染通道",
        "variants": [
          [
            "passes",
            "合并光效"
          ],
          [
            "casters",
            "投影"
          ],
          [
            "blit",
            "全屏处理"
          ]
        ]
      }
    ],
    "items": [
      [
        "frustum",
        "视锥剔除"
      ],
      [
        "occlusion",
        "遮挡剔除"
      ],
      [
        "cameras",
        "相机过滤"
      ],
      [
        "draws",
        "静态合批"
      ],
      [
        "instances",
        "GPU 实例化"
      ],
      [
        "combine",
        "手动合并网格"
      ],
      [
        "lod",
        "细节层级"
      ],
      [
        "canvas",
        "Canvas 图集"
      ],
      [
        "sprites",
        "徽章图集"
      ],
      [
        "masks",
        "矩形裁剪"
      ],
      [
        "tint",
        "共享材质染色"
      ],
      [
        "sorting",
        "精灵排序"
      ],
      [
        "tiles",
        "瓦片合批"
      ],
      [
        "passes",
        "合并 Shader Pass"
      ],
      [
        "casters",
        "阴影投射"
      ],
      [
        "blit",
        "跳过全屏处理"
      ]
    ]
  },
  {
    "id": "runtime",
    "title": "代码优化",
    "categories": [
      {
        "id": "cpu",
        "title": "逐帧开销",
        "cases": [
          "hud",
          "active",
          "logs"
        ]
      },
      {
        "id": "memory",
        "title": "内存与 GC",
        "cases": [
          "pool",
          "alloc"
        ]
      },
      {
        "id": "vfx",
        "title": "特效资源",
        "cases": [
          "emit",
          "water"
        ],
        "records": {
          "hits": "emit"
        }
      }
    ],
    "films": {
      "hud": "demos/code/costs.html?show=hud",
      "active": "demos/code/costs.html?show=active",
      "logs": "demos/code/costs.html?show=logs",
      "pool": "demos/code/costs.html?show=pool",
      "alloc": "demos/code/costs.html?show=alloc",
      "emit": "demos/code/costs.html?show=emit",
      "water": "demos/code/costs.html?show=water"
    },
    "players": {
      "hits": "effects",
      "emit": "effects",
      "water": "effects"
    },
    "sections": [
      {
        "id": "effects",
        "page": "demos/runtime.html#effects",
        "title": "特效代码",
        "en": "Shader & VFX",
        "aliases": [
          "特效复用",
          "Effect Reuse",
          "特效复用 · Effect Reuse",
          "Shader",
          "VFX",
          "Shader 代码",
          "VFX 代码",
          "Shader 和 VFX",
          "Shader / VFX",
          "Shader & VFX Code",
          "特效优化"
        ]
      }
    ],
    "aliases": [
      "脚本与内存",
      "Scripts & Memory",
      "Scripts and memory",
      "脚本与内存 · Scripts & Memory"
    ],
    "names": {
      "module": "Code Optimization",
      "category:cpu": "Per-Frame Cost",
      "category:memory": "Memory & GC",
      "category:vfx": "Effect Assets",
      "hud": [
        "HUD 按需刷新",
        "Event-Driven HUD"
      ],
      "pool": [
        "对象池",
        "Object Pool"
      ],
      "alloc": [
        "列表复用",
        "List Reuse"
      ],
      "active": [
        "活跃列表遍历",
        "Active List"
      ],
      "logs": [
        "日志前置判断",
        "Log Guard"
      ],
      "group:pool": "Memory Reuse",
      "option:pool": "Object Pool",
      "option:alloc": "Result List",
      "hits": [
        "共用特效宿主",
        "VFX Host"
      ],
      "emit": [
        "共用粒子系统",
        "Shared Emitter"
      ],
      "water": [
        "渲染纹理复用",
        "RenderTexture Reuse"
      ],
      "group:hits": "Shared VFX",
      "option:hits": "Hit Events",
      "option:water": "Water Cache"
    },
    "methodGroups": [
      {
        "title": "内存复用",
        "variants": [
          [
            "pool",
            "弹丸池"
          ],
          [
            "alloc",
            "筛选列表"
          ]
        ]
      },
      {
        "title": "共享资源",
        "variants": [
          [
            "hits",
            "命中特效"
          ],
          [
            "water",
            "水花缓存"
          ]
        ]
      }
    ],
    "items": [
      [
        "hud",
        "按需刷新 HUD"
      ],
      [
        "pool",
        "弹丸对象池"
      ],
      [
        "alloc",
        "复用结果列表"
      ],
      [
        "active",
        "维护活跃列表"
      ],
      [
        "logs",
        "日志开关前置"
      ],
      [
        "hits",
        "共用 VFX 宿主"
      ],
      [
        "emit",
        "世界空间粒子"
      ],
      [
        "water",
        "复用水花资源"
      ]
    ]
  },
  {
    "id": "assets",
    "title": "资源加载优化",
    "aliases": [
      "资源加载",
      "资源加载 · Addressables",
      "资源加载 · Asset Loading",
      "Asset Loading",
      "Addressable",
      "delivery",
      "内容分发",
      "Content Delivery",
      "内容分发 · Content Delivery",
      "资源加载与内存",
      "Addressables Optimization"
    ],
    "names": {
      "module": "Addressables",
      "load": "Local & Remote",
      "leases": "Instance Release",
      "late": "Stale Callbacks",
      "bundle": "Lazy Loading",
      "first-use": "First Use",
      "saver": "Single Tier",
      "group:leases": "Release Handles",
      "option:leases": "On Close",
      "option:late": "Late Result",
      "group:bundle": "On Demand",
      "option:bundle": "Optional Map",
      "option:first-use": "First Use",
      "option:saver": "One Tier"
    },
    "methodGroups": [
      {
        "title": "实例释放",
        "variants": [
          [
            "leases",
            "正常关闭"
          ],
          [
            "late",
            "迟到回调"
          ]
        ]
      },
      {
        "title": "按需加载",
        "variants": [
          [
            "bundle",
            "选关加载"
          ],
          [
            "first-use",
            "首次使用"
          ],
          [
            "saver",
            "按档下载"
          ]
        ]
      }
    ],
    "items": [
      [
        "load",
        "本地与远程"
      ],
      [
        "leases",
        "独立释放实例"
      ],
      [
        "late",
        "拦截过期回调"
      ],
      [
        "bundle",
        "延后可选依赖"
      ],
      [
        "first-use",
        "首用下载"
      ],
      [
        "saver",
        "单档下载"
      ]
    ]
  },
  {
    "id": "physics",
    "title": "游戏物理",
    "aliases": [
      "Physics",
      "物理",
      "物理引擎",
      "游戏物理引擎",
      "游戏的物理引擎",
      "Physics Engine",
      "Game Physics Engine"
    ],
    "names": {
      "module": "Game Physics",
      "actors": "Body Type",
      "pickup": "Settled Drops",
      "chunk": "3D ECS Physics",
      "world": "PhysicsCore2D",
      "grid": "Swept Grid",
      "depth": "Ray Depth"
    },
    "items": [
      [
        "actors",
        "刚体类型"
      ],
      [
        "pickup",
        "落地停算"
      ],
      [
        "chunk",
        "3D 批量碰撞"
      ],
      [
        "world",
        "2D 批量碰撞"
      ],
      [
        "grid",
        "扫掠网格"
      ],
      [
        "depth",
        "射线深度"
      ]
    ]
  },
  {
    "id": "build",
    "title": "包体裁剪",
    "names": {
      "module": "Build Stripping",
      "floor": "Pipeline Cost",
      "versions": "Version Check",
      "strip": "Stripping",
      "budget": "File Budget",
      "group:floor": "Build Baseline",
      "option:floor": "Pipeline",
      "option:versions": "Unity Version"
    },
    "methodGroups": [
      {
        "title": "构建基线",
        "variants": [
          [
            "floor",
            "渲染管线"
          ],
          [
            "versions",
            "编辑器版本"
          ]
        ]
      }
    ],
    "items": [
      [
        "floor",
        "管线首载"
      ],
      [
        "versions",
        "版本对照"
      ],
      [
        "strip",
        "单项裁剪"
      ],
      [
        "budget",
        "文件预算"
      ]
    ]
  },
  {
    "id": "web",
    "title": "启动优化",
    "aliases": [
      "startup",
      "Startup Optimization",
      "启动与预加载",
      "启动加载",
      "游戏启动"
    ],
    "names": {
      "module": "Game Startup",
      "arrival": "Online Entry",
      "distribution": "Content Plan",
      "preload": "Scene Preload",
      "network": "Network Cost",
      "cpu": "Interactivity",
      "cache": "Warm Cache",
      "group:network": "WebGL Tests",
      "option:network": "Bandwidth",
      "option:cpu": "CPU Throttle",
      "option:cache": "Repeat Visit"
    },
    "methodGroups": [
      {
        "title": "网页端实测",
        "variants": [
          [
            "network",
            "网络限速"
          ],
          [
            "cpu",
            "处理器降速"
          ],
          [
            "cache",
            "回访对照"
          ]
        ]
      }
    ],
    "items": [
      [
        "arrival",
        "联网并行"
      ],
      [
        "distribution",
        "首包分发"
      ],
      [
        "preload",
        "场景预载"
      ],
      [
        "network",
        "网络与首屏"
      ],
      [
        "cpu",
        "CPU 与交互"
      ],
      [
        "cache",
        "回访缓存"
      ]
    ]
  },
  {
    "id": "frames",
    "title": "掉帧诊断",
    "aliases": [
      "帧率控制",
      "Frame Pacing",
      "帧率控制 · Frame Pacing",
      "fps-reduce",
      "fps_reduce"
    ],
    "names": {
      "module": "fps reduce",
      "triage": "Frame Trace",
      "heat": "Heat & Load",
      "tail": "Timing Spread",
      "pacing": "Sustained Overload"
    },
    "items": [
      [
        "triage",
        "掉帧排查"
      ],
      [
        "heat",
        "发热与负载"
      ],
      [
        "tail",
        "操作耗时分布"
      ],
      [
        "pacing",
        "连续过载判定"
      ]
    ]
  }
];
