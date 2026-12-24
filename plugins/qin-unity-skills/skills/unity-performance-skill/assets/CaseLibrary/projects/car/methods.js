// The last key in a pair identifies the recorded experiment. Its baseline comes from data.js.
const studies = [
  {
    "id": "direct",
    "title": "直接光",
    "term": "Direct Light",
    "color": "#ffd394",
    "meaning": "光从光源直接到达表面，决定亮面和投影。",
    "methods": [
      {
        "id": "paths",
        "tab": "光路对比",
        "name": "Direct + Indirect",
        "ray": "paths",
        "pair": [
          "关闭间接漫反射",
          "加回间接漫反射",
          "direct"
        ],
        "reverse": true,
        "look": "看车身和后墙。左边关掉了光照贴图、光探针和环境漫反射，仍保留镜面反射与自发光。",
        "gain": "直射勾出轮廓和投影，墙面反弹的光能给背光处补色。",
        "cost": "直射光可逐帧更新。反弹要实时算，或提前烘好并占用存储。",
        "math": "哑光表面亮度 ∝ 漫反射率 ×（直射照度 + 间接照度）",
        "meaning": "同一盏灯。黄线直接照到物体，绿线先到墙面再反弹。",
        "steps": [
          "固定相机、曝光、材质和主灯，先看直射光。",
          "本组同时切换 Lightmap、光探针和环境漫反射，保留反射与自发光。",
          "先看车身背面，再看车轮下方。要定位单项贡献，每次只改一项。"
        ]
      },
      {
        "id": "spot",
        "tab": "聚光灯",
        "name": "Spot Light",
        "ray": "spot",
        "pair": [
          "点光源",
          "聚光灯",
          "point"
        ],
        "reverse": true,
        "look": "同一灯位，比较前轮和车后墙面的受光范围。",
        "gain": "光束只打向目标，适合车灯、展台。投影只需一个视角。",
        "cost": "锥角外照不到。多盏重叠时仍要逐灯计算。",
        "math": "漫反射 ∝ 入射余弦 × 距离衰减 × 锥角衰减 × 可见度",
        "steps": [
          "Light → Type 选 Spot，先把光锥对准车身。",
          "调 Range 和 Spot Angle，先覆盖目标，再缩小多余区域。车库用 7 m 和 80°。",
          "固定机位，切换 Shadows，检查地面投影是否值得保留。"
        ]
      },
      {
        "id": "point",
        "tab": "点光源",
        "name": "Point Light",
        "ray": "point",
        "pair": [
          "聚光灯",
          "点光源",
          "point"
        ],
        "look": "同样的灯位和强度数值，留意灯后面的墙。",
        "gain": "从一点照向四周，一盏就能模拟裸灯泡。",
        "cost": "开实时阴影最多要画六个方向，耗时取决于各面的物体。",
        "math": "漫反射 ∝ 入射余弦 × 距离衰减 × 可见度",
        "steps": [
          "Light → Type 选 Point，让灯照向四周。",
          "收紧 Range，检查背面和隔墙物体是否也被照亮。",
          "对比开关阴影的 GPU 时间，在 Frame Debugger 查看实际投影面数。"
        ]
      },
      {
        "id": "sun",
        "tab": "方向光",
        "name": "Directional Light",
        "ray": "sun",
        "pair": [
          "聚光灯",
          "方向光",
          "sun"
        ],
        "look": "看车库远端。方向光这一组也调整了强度和阴影设置。",
        "gain": "光线平行，无距离衰减，适合用一盏太阳照整片户外。",
        "cost": "阴影覆盖越远，同样大小的阴影图分给近处的细节越少。",
        "math": "漫反射 ∝ max(0, N·L) × 可见度。URP 主方向光可分级投影。",
        "steps": [
          "Light → Type 选 Directional，在 Lighting → Environment 指定 Sun Source。",
          "通过旋转控制光向。在当前 URP Asset 检查主灯阴影、距离和级联。",
          "关闭补光，检查主阴影与远处切换。"
        ]
      },
      {
        "id": "area",
        "tab": "面光源",
        "name": "Area Light",
        "ray": "area",
        "slider": "发光面宽度",
        "look": "拉宽发光面，观察地面半影的宽度。",
        "gain": "大面积柔光，适合天窗和灯箱。光源越宽，半影通常越柔。",
        "cost": "这套 URP 用烘焙面光。改灯后要重烘，不能跟随移动。",
        "math": "烘焙时对发光面多点采样，累加可见部分的贡献。",
        "steps": [
          "Light → Area，Mode 选 Baked，设置发光面大小。",
          "在 Lighting Settings 启用 Baked GI，静态接收面使用有效的光照 UV。",
          "Generate Lighting 后看半影。改尺寸要重新生成。"
        ]
      },
      {
        "id": "cookie",
        "tab": "Cookie",
        "name": "Light Cookie",
        "ray": "cookie",
        "slider": "遮罩开口",
        "look": "改变遮罩开口，观察透过百叶窗的光斑。",
        "gain": "一张遮罩就能投出窗格或车灯花纹，省去对应的遮挡几何体。",
        "cost": "占用贴图和采样，不能随真实遮挡物自动变化。",
        "math": "灯光 × 遮罩。聚光灯用 2D 贴图，点光源用六面 Cubemap。",
        "steps": [
          "打开当前 URP Asset 的 Light Cookies 支持。",
          "在 Light 的 Cookie 指定纹理，Spot 用 2D 图，Point 用 Cubemap。",
          "固定强度和阴影，开关 Cookie，对比投到墙面的花纹。"
        ]
      }
    ]
  },
  {
    "id": "indirect",
    "title": "间接光",
    "term": "Indirect Light",
    "color": "#8ddeda",
    "meaning": "光先照到墙或地面，再反弹到背光处。这里看漫反射。",
    "methods": [
      {
        "id": "bounce",
        "tab": "烘焙反弹",
        "name": "Baked GI",
        "ray": "bounce",
        "pair": [
          "关闭环境与烘焙漫反射",
          "恢复间接漫反射",
          "direct"
        ],
        "reverse": true,
        "look": "比较背光面。这里只能看到贴图、探针和环境漫反射的合计贡献。",
        "gain": "暗处能接到周围表面的颜色，烘好后无需每帧追踪反弹。",
        "cost": "光照贴图和探针占内存，灯光改变后要重新烘焙。",
        "math": "墙面收到的光 × 墙面反射率，再按方向和遮挡累加到车身。",
        "steps": [
          "在 Lighting Settings 打开 Baked Global Illumination。",
          "设置参与反弹的墙面和地面为 Contribute GI，主灯选 Baked 或 Mixed。",
          "Generate Lighting 后固定曝光，对比背光面颜色。"
        ]
      },
      {
        "id": "live",
        "tab": "实时 GI",
        "name": "Surface Cache GI",
        "ray": "bounce",
        "pair": [
          "移动灯",
          "移动灯 + 实时 GI",
          "surface"
        ],
        "look": "同一移动灯轨迹的定帧。看车侧补光，时序延迟需要看连续帧。",
        "gain": "灯移动、变色后，背光面的反弹也能跟着更新。",
        "cost": "不透明表面改用缓存代替烘焙间接光，更新要占用 GPU 和内存。",
        "math": "更新受光表面缓存，再从缓存估算周围表面的反弹光。",
        "steps": [
          "用测试副本确认平台支持。关闭 Static Batching，Default Mesh Buffer Target 设为 Raw。",
          "在实际使用的 Renderer 和 Volume 添加 Surface Cache GI，用 Size 覆盖需要反弹的区域。",
          "移动或改变光源颜色，检查墙面响应、漏光和 GPU 时间。"
        ]
      },
      {
        "id": "probes",
        "tab": "光探针",
        "name": "Light Probes",
        "ray": "probes",
        "pair": [
          "车身不采样",
          "车身采样光探针",
          "probes"
        ],
        "look": "车身两边都不用 Lightmap。对照车顶和底盘的间接光。",
        "gain": "会移动的车也能接收预烘焙的明暗和色调。",
        "cost": "采样点过稀或跨墙插值会漏光。车漆倒影另用反射探针。",
        "math": "车库布置 5 × 3 × 7 个探针。车身在锚点插值附近的球谐光照。",
        "steps": [
          "在车的移动区域放置 Light Probe Group，明暗交界两侧都布点。",
          "烘焙后让车退出静态光照贴图，Renderer → Light Probes 选 Blend Probes。",
          "移动车辆穿过门口，观察 Probe Anchor 周围的漏光与跳变。"
        ]
      },
      {
        "id": "sky",
        "tab": "环境光",
        "name": "Environment Lighting",
        "ray": "sky",
        "slider": "天空亮度",
        "look": "看球体的暗部。这里只改变天空的漫反射照明。",
        "gain": "用天空给整个场景补色，室外阴影也保留层次。",
        "cost": "单一环境难以表现室内遮挡。改天空后要刷新对应的烘焙数据。",
        "math": "把天空按方向积分成漫反射光照，再按表面法线取值。",
        "steps": [
          "Lighting → Environment → Environment Lighting，设置天空或环境颜色。",
          "固定 Environment Reflections，用哑光球看天空给阴影补了多少光。",
          "修改天空后更新烘焙和反射捕获，分开核对两种结果。"
        ]
      },
      {
        "id": "emission",
        "tab": "自发光",
        "name": "Emission",
        "ray": "emission",
        "slider": "发光强度",
        "look": "假设已重新烘焙，观察灯带旁的墙面。这里没有叠加 Bloom。",
        "gain": "模型自身就能当作发光面，适合灯带或霓虹招牌。",
        "cost": "材质看起来亮，不代表邻面收到光。要核对 GI 标记、Meta Pass 和烘焙。",
        "math": "烘焙器读取自发光颜色，按距离、方向和遮挡计算邻面受光。",
        "steps": [
          "启用材质 Emission，将 Global Illumination 设为 Baked。",
          "检查 Meta Pass、Contribute GI 和邻近接收面，生成光照。",
          "关闭 Bloom 后看旁边的墙面，确认出现真实的烘焙贡献。"
        ]
      },
      {
        "id": "ao",
        "tab": "环境遮蔽",
        "name": "Ambient Occlusion",
        "ray": "ao",
        "pair": [
          "关闭 AO",
          "开启 GTAO",
          "noAO"
        ],
        "reverse": true,
        "look": "看轮胎与地面的接触处。AO 只估计遮蔽，不会发光。",
        "gain": "补出接缝、底盘和轮胎附近的接触层次。",
        "cost": "屏幕空间采样要花 GPU 时间，叠加烘焙 AO 容易过暗。",
        "math": "通过邻域深度估计半球可见比例，衰减受遮挡处的环境光。",
        "steps": [
          "先关掉已有 AO，单独检查接触处。",
          "在当前 Renderer 添加或切换环境遮蔽功能，保持曝光不变。",
          "检查车轮与墙角是否过暗，记录每帧开销。"
        ]
      }
    ]
  },
  {
    "id": "reflection",
    "title": "环境反射",
    "term": "Cubemap",
    "color": "#a5c9ff",
    "meaning": "在一点向六个方向拍下环境，车漆按反射方向查图。",
    "methods": [
      {
        "id": "cube",
        "tab": "烘焙反射",
        "name": "Baked Cubemap",
        "ray": "cube",
        "pair": [
          "仅环境回退",
          "局部烘焙反射",
          "none"
        ],
        "reverse": true,
        "look": "看车门和地面的车库倒影。去掉局部反射探针仍有环境回退。",
        "gain": "固定车库只拍一次。车或相机移动时，车漆高光仍会随视角变化。",
        "cost": "贴图占显存。后来开进来的车不会自动出现在旧倒影里。",
        "math": "R = reflect(−V, N)。按 R 查六面图，粗糙度越高用越模糊的层级。",
        "meaning": "烘焙探针拍下六个方向。Cubemap 存环境影像，Lightmap 存表面受光。",
        "steps": [
          "在车库中放置 Reflection Probe，Type 选 Baked。调整影响盒，让车在盒内。",
          "检查捕获层和 Reflection Probe Static。选定分辨率，点击探针的 Bake。",
          "确认探针纹理生成。移动车或相机看车漆，改变房间后需重新捕获。"
        ]
      },
      {
        "id": "custom",
        "tab": "指定贴图",
        "name": "Custom Cubemap",
        "ray": "cube",
        "pair": [
          "烘焙探针",
          "手动指定同一张图",
          "custom"
        ],
        "look": "两边复用同一张六面图，画面接近是预期结果。",
        "gain": "手动指定美术制作或复用的环境图，适合固定展厅。",
        "cost": "房间和光照变化后，要自己替换贴图。",
        "math": "用反射方向采样指定的 Cubemap，运行时无需重拍场景。",
        "steps": [
          "准备六面 Cubemap，核对方向、色彩空间和预过滤。",
          "Reflection Probe → Type 选 Custom，指定目标 Cubemap。",
          "固定机位与影响范围，用同一贴图对照烘焙探针。"
        ]
      },
      {
        "id": "once",
        "tab": "按需刷新",
        "name": "Via Scripting",
        "ray": "cube",
        "pair": [
          "烘焙探针",
          "启动时拍一次",
          "once"
        ],
        "look": "实测在预热前拍了一次，稳态 GPU 数字不含那次捕获成本。",
        "gain": "开门或切换场景时更新一次，其他帧复用。",
        "cost": "触发帧可能出现峰值，下次刷新前倒影保持旧内容。",
        "math": "脚本请求重拍六面 → 预过滤 → 后续帧采样现成贴图。",
        "steps": [
          "Reflection Probe → Type 选 Realtime。",
          "Refresh Mode 选 Via Scripting，在场景变化后调用 RenderProbe()。",
          "把触发帧和后续稳态帧分开计时。"
        ]
      },
      {
        "id": "each",
        "tab": "每帧刷新",
        "name": "Every Frame",
        "ray": "cube",
        "pair": [
          "烘焙探针",
          "每帧刷新六面",
          "each"
        ],
        "look": "固定车库画面相近。看每帧重拍六面给 GPU 增加了多少工作。",
        "gain": "动态物体和灯光变化可以及时进入局部倒影。",
        "cost": "每帧增加六个方向的渲染和过滤。多个探针会重复做这些工作。",
        "math": "六面各 128 × 128，共 98,304 个基础像素，另计几何、过绘和过滤。",
        "steps": [
          "Reflection Probe → Realtime → Every Frame。",
          "Time Slicing 选 No Time Slicing，和烘焙探针保持相同分辨率。",
          "观察变化能否及时进入倒影，记录整帧 GPU 时间。"
        ]
      },
      {
        "id": "sliced",
        "tab": "分帧刷新",
        "name": "Time Slicing",
        "ray": "cube",
        "pair": [
          "每帧六面",
          "分帧刷新",
          "sliced"
        ],
        "look": "同分辨率、同一探针。静帧看不出快速运动时的不同步。",
        "gain": "把捕获和过滤分摊到多帧，降低单帧峰值。",
        "cost": "各面的采集时间不同。快速运动可能在接缝处错位。",
        "math": "六个方向分批渲染，再分步过滤。整套更新需要多个帧。",
        "steps": [
          "保持 Realtime 和 Every Frame，固定分辨率与捕获范围。",
          "Time Slicing 选 Individual Faces。",
          "快速移动物体，检查接缝、更新间隔和单帧峰值。"
        ]
      },
      {
        "id": "box",
        "tab": "盒投影",
        "name": "Box Projection",
        "ray": "box",
        "pair": [
          "普通投影",
          "盒投影",
          "noBox"
        ],
        "reverse": true,
        "look": "比较车门和地板里的墙线。盒投影沿用同一张 Cubemap。",
        "gain": "在方形房间里，靠墙时倒影位置更贴近真实墙面。",
        "cost": "要多算一次求交。房间形状与盒子差异大时仍有误差。",
        "math": "反射线与房间盒求交，再用探针中心指向交点的方向查图。",
        "steps": [
          "在当前 URP Asset 启用反射探针盒投影。",
          "在 Reflection Probe 打开 Box Projection，让影响盒匹配房间。",
          "贴近墙面移动相机，看车门倒影有没有滑动。"
        ]
      }
    ]
  },
  {
    "id": "baking",
    "title": "烘焙光照",
    "term": "Baked Light",
    "color": "#ceb1ff",
    "meaning": "烘焙决定何时计算。贴图记录表面受光，探针给移动物体采样。",
    "methods": [
      {
        "id": "bake",
        "tab": "全烘焙",
        "name": "Baked · Lightmap",
        "ray": "bake",
        "pair": [
          "实时主灯",
          "主灯全烘焙",
          "static"
        ],
        "look": "看底盘投影和车漆高光。这一组把展示车也当成静物。",
        "gain": "提前算好固定灯的直射、反弹和阴影，运行时省下这盏灯的实时照明。",
        "cost": "占贴图内存。车开走会留下旧投影，这盏灯也失去实时镜面高光。",
        "math": "静物按 UV2 采样 Lightmap。移动物体用光探针接收预计算结果。",
        "meaning": "烘焙决定什么时候算。固定表面存受光结果，移动物体采样光探针。",
        "steps": [
          "Lighting Settings → Baked Global Illumination。固定灯的 Mode 选 Baked。",
          "静态表面开启 Contribute GI，Receive GI 选 Lightmaps，检查 UV2、密度和间距。",
          "点击 Generate Lighting。重开场景核对贴图和接收物体，移动对象改用光探针。"
        ]
      },
      {
        "id": "realtime",
        "tab": "实时光",
        "name": "Realtime",
        "ray": "spot",
        "pair": [
          "原灯关闭",
          "原灯开启",
          "off"
        ],
        "reverse": true,
        "look": "原顶灯偏离车身，变化很小。保留了烘焙数据和环境反射。",
        "gain": "灯和车都能移动，直射高光与实时阴影会跟着变。",
        "cost": "每帧处理受光像素和投影。开启实时灯不会自动得到实时反弹。",
        "math": "逐帧根据位置、方向、材质和遮挡计算直射光。",
        "steps": [
          "Light → Mode 选 Realtime，检查相机、质量档和当前渲染路径。",
          "先对准目标，再按需打开实时阴影。",
          "移动车或主灯，分开看实时直射、阴影和环境反射。"
        ]
      },
      {
        "id": "shadow",
        "tab": "实时阴影",
        "name": "Shadows",
        "ray": "shadow",
        "pair": [
          "无阴影",
          "软阴影",
          "bare"
        ],
        "reverse": true,
        "look": "主灯相同，查看轮胎下方和底盘的投影。",
        "gain": "让轮胎贴地，表现遮挡关系。远处的小补光可尝试关闭投影。",
        "cost": "实时投影要绘制阴影图，软阴影还要多次采样。",
        "math": "从灯看过去，比最前面的深度更远就被遮住。偏移过大会漏光。",
        "steps": [
          "固定灯位、Range 和锥角，分别试 None、Hard、Soft。",
          "在当前 URP Asset 核对阴影图集和距离。",
          "检查轮胎贴地处。微调 Bias 和 Normal Bias，兼顾条纹与漏光。"
        ]
      },
      {
        "id": "mixed",
        "tab": "混合光",
        "name": "Mixed · Baked Indirect",
        "ray": "mixed",
        "pair": [
          "实时主灯",
          "混合主灯",
          "indirect"
        ],
        "look": "主灯始终实时直射。右边把这盏灯的反弹预先烘好。",
        "gain": "车库灯位固定、车会动时，保留车漆高光和实时投影，也有烘焙回弹。",
        "cost": "仍有实时直射开销。灯光变色或熄灭后，旧的反弹光会留下。",
        "math": "实时直射与阴影 + Lightmap 或光探针提供的间接光。",
        "steps": [
          "Light → Mode 选 Mixed。在 Lighting Settings 开启 Baked GI。",
          "Mixed Lighting → Lighting Mode 选 Baked Indirect，烘焙静态表面和光探针。",
          "移动车辆检查直射高光。关灯后若回弹仍在，需重烘或改方案。"
        ]
      },
      {
        "id": "mask",
        "tab": "阴影遮罩",
        "name": "Shadowmask",
        "ray": "bake",
        "pair": [
          "烘焙间接光",
          "加入 Shadowmask",
          "mask"
        ],
        "look": "两边都有实时直射。右边把静态遮挡也存入贴图。",
        "gain": "远处建筑能保留稳定的静态投影，动态物体仍可投实时阴影。",
        "cost": "多一份遮罩数据，同一点最多四个遮罩通道。",
        "math": "采样静态遮挡通道，与实时阴影合并后调制直射光。",
        "steps": [
          "主灯选 Mixed，Lighting Settings → Lighting Mode 选 Shadowmask。",
          "在当前 Quality 档选择 Shadowmask，重新生成光照。",
          "检查遮罩通道与灯光重叠，验证远处静态投影。"
        ]
      },
      {
        "id": "distance",
        "tab": "距离混合",
        "name": "Distance Shadowmask",
        "ray": "shadow",
        "pair": [
          "Shadowmask",
          "Distance Shadowmask",
          "distance"
        ],
        "look": "同一套遮罩，近处改用实时投影。越过阴影距离时要检查过渡。",
        "gain": "近处静物和动态物体共享实时阴影，远处仍有烘焙遮挡。",
        "cost": "近处要重画静态投影，阴影距离越大，涉及的物体越多。",
        "math": "阴影距离内用实时结果，过渡区混合，远处采样静态遮罩。",
        "steps": [
          "先完成 Shadowmask 的烘焙。",
          "当前 Quality 档选择 Distance Shadowmask，核对 URP 阴影距离。",
          "跨过阴影距离，比较近处实时投影、远处遮罩和过渡。"
        ]
      }
    ]
  }
];
