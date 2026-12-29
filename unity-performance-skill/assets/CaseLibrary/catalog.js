const catalog = [
  {
    "id": "car",
    "title": "3D Lighting · 3D 光照",
    "group": "render",
    "repo": "UnityLightingSystem",
    "revision": "e059a0dbd1cbde1c7187f5e2e9b761a9d377fbd0",
    "source": "LightingBench/Results/",
    "path": "projects/car/index.html",
    "cover": "projects/car/motion/bothCube.webp",
    "mark": "光照实录",
    "shortcuts": [
      [
        "Direct Light · 直接光",
        "#study=direct"
      ],
      [
        "Realtime GI · 实时间接光",
        "#study=live"
      ],
      [
        "Baked GI · 烘焙间接光",
        "#study=bounce"
      ],
      [
        "Light Probes · 光探针",
        "#study=probes"
      ],
      [
        "Baked · Static · 烘焙 · 静态物体",
        "#study=cube"
      ],
      [
        "Baked · Dynamic · 烘焙 · 动态物体",
        "#study=spheres"
      ],
      [
        "Realtime · 实时反射",
        "#study=refresh"
      ],
      [
        "Optimized · 最终效果",
        "#study=final"
      ]
    ],
    "number": "01"
  },
  {
    "id": "lighting-2d",
    "title": "2D Lighting · 2D 光照",
    "group": "render",
    "repo": "qin-optimization-skill",
    "revision": "73554fe6ac490f7af4c7e678cf936215c5965a84",
    "source": "examples/unity-labs/lighting-2d/CommonShader/",
    "path": "../../../unity-shader-skill/assets/LightingLab/preview/index.html",
    "cover": "../../../unity-shader-skill/assets/LightingLab/preview/all-59.webp",
    "mark": "四张贴图",
    "shortcuts": [
      [
        "Base Map · 原图",
        "?case=base"
      ],
      [
        "Point Light · 点光源",
        "?case=point"
      ],
      [
        "Normal Map · 法线",
        "?case=normal"
      ],
      [
        "Mask Map · 遮罩",
        "?case=mask"
      ],
      [
        "Emission · 自发光",
        "?case=emission"
      ],
      [
        "Final · 最终效果",
        "?case=final"
      ]
    ],
    "number": "02"
  },
  {
    "id": "texture",
    "title": "降低贴图导入上限",
    "group": "art",
    "repo": "qin-optimization-skill",
    "revision": "73554fe6ac490f7af4c7e678cf936215c5965a84",
    "source": "examples/unity-labs/texture/source/",
    "path": "projects/texture/index.html",
    "cover": "projects/texture/after.png",
    "mark": "纹理对象内存",
    "number": "03"
  },
  {
    "id": "slice",
    "title": "Sliced 固定四角",
    "aliases": [
      "Sliced 固定圆角",
      "Sliced 切片优化"
    ],
    "group": "art",
    "repo": "qin-optimization-skill",
    "revision": "73554fe6ac490f7af4c7e678cf936215c5965a84",
    "source": "examples/unity-labs/slice/source/",
    "path": "projects/slice/index.html",
    "cover": "projects/slice/after.png",
    "mark": "纹理首层数据量",
    "number": "04"
  },
  {
    "id": "ripple",
    "title": "Shader 替代水波序列图",
    "group": "render",
    "repo": "qin-optimization-skill",
    "revision": "73554fe6ac490f7af4c7e678cf936215c5965a84",
    "source": "examples/unity-labs/ripple/source/",
    "path": "projects/ripple/index.html",
    "cover": "projects/ripple/after.png",
    "mark": "LZ4 材质包大小",
    "number": "05"
  },
  {
    "id": "atlas",
    "title": "倒序复用旋转帧",
    "group": "art",
    "repo": "qin-optimization-skill",
    "revision": "73554fe6ac490f7af4c7e678cf936215c5965a84",
    "source": "examples/unity-labs/atlas/source/",
    "path": "projects/atlas/index.html",
    "cover": "projects/atlas/after.png",
    "mark": "LZ4 材质包大小",
    "number": "06"
  },
  {
    "id": "gradient",
    "title": "Repeat 平铺单列渐变",
    "group": "art",
    "repo": "qin-optimization-skill",
    "revision": "73554fe6ac490f7af4c7e678cf936215c5965a84",
    "source": "examples/unity-labs/gradient/source/",
    "path": "projects/gradient/index.html",
    "cover": "projects/gradient/after.png",
    "mark": "纹理首层数据量",
    "number": "07"
  },
  {
    "id": "caps",
    "title": "Sliced 固定两端",
    "aliases": [
      "Sliced 只拉伸中段"
    ],
    "group": "art",
    "repo": "qin-optimization-skill",
    "revision": "73554fe6ac490f7af4c7e678cf936215c5965a84",
    "source": "examples/unity-labs/caps/source/",
    "path": "projects/caps/index.html",
    "cover": "projects/caps/after.png",
    "mark": "纹理首层数据量",
    "number": "08"
  },
  {
    "id": "draws",
    "aliases": [
      "渲染合批",
      "Draw Call Batching",
      "渲染合批 · Draw Call Batching"
    ],
    "title": "Draw Call",
    "group": "render",
    "repo": "qin-optimization-skill",
    "revision": "73554fe6ac490f7af4c7e678cf936215c5965a84",
    "source": "examples/unity-labs/draws/source/",
    "path": "projects/draws/index.html",
    "cover": "projects/draws/after.png",
    "mark": "每帧 Draw Call",
    "number": "09"
  },
  {
    "id": "canvas",
    "title": "UI 合批",
    "aliases": [
      "图集合批",
      "Atlas Batching",
      "图集合批 · Atlas Batching",
      "图集合批 Atlas Batching"
    ],
    "group": "render",
    "repo": "qin-optimization-skill",
    "revision": "73554fe6ac490f7af4c7e678cf936215c5965a84",
    "source": "examples/unity-labs/canvas/source/",
    "path": "projects/canvas/index.html",
    "cover": "projects/canvas/after.png",
    "mark": "每帧 Draw Call",
    "number": "10"
  },
  {
    "id": "sprites",
    "title": "UI 图集",
    "group": "render",
    "repo": "qin-optimization-skill",
    "revision": "73554fe6ac490f7af4c7e678cf936215c5965a84",
    "source": "examples/unity-labs/sprites/source/",
    "path": "projects/sprites/index.html",
    "cover": "projects/sprites/after.webp",
    "mark": "每帧 Draw Call",
    "number": "11"
  },
  {
    "id": "hud",
    "title": "弹药变化才刷新 HUD",
    "group": "runtime",
    "mark": "Unity 记录 · 演算",
    "path": "rules/hud/index.html",
    "source": "examples/performance-cases/Verification.json",
    "replay": "RuntimeCases.HudRefreshesOnChangeAndReadsCurrentValueOnReattach",
    "number": "12"
  },
  {
    "id": "pool",
    "title": "按并发上限预热弹丸",
    "group": "runtime",
    "mark": "Unity 记录 · 演算",
    "path": "rules/pool/index.html",
    "source": "examples/performance-cases/Verification.json",
    "replay": "RuntimeCases.PrewarmedProjectilesMatchRepeatedSpawnsAndRejectStaleHits",
    "number": "13"
  },
  {
    "id": "alloc",
    "title": "复用筛选列表",
    "group": "runtime",
    "mark": "Unity 记录 · 实测",
    "path": "rules/alloc/index.html",
    "source": "examples/performance-cases/Verification.json",
    "replay": "RuntimeCases.ColdGrowthAndTransientFilteringAllocateWhileWarmReusePreservesResults",
    "number": "14"
  },
  {
    "id": "active",
    "title": "只更新活跃角色",
    "group": "runtime",
    "mark": "Unity 记录 · 演算",
    "path": "rules/active/index.html",
    "source": "examples/performance-cases/Verification.json",
    "replay": "RuntimeCases.ActiveSetMatchesFullScanAcrossSpawnsAndRetirements",
    "number": "15"
  },
  {
    "id": "logs",
    "title": "先判断再拼日志",
    "group": "runtime",
    "mark": "Unity 记录 · 演算",
    "path": "rules/logs/index.html",
    "source": "examples/performance-cases/Verification.json",
    "replay": "AdjacentCostCases.DisabledDiagnosticsSkipPerActorFormattingAndEnabledLogsStillArrive",
    "number": "16"
  },
  {
    "id": "tint",
    "title": "不同颜色共用材质",
    "group": "runtime",
    "mark": "Unity 记录 · 演算",
    "path": "rules/tint/index.html",
    "source": "examples/performance-cases/Verification.json",
    "replay": "AdjacentCostCases.SharedSpriteMaterialSurvivesIndependentTintAndActorRetirement",
    "number": "17"
  },
  {
    "id": "load",
    "title": "宝物预制体复用",
    "group": "runtime",
    "mark": "Unity 记录 · 实测",
    "path": "rules/load/index.html",
    "source": "demos/assets/vault.json",
    "replay": "AddressableCases.ColdLoadAndWarmReuseHoldDependenciesThroughLastClone",
    "local": true,
    "download": "vault.json",
    "aliases": [
      "水晶矿洞的地图放本地还是远程？",
      "同一预制体，重载还是复用",
      "缓存与实例化",
      "Cache & Clone",
      "缓存与实例化 · Cache & Clone",
      "41",
      "parity",
      "内容校验",
      "Content Check",
      "候选包的内容校验",
      "检查内容",
      "Check Content",
      "校验与重试",
      "Validation & Retry",
      "43",
      "retry",
      "失败重试",
      "下载中断后能否启动",
      "中断恢复",
      "Recover"
    ],
    "number": "18"
  },
  {
    "id": "leases",
    "title": "召回宠物",
    "group": "runtime",
    "mark": "Unity 记录 · 断言",
    "path": "rules/leases/index.html",
    "source": "demos/assets/addressables.json",
    "replay": "AddressableCases.InstantiatedPeersRetainIndependentLeases",
    "local": true,
    "download": "addressables.json",
    "number": "19"
  },
  {
    "id": "late",
    "title": "切换角色皮肤",
    "group": "runtime",
    "mark": "Unity 记录 · 断言",
    "path": "rules/late/index.html",
    "source": "demos/assets/addressables.json",
    "replay": "AddressableCases.ClosedRequestReleasesLateArrivalAndMissingKeyCanRetry",
    "local": true,
    "download": "addressables.json",
    "number": "20"
  },
  {
    "id": "bundle",
    "title": "矿洞选关",
    "group": "runtime",
    "mark": "Unity 记录 · 实测",
    "path": "rules/bundle/index.html",
    "source": "demos/assets/addressables.json",
    "replay": "BuiltContentCases.LightweightCatalogLeavesOptionalBundleUnloadedThroughReentry",
    "local": true,
    "download": "addressables.json",
    "number": "21"
  },
  {
    "id": "tail",
    "title": "背包求和的耗时分布",
    "group": "runtime",
    "mark": "Unity 记录 · 实测",
    "path": "rules/tail/index.html",
    "source": "examples/performance-cases/Verification.json",
    "replay": "MeasurementCases.MatchedTicksReportTailCostAndPreserveEveryOutcome",
    "number": "22"
  },
  {
    "id": "passes",
    "title": "合并光核与光环",
    "group": "runtime",
    "mark": "Unity 记录 · 演算",
    "path": "rules/passes/index.html",
    "source": "examples/performance-cases/Verification.json",
    "replay": "RenderingCases.CombinedShaderPreservesOverlappingCuesWithFewerSubmittedDraws",
    "number": "23"
  },
  {
    "id": "hits",
    "title": "多个命中特效共用一个宿主",
    "group": "runtime",
    "mark": "Unity 记录 · 实测",
    "path": "rules/hits/index.html",
    "source": "examples/performance-cases/Verification.json",
    "replay": "RenderingCases.SharedImpactKeepsConcurrentPayloadsAtTheirHitPositions",
    "number": "24"
  },
  {
    "id": "emit",
    "title": "发射器移动后保留旧爆点",
    "group": "runtime",
    "mark": "Unity 记录 · 演算",
    "path": "rules/emit/index.html",
    "source": "examples/performance-cases/Verification.json",
    "replay": "RenderingCases.WorldSpaceEmitterPreservesOldBurstWhenHostMoves",
    "number": "25"
  },
  {
    "id": "chunk",
    "title": "3D 大量碰撞要用 ECS 吗",
    "group": "runtime",
    "mark": "Unity 记录 · 实测",
    "path": "rules/chunk/index.html",
    "source": "unity-code-skill/references/many-object-physics.md#measured-costs",
    "probe": "GamePhysics.ManyBodies3D",
    "relatedReplay": "SimulationCases.ChunkJobMatchesIndependentAndSharedTargetMovement",
    "number": "26"
  },
  {
    "id": "world",
    "title": "2D 大量碰撞选哪套求解器",
    "group": "runtime",
    "mark": "Unity 记录 · 实测",
    "path": "rules/world/index.html",
    "source": "unity-code-skill/references/many-object-physics.md#measured-costs",
    "probe": "GamePhysics.ManyBodies2D",
    "relatedReplay": "SimulationCases.ComponentAndLowLevelWorldsResolveTheirOwnContacts",
    "aliases": [
      "Physics 2D",
      "2D 批量碰撞 · Physics 2D",
      "Physics Core 2D"
    ],
    "number": "27"
  },
  {
    "id": "pickup",
    "title": "道具落稳后，哪种方式省时",
    "group": "runtime",
    "mark": "Unity 记录 · 实测",
    "path": "rules/pickup/index.html",
    "source": "unity-code-skill/assets/GamePhysics/Verification.json",
    "probe": "GamePhysics.SettledDrops",
    "relatedReplay": "SimulationCases.PickupReservationSurvivesTargetLossAndSlotReuse",
    "number": "28"
  },
  {
    "id": "depth",
    "title": "平面碰撞与深度偏移",
    "group": "runtime",
    "mark": "Unity 记录 · 断言",
    "path": "rules/depth/index.html",
    "source": "examples/performance-cases/Verification.json",
    "replay": "SimulationCases.PlanarDotsColliderRequiresMatchingDepth",
    "number": "29"
  },
  {
    "id": "actors",
    "title": "刚体该用哪种类型",
    "group": "runtime",
    "mark": "Unity 记录 · 断言",
    "path": "rules/actors/index.html",
    "source": "unity-code-skill/assets/GamePhysics/Verification.json",
    "probe": "GamePhysics.BodyRoles",
    "relatedReplay": "SimulationCases.SmallAuthoredActorsKeepIndependentPresentation",
    "number": "30"
  },
  {
    "id": "grid",
    "title": "扫掠网格筛选碰撞对",
    "group": "runtime",
    "mark": "Unity 记录 · 实测",
    "path": "rules/grid/index.html",
    "source": "examples/performance-cases/Verification.json",
    "replay": "SimulationCases.SweptGridMatchesAllPairsAcrossCellBoundaries",
    "number": "31"
  },
  {
    "id": "water",
    "title": "连续水花复用显存资源",
    "group": "runtime",
    "mark": "Unity 记录 · 实测",
    "path": "rules/water/index.html",
    "source": "examples/performance-cases/WaterReuse.json",
    "number": "32"
  },
  {
    "id": "floor",
    "title": "不同管线的首载响应体",
    "group": "deploy",
    "mark": "WebGL 实测",
    "path": "rules/floor/index.html",
    "source": "examples/webgl-floor/README.md",
    "number": "33"
  },
  {
    "id": "versions",
    "title": "单网格首载的版本对照",
    "group": "deploy",
    "mark": "WebGL 实测",
    "path": "rules/versions/index.html",
    "source": "examples/webgl-floor/README.md",
    "number": "34"
  },
  {
    "id": "strip",
    "title": "单项构建选项的下载差额",
    "group": "deploy",
    "mark": "WebGL 实测",
    "path": "rules/strip/index.html",
    "source": "examples/webgl-floor/README.md",
    "number": "35"
  },
  {
    "id": "network",
    "title": "只换网络看首屏",
    "group": "deploy",
    "mark": "WebGL 实测",
    "path": "rules/network/index.html",
    "source": "examples/webgl-delivery/README.md",
    "aliases": [
      "WebGL 首屏",
      "First Frame",
      "WebGL 首屏 · First Frame",
      "启动瓶颈",
      "Startup Cost",
      "WebGL startup"
    ],
    "number": "36"
  },
  {
    "id": "cpu",
    "title": "只降 CPU 看交互",
    "group": "deploy",
    "mark": "WebGL 实测",
    "path": "rules/cpu/index.html",
    "source": "examples/webgl-delivery/README.md",
    "number": "37"
  },
  {
    "id": "cache",
    "title": "缓存回访省了多少时间",
    "group": "deploy",
    "mark": "WebGL 实测",
    "path": "rules/webgl-cache/index.html",
    "source": "examples/webgl-delivery/README.md",
    "number": "38"
  },
  {
    "id": "first-use",
    "title": "首次使用累计下载量",
    "group": "deploy",
    "mark": "WebGL 实测",
    "path": "rules/first-use/index.html",
    "source": "examples/webgl-delivery/README.md",
    "number": "39"
  },
  {
    "id": "saver",
    "title": "只下载一个兼容档",
    "group": "deploy",
    "mark": "合成用例",
    "path": "rules/saver/index.html",
    "source": "unity-performance-skill/references/webgl-tiers.md",
    "number": "40"
  },
  {
    "id": "budget",
    "title": "总量与单文件增量",
    "group": "deploy",
    "mark": "合成用例",
    "path": "rules/budget/index.html",
    "source": "unity-performance-skill/references/webgl-size.md",
    "number": "42"
  },
  {
    "id": "blocks",
    "title": "按压缩块估算首层大小",
    "group": "deploy",
    "mark": "规则演算",
    "path": "rules/blocks/index.html",
    "source": "unity-performance-skill/references/game-saver.md",
    "number": "44"
  },
  {
    "id": "pacing",
    "title": "按帧预算判断连续过载",
    "group": "deploy",
    "mark": "规则演算",
    "path": "rules/pacing/index.html",
    "source": "unity-performance-skill/references/mobile-frame-pacing.md",
    "number": "45"
  },
  {
    "id": "frustum",
    "title": "障碍物出屏了，还要画吗？",
    "group": "render",
    "mark": "Unity 记录 · 实测",
    "path": "rules/frustum/index.html",
    "source": "demos/batch/course/records.json",
    "local": true,
    "number": "46"
  },
  {
    "id": "occlusion",
    "title": "隔墙看路障",
    "group": "render",
    "mark": "Unity 记录 · 实测",
    "path": "rules/occlusion/index.html",
    "source": "demos/batch/course/records.json",
    "local": true,
    "number": "47"
  },
  {
    "id": "cameras",
    "title": "小地图与主相机",
    "group": "render",
    "mark": "Unity 记录 · 实测",
    "path": "rules/cameras/index.html",
    "source": "demos/batch/course/records.json",
    "local": true,
    "number": "48"
  },
  {
    "id": "lod",
    "title": "六块挡板换成一块",
    "group": "render",
    "mark": "Unity 记录 · 实测",
    "path": "rules/lod/index.html",
    "source": "demos/batch/course/records.json",
    "local": true,
    "number": "49"
  },
  {
    "id": "instances",
    "title": "终点的同款路桩",
    "group": "render",
    "mark": "Unity 记录 · 实测",
    "path": "rules/instances/index.html",
    "source": "demos/batch/course/records.json",
    "local": true,
    "number": "50"
  },
  {
    "id": "combine",
    "title": "路障合到哪里为止？",
    "group": "render",
    "mark": "Unity 记录 · 实测",
    "path": "rules/combine/index.html",
    "source": "demos/batch/course/records.json",
    "local": true,
    "number": "51"
  },
  {
    "id": "sorting",
    "title": "宝石应该在路障后面",
    "group": "render",
    "mark": "Unity 记录 · 实测",
    "path": "rules/sorting/index.html",
    "source": "demos/batch/course/records.json",
    "local": true,
    "number": "52"
  },
  {
    "id": "masks",
    "title": "背包滚动时的边界",
    "group": "render",
    "mark": "Unity 记录 · 实测",
    "path": "rules/masks/index.html",
    "source": "demos/batch/course/records.json",
    "local": true,
    "number": "53"
  },
  {
    "id": "casters",
    "title": "路障出屏，影子还在吗？",
    "group": "render",
    "mark": "Unity 记录 · 实测",
    "path": "rules/casters/index.html",
    "source": "demos/batch/course/records.json",
    "local": true,
    "number": "54"
  },
  {
    "id": "blit",
    "title": "没有受击，还要画闪红吗？",
    "group": "render",
    "mark": "Unity 记录 · 实测",
    "path": "rules/blit/index.html",
    "source": "demos/batch/course/records.json",
    "local": true,
    "number": "55"
  },
  {
    "id": "tiles",
    "title": "56 块地砖需要画几次？",
    "group": "render",
    "mark": "Unity 记录 · 实测",
    "path": "rules/tiles/index.html",
    "source": "demos/batch/course/records.json",
    "local": true,
    "number": "56"
  },
  {
    "id": "arrival",
    "title": "联网进入营地",
    "group": "startup",
    "mark": "规则演算",
    "path": "rules/startup/index.html",
    "source": "unity-performance-skill/references/local-cases.md#plan-game-startup",
    "number": "57"
  },
  {
    "id": "distribution",
    "title": "只下载选中的河段",
    "group": "startup",
    "mark": "规则演算",
    "path": "rules/startup/index.html",
    "source": "unity-performance-skill/references/local-cases.md#plan-game-startup",
    "number": "58"
  },
  {
    "id": "preload",
    "title": "从营地到河谷",
    "group": "startup",
    "mark": "规则演算",
    "path": "rules/startup/index.html",
    "source": "unity-performance-skill/references/local-cases.md#plan-game-startup",
    "number": "59"
  },
  {
    "id": "triage",
    "title": "同一盘沙，为什么只有 30 帧？",
    "group": "diagnosis",
    "mark": "Unity 记录 · 实测",
    "path": "rules/triage/index.html",
    "source": "unity-testing-skill/references/fps-reduce.md#diagnose-frame-drops",
    "number": "60"
  },
  {
    "id": "heat",
    "title": "连续淘金，什么时候开始发热？",
    "group": "diagnosis",
    "mark": "Unity 记录 · 实测",
    "path": "rules/heat/index.html",
    "source": "unity-testing-skill/references/fps-reduce.md#diagnose-frame-drops",
    "number": "61"
  },
  {
    "id": "shape",
    "title": "曲线地形",
    "group": "art",
    "mark": "规则演算",
    "path": "rules/shape/index.html",
    "aliases": [
      "Sprite Shape",
      "SpriteShape",
      "精灵形状"
    ],
    "source": "unity-assets-skill/references/texture-intake.md#fit-a-repeat-to-a-path",
    "sourceOwner": "library",
    "number": "62"
  }
];
