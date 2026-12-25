const topics = [
  {
    "id": "texture",
    "ownerApproved": true,
    "title": "素材优化",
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
    "title": "渲染合批",
    "items": [
      [
        "draws",
        "静态合批"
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
        "tint",
        "共享材质染色"
      ],
      [
        "passes",
        "合并 Shader Pass"
      ]
    ]
  },
  {
    "id": "lighting",
    "ownerApproved": true,
    "title": "2D 光照",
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
    "items": [
      [
        "car",
        "六轮车"
      ]
    ]
  },
  {
    "id": "runtime",
    "title": "脚本与内存",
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
      ]
    ]
  },
  {
    "id": "assets",
    "title": "资源加载",
    "items": [
      [
        "load",
        "缓存与实例化"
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
      ]
    ]
  },
  {
    "id": "effects",
    "title": "特效复用",
    "items": [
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
    "id": "physics",
    "title": "角色与碰撞",
    "items": [
      [
        "chunk",
        "分块更新"
      ],
      [
        "world",
        "物理世界隔离"
      ],
      [
        "pickup",
        "拾取认领"
      ],
      [
        "depth",
        "射线深度对齐"
      ],
      [
        "actors",
        "角色独立启停"
      ],
      [
        "grid",
        "扫掠网格筛选"
      ]
    ]
  },
  {
    "id": "build",
    "title": "包体裁剪",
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
    "title": "WebGL 首屏",
    "items": [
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
    "id": "delivery",
    "title": "内容分发",
    "items": [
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
    "id": "frames",
    "title": "帧率控制",
    "items": [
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
