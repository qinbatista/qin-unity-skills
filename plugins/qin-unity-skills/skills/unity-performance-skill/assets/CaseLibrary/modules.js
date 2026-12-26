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
      "group:slice": [
        "切片优化",
        "Sliced"
      ],
      "option:slice": "Fixed Corners",
      "option:caps": "Fixed Ends"
    },
    "examples": {
      "slice": [
        "背包弹窗",
        "背包从三行扩到六行，只拉长边线和底色。看两个背包，四角弧度一样。上方 Unity 原例中，8 组画面逐像素一致，首层纹理从 14,080 B 减到 400 B，独立包只少了 105 B。"
      ],
      "caps": [
        "首领血条",
        "小怪和首领都剩六成血。两条血条共用一张图，两端各锁定 16 px。血条变长时，只有中间的 4 px 被拉伸。上方 Unity 原例中，贴图从 160 × 88 缩到 36 × 88，独立包少了 82 B。"
      ]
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
      ]
    ]
  },
  {
    "id": "batch",
    "title": "减少绘制调用",
    "names": {
      "module": "Draw Call Reduction",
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
    "id": "runtime",
    "title": "代码优化",
    "landing": "demos/runtime.html",
    "players": {
      "hits": "effects",
      "emit": "effects",
      "water": "effects"
    },
    "sections": [
      {
        "id": "effects",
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
      "hud": [
        "按需刷新",
        "HUD Updates"
      ],
      "pool": "Bullet Pool",
      "alloc": "List Reuse",
      "active": "Active List",
      "logs": "Log Guard",
      "group:pool": "Memory Reuse",
      "option:pool": "Object Pool",
      "option:alloc": "Result List",
      "hits": [
        "共用特效宿主",
        "VFX Host"
      ],
      "emit": "World Space",
      "water": "Splash Reuse",
      "group:hits": "Shared VFX",
      "option:hits": "Hit Events",
      "option:water": "Water Cache"
    },
    "examples": {
      "pool": [
        "连发弹丸",
        "同屏最多两发时，先备两枚。弹丸命中就归还，下一波再取。发射八波，逐发创建要 16 次，复用只要 2 次。两波重叠时，要按同时在场的弹数重新算。"
      ],
      "alloc": [
        "背包筛选",
        "玩家反复切换武器和药品分类。保留同一个结果列表，每次先清空再填入。对照第一次扩容和后续筛选，看看还有多少次分配。"
      ],
      "hits": [
        "范围攻击",
        "一次斩击同时打中三个敌人。把三处命中位置和颜色发给同一个特效宿主，移动镜头检查边缘的火花有没有消失。"
      ],
      "water": [
        "连续踏水",
        "角色连续四次踩进浅水。上一圈水花结束后再借用它的纹理和缓冲。两圈波纹同时存在时，各自保留模拟状态。"
      ]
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
      "parity": "Content Check",
      "retry": "Retry",
      "group:leases": "Release Handles",
      "option:leases": "On Close",
      "option:late": "Late Result",
      "group:bundle": "On Demand",
      "option:bundle": "Optional Map",
      "option:first-use": "First Use",
      "option:saver": "One Tier",
      "group:parity": "Validation & Retry",
      "option:parity": "Check Content",
      "option:retry": "Recover"
    },
    "examples": {
      "leases": [
        "同时召唤两只宠物",
        "两只宠物用同一份预制体。召回第一只时只释放它的实例，观察另一只是否还在，灯光是否正常。"
      ],
      "late": [
        "快速切换皮肤",
        "上一套皮肤还没加载完，玩家又点了新皮肤。旧请求返回时先核对编号，释放过期实例，别让它盖掉当前预览。"
      ],
      "bundle": [
        "打开关卡选择页",
        "列表只存地址，点进矿洞才加载地图。关卡退出后目录仍然开着，检查它有没有一直占着地图包。"
      ],
      "first-use": [
        "第一次拾取强化道具",
        "进入关卡时先不下载强化特效，第一次拾取时再取。下面的 WebGL 记录统计响应体，不能用来推算贴图内存。"
      ],
      "saver": [
        "低流量模式进关卡",
        "下载前选定一档，避免同时请求高清和低清包。下例用模拟文件大小检查请求数。"
      ],
      "parity": [
        "换成小包后检查角色动作",
        "让角色在同一帧抬手，核对贴图尺寸和动作关键帧。缺帧的小包即使传输更快也不能上线。"
      ],
      "retry": [
        "进副本时下载中断",
        "进度条走到六成断网。丢弃不完整的包，校验通过后再进关。下例按响应长度演算流量。"
      ]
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
      },
      {
        "title": "校验与重试",
        "variants": [
          [
            "parity",
            "检查内容"
          ],
          [
            "retry",
            "中断恢复"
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
      ],
      [
        "parity",
        "内容校验"
      ],
      [
        "retry",
        "失败重试"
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
    "examples": {
      "floor": [
        "关卡刚打开",
        "先看只清屏的下载量，再放入一个网格，最后换成界面。每次保持场景内容相同再对比管线，找出体积从哪一步开始增加。"
      ],
      "versions": [
        "引擎升级前后",
        "用同一个网格导出两个版本，先看首载差距。再核对依赖和编译选项，用自己的关卡复测后再决定是否升级。"
      ]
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
    "examples": {
      "network": [
        "地铁里打开游戏",
        "同一台手机、同一个包，只切换网络条件。观察下载结束和首屏出现的时间差，判断等待是不是集中在传输阶段。"
      ],
      "cache": [
        "第二次打开游戏",
        "同一个浏览器再次进游戏。区分复用的运行文件和仍需请求的玩家资料。"
      ],
      "cpu": [
        "画面出现却点不动",
        "保持网络不变，降低处理速度，再点开始游戏。分别看首屏和首次响应的时间，定位下载完成后还有多少初始化工作。"
      ]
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
