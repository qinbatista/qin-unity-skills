"""Select a bounded set of local comparisons from a task or observed Unity signals."""
import json
import re
import unicodedata
from pathlib import Path

import optimization_link


PACK = Path(__file__).resolve().parents[2]
PERFORMANCE = PACK / "unity-performance-skill"
GALLERY = PERFORMANCE / "assets/CaseLibrary"
CODE = PACK / "unity-code-skill/scripts"
EVIDENCE = PERFORMANCE / "references/case-evidence.md"

# Match a subject and a symptom or operation. More specific routes precede fallbacks.
TUNE = r"优化|排查|卡顿|过多|太多|耗时|开销|性能|掉帧|减少|降低|慢|复用|optimi[sz]|profil|cost|overhead|slow|expensive|stutter|reduce|too many|reuse"
WEB = r"web ?gl|浏览器|网页|h5|首屏|首包|browser|web player|first (?:view|paint)|\.wasm"
ASSETS = r"addressables?|asset ?bundles?|资源加载|资源包|异步加载|资源句柄|load asset|场景加载"
READ_TIMING = r"冷加载|热加载|缓存命中|反复加载|重复加载|冷启动|cold (?:load|read)|warm (?:load|read)|cache hit|repeated loads?"
DRAWS = r"draw ?calls?|set ?pass|渲染提交|绘制调用|绘制批次|合批|batch(?:es|ing)"
COPY = re.compile(r"翻译|本地化|术语表|写文档|\b(?:translat\w*|locali[sz]\w*|glossary|documentation)\b", re.I)
NEW_PROJECT = re.compile(
    r"新建|新游戏|(?:做|创建|搭建).{0,8}(?:游戏|场景|工程)|(?:create|make|new|build) .{0,16}(?:game|scene|project)\b", re.I)
OPT_OUT = (r"(?:请|暂时|先|明确)?(?:不要|无需|不用|禁止|别|不(?:必|需要|想|打算|希望|做)?) *(?:性能)?优化|"
           r"(?:please )?(?:do not|don['’]t) optimi[sz]e|no optimi[sz]ation")
NEGATIVE = re.compile(
    OPT_OUT + r"|不要|不用|不必|别动|别改|无需|不改|不做|保持不变|文案|显示标签|只改.{0,12}(?:文字|样式|颜色|布局)|(?<!未)解释|什么是|打开案例|"
    r"\b(?:skip(?! (?:(?:a|the) )?(?:inactive|redundant|idle|unused))|ignore|leave|do not|don['’]t|no (?:changes|performance|optimi[sz]\w*)|"
    r"explain|what is|tutorial|tooltip|copy only|show the demo)\b", re.I)
FIRST_CLICK = r"(?:首次|第一次)(?:点击|操作|点开)|first (?:tap|click|action)"
LATENCY = r"弱|慢|限速|延迟|无响应|主线程|低端|卡顿|cpu|lag|latency|delay|slow|main thread|throttl|unresponsive"
SPARKS = r"(?:拾取|捡取|收集|命中|碰撞).{0,14}(?:火花|爆发特效)|\b(?:pickup|hit|impact) (?:sparks?|bursts?)\b"
POPULATION = (r"\d{3,} *(?:[个名只枚位条辆]? *(?:同类|活跃|移动的)?(?:角色|单位|物体|对象|敌人|怪物|小怪|实体|追兵|跟随者|行人|子弹|投射物|npc)|"
              r"(?:(?:active|moving|similar|game) )?(?:actors?|characters?|agents?|enemies|entities|followers?|units?|objects?|projectiles?|bullets?|monsters?)\b)")
PACKAGE_FLOOR = (r"最小包|空包|空场景|包体基线|empty (?:scene|build|player)|"
                 r"minimum (?:web ?gl )?(?:build|package|player)|(?:build|player|package|size) floor")
DRAW_COURSE = {
    "combine": "Check the material slots and submesh count. Compare a local batch with a wide merge at the same pose.",
    "sorting": "Check texture order at a sprite intersection. Preserve the front sprite when grouping the others.",
    "masks": "Try RectMask2D on an axis-aligned rectangular uGUI viewport. Recheck scrolling, shape and hit targets.",
    "casters": "Check the shadow map and the receiver. Keep shadows that reach the camera from outside its view.",
    "blit": "Compare idle and active frames. Bypass only a neutral full-screen effect with no other copy consumers.",
    "tiles": "Compare TilemapRenderer modes and texture pages separately. Check sorting and pixel alignment.",
    "frustum": "Check renderer bounds at the visible edge. Keep simulation and collisions active.",
    "occlusion": "Separate an object outside the view from one hidden behind an opaque wall. Retest the doorway.",
    "cameras": "Check each camera and output consumer, including maps, shadows and reflections.",
    "lod": "Compare renderer and submesh submissions at matched angles, then test the transition.",
    "instances": "Compare identical visible mesh and material groups. Check group bounds and the single-item case.",
}
# Keep existing movement and reservation checks available outside the physics gallery.
SIMULATION = {
    "pickup": (r"拾取|捡取|抢道具|掉落物|争抢|收集碎片|pickup|pick up|collectible",
               r"抢|占用|重复|预约|预留|释放|丢失|销毁|复用|同时|冲突|重生|反复(?:检查|检测|判定|读取|触发|查询)|"
               r"每(?:帧|个?子步)(?:都)?(?:检查|检测|读取|查询)|reserv|claim|contest|reuse|conflict|two |lost|despawn|respawn|"
               r"repeat(?:ed(?:ly)?)? (?:collision |distance |pickup |proximity )?(?:check|read|test|quer)|every (?:physics )?(?:sub)?step"),
    "world": (r"物理|碰撞|physics|collis|dots", r"世界|隔离|查询不到|跨场景|world|isolat|cross scene"),
    "actors": (r"角色|伙伴|同伴|跟班|actors?|companions?|characters?", r"独立|互相影响|联动|共享状态|一起消失|同步消失|independent|shared state|disabl.*both|coupled"),
    "chunk": (POPULATION + r"|ecs|dots|burst (?:compiler|jobs?)|job system|海量|大量|成千|上千|几千|上万|thousands|crowd|群体|万级", r"并行|更新|移动|寻路|追踪|跟随|实体|群体|批量|分块|chunk|jobs?|actors?|movement|move|tick|follow|update|entities|simulation"),
}
SOLVER = r"物理|求解器|碰撞|刚体|physics|collis|solver|rigid ?body|contacts?"


STARTUP = ("arrival", "distribution", "preload")
RULES = {
    "texture": (r"贴图|纹理|背景图|textures?|background images?", r"导入上限|max ?size|降低尺寸|缩小尺寸|限制分辨率|优化纹理尺寸|downsiz|downsampl|import limit|reduce (?:the )?(?:texture )?(?:resolution|dimensions)"),
    "slice": (r"九宫格|四角|圆角|9 ?slice|nine ?slice|corners?", r"切片|拉伸|固定四角|四角固定|slic(?:e|ing)|stretch|fixed corners?"),
    "ripple": (r"水波|波纹|涟漪|ripples?", r"序列图|帧图|序列帧|贴图|shader|着色器|sheet|frames?|textures?"),
    "atlas": (r"动画帧|旋转帧|序列帧|动画图集|animation (?:atlas|frames?)|rotation frames?|sprite frames?", r"倒序|倒放|逆序|反向|复用|reverse|reuse|backwards?"),
    "gradient": (r"渐变|gradient", r"单列|单行|平铺|重复采样|repeat|til(?:e|ing)|single (?:row|column)"),
    "caps": (r"两端|中段|端帽|end ?caps?|fixed ends|middle (?:strip|section)", r"固定两端|两端固定|切片|拉伸|slic(?:e|ing)|stretch|fixed (?:ends|end ?caps?)"),
    "blocks": (r"贴图|纹理|texture|bc7|astc|etc2", r"压缩块|按块|压缩格式|块压缩|block compress|compression (?:blocks?|format)|(?:bc7|astc|etc2).*(?:大小|估算|bytes|size|memory)"),
    "sprites": (r"sprite ?atlas|精灵图集|图标|徽章|icons?|badges?|精灵|sprites?", DRAWS + r"|图集|打图集|atlas|散图|贴图页|texture pages"),
    "tint": (r"精灵|角色|材质|sprites?|material", r"染色|串色|变色|调色|独立颜色|材质实例|材质副本|材质克隆|tint|material (?:clon|instance)|sprite renderer\.color"),
    "passes": (r"shader|着色|法线.{0,6}pass|unlit|normals? (?:rendering|pass)|光核|光环|光晕|特效|描边|glow|\bring\b|additive", r"多遍|绘制两次|多次绘制|多通道|着色步骤|(?<!set )pass(?:es)?(?![a-z])|合并.*pass"),
    "canvas": (r"canvas|ugui|画布|界面|(?<![a-z])ui(?![a-z])", DRAWS + r"|重建|重绘|rebuild|贴图页|纹理切换|texture (?:switch|page)|build batch"),
    "frustum": (r"视锥|画(?:面)?外|屏幕外|出屏|镜头外|视野外|视口外|包围盒|没看到|看不到|看不见|看[到见]了?(?:它|物体)?才|不可见|"
                r"frustum|off ?screen|out(?:side| of) (?:the )?(?:camera|view|screen)|only (?:when )?visible|only when (?:i|you|we) can see",
                DRAWS + r"|渲染|绘制|剔除|路障|障碍物|裁剪|render|draw|cull|obstacle|bounds"),
    "occlusion": (r"遮挡剔除|被墙|墙后|隔墙|遮住|墙挡|occlusion culling|behind (?:a |the )?wall|occluded",
                  DRAWS + r"|渲染|绘制|剔除|路障|障碍物|render|draw|cull|obstacle"),
    "cameras": (r"副相机|小地图|相机(?:层|距离|裁剪)|图层过滤|裁剪距离|culling ?mask|layer ?cull|second(?:ary)? camera|mini ?map",
                DRAWS + r"|渲染|绘制|剔除|裁剪|图层|render|draw|cull|layer"),
    "lod": (r"\blod(?: ?group|s)?\b|细节层级|远景替身|多级细节",
            DRAWS + "|" + TUNE + r"|渲染|网格|层级|替身|renderer|mesh|draw|proxy"),
    "instances": (r"gpu ?实例化|实例化合批|网格实例化|gpu instancing|(?:render|draw) ?mesh ?instanced|instance(?:d)? rendering",
                  DRAWS + r"|实例化|instanc"),
    "combine": (r"合并网格|网格合并|合并模型|子网格|combine ?meshes|mesh (?:merg|combin)|merg\w* (?:static )?meshes|sub ?mesh",
                DRAWS + r"|合并|combine ?meshes|merg|mesh combining|剔除|cull|三角形|triangles"),
    "sorting": (r"精灵|sprite|sorting ?order", r"排序|穿插|顺序|交替绘制|sorting ?order|sprite sort|draw order|interleav",
                DRAWS + "|" + TUNE + r"|交替绘制|排序合并|interleav|group|breaks? batches"),
    "masks": (r"rect ?mask ?2d|模板遮罩|矩形裁剪|(?:ugui|ui|画布|界面|背包|滚动|scroll|canvas).{0,22}(?:遮罩|蒙版|mask|裁剪|stencil)",
              DRAWS + r"|rect ?mask ?2d|模板|裁剪|矩形|绘制|多画|stencil|clip|rectang|extra draws?|优化|optimi[sz]"),
    "casters": (r"投射阴影|阴影投射|实时阴影|阴影贴图|投影开销|关.{0,5}投影|画外.{0,9}影子|shadow ?(?:cast|map|pass)|cast shadows?|real ?time shadows?",
                DRAWS + "|" + TUNE + r"|投影|关掉|关闭|禁用|剔除|shadow ?caster|cull|disabl|turn off|off ?screen"),
    "blit": (r"\bblit\b|全屏(?:拷贝|复制|后处理|通道|效果)|full ?screen (?:copy|pass|effect)|post ?process",
             DRAWS + "|" + TUNE + r"|冗余|跳过|多余|重复|空闲|拷贝|受击|零强度|无效|skip|bypass|redundant|idle|copy"),
    "tiles": (r"tile ?map|瓦片地图|瓦片合批|地砖|瓦片渲染",
              DRAWS + r"|图集|分块|逐格|贴图页|合图|atlas|individual|chunk|texture page"),
    "draws": (DRAWS + r"|静态物体|静态网格|static (?:mesh|geometry)", TUNE + r"|静态|合批|同材质|合并|批次|static|draw ?calls?|set ?pass|batches|batching"),
    "hud": (r"hud|血条|血量|弹药|金币|计分板|ammo|health bar|score|生命值", r"每帧|刷新|重写|脏标记|重复|更新|轮询|refresh|per frame|every frame|poll|dirty|update|write"),
    "pool": (SPARKS + r"|弹丸|子弹|投射物|对象池|怪物|bullet|projectile|object pool|prefab|instantiate", r"频繁|回收|销毁|预热|对象池|弹池|实例化|destroy|spawn|pool|prewarm|instantiate"),
    "alloc": (r"(?<![a-z])gc(?![a-z])|垃圾回收|内存分配|分配内存|allocat|non ?alloc|临时列表|new list|临时数组|数组.{0,8}分配|分配.{0,8}数组|temporary (?:list|array)", TUNE + r"|每帧|每次|分配|回收|复用|抖动|alloc|spike|per frame|every frame|temporary|new list"),
    "active": (r"敌人|怪物|单位|实体|对象|角色|活跃|存活|隐藏的?(?:碎片|拾取物)|hidden (?:shards?|collectibles?)\b|npc|actor|enem|entities|inactive|active set|units?\b",
               r"全量|全表|遍历|扫描|无效更新|每帧循环|活跃集|(?:优化|精简)(?:每帧)?活跃列表|隐藏的?(?:碎片|拾取物).{0,12}更新|"
               r"hidden (?:shards?|collectibles?).{0,24}updat|scan|iterate|loop|update all|active set|every frame"),
    "logs": (r"日志|调试输出|debug\.? ?log|logging|(?<![a-z])logs?(?![a-z])|diagnostics?", TUNE + r"|关闭|关掉|禁用|拼接|格式化|插值|字符串|分配|format|disabl|concat|interpolat|strings?|alloc"),
    "late": (ASSETS + r"|请求|异步|request|async|loading", r"过期|迟到|晚到|晚回|旧请求|关闭.*(?:返回|回调)|取消|失效|乱序|迟来的|late |stale|cancel|after (?:closing|close|despawn)|out of order"),
    "leases": (ASSETS + r"|句柄|handles?|release instance", r"引用计数|释放|销毁|卸载|所有权|租约|共用|共享|release|ownership|leases?|reference count|unload|destroy"),
    "bundle": (ASSETS + r"|依赖包|依赖项|启动包|catalog", r"依赖|可选|连带|冗余|拆包|分包|按需|dependencies|dependency|optional|unneeded|hard reference"),
    "load": (ASSETS, TUNE + r"|重复|反复|缓存|冷|热|多次|常驻|cache|cold|warm|repeat"),
    "water": (r"流体|水花|水面|液体|fluid|splash|water", TUNE + r"|求解器|反复|重用|重复|缓冲|solver|buffer|repeated|recast"),
    "emit": (r"粒子|发射器|particles?|emitter", r"跟随|跟着|带走|拖走|移动|错位|残留|世界|爆发|重发|发射|拖尾|world|move|burst|follow|local space|simulation space"),
    "hits": (r"命中特效|打击特效|受击特效|爆炸|vfx|impact|hit effect", TUNE + r"|多点|命中|并发|共享|实例|同时|重叠|位置|宿主|concurrent|shared|impact|simultaneous|overlap|host"),
    "pickup": (r"拾取|捡取|道具|金币|掉落物|掉到地上|pickup|pick up|collectible|drops?|loot|coins?",
               r"落[地稳]|掉到地上|休眠|停算|停[止用]模拟|关[闭掉].{0,5}物理|模拟|距离拾取|触发器|simulated|settle|sleep|land(?:ed|ing)?\b|(?:disable|stop|turn off) (?:physics|simulation)"),
    "actors": (r"刚体|物体|墙[壁体面]?|平台|碰撞体|物理|rigid ?bod|platform|walls?|collider|body ?type|physics",
               r"静态|动态|固定不动|运动学|受力|升降|刚体类型|脚本驱动|static\b|dynamic\b|kinematic|body ?type"),
    "chunk": (r"3 ?d|三维|\becs\b|\bdots\b", SOLVER),
    "world": (r"2 ?d|二维", SOLVER),
    "depth": (r"射线|碰撞|平面|ray ?cast|collider|planar", r"深度|z ?轴|z ?值|不命中|穿过|打不中|检测不到|漏检|depth|miss|z (?:axis|offset|plane)|wrong plane"),
    "grid": (r"碰撞|弹幕|子弹|投射物|collis|broad ?phase|projectile|swept grid", r"网格|漏碰|穿透|高速|两两|穿模|格子|宽相|粗筛|broad ?phase|grid|tunnel|swept|all pairs|quadratic|fast moving"),
    "floor": (WEB, PACKAGE_FLOOR + r"|包体|首包(?:大小|偏大|过大|太大)|基线|基础包|构建大小|体积|渲染管线|urp|内置管线|减包|瘦身|包太大|build size|baseline|floor|binary size|bundle size|shrink|built in|download size"),
    "versions": (WEB, r"编辑器|版本|升级|降级|切换版本|editor|version|upgrad|downgrad|unity [56]\d*\."),
    "strip": (WEB + r"|il2cpp|wasm|构建|包体", r"裁剪|剥离|裁切|变体|裁掉|代码剥离|代码优化|code optimi[sz]ation|disk ?size ?max ?lto|stripp?ing|strip\b|variants?|managed linker"),
    "budget": (WEB + r"|wasm|包体|压缩包|gzip", r"预算|(?:wasm|data\.gz|framework\.js)(?:\.gz)? *(?:文件|包体)? *的? *(?:增长|增量|变大|growth|grew)|(?<!导入)上限|超限|限额|限制|限到|以内|budget|exceed|size limit|headroom|under \d"),
    "retry": (WEB + r"|下载|断网|download|connection", r"断网|断线|中断|重试|截断|不完整|续传|重连|断点|retry|retries|interrupt|resume|truncat|disconnect|partial|corrupt"),
    "parity": (WEB + r"|压缩|瘦身|减包|压缩包|包体|compression|smaller build", r"一致|内容|缺失|缺图|缺少|丢失|丢图|完整性|画面变化|parity|missing|content|lost|identical"),
    "saver": (r"流量|流模式|节流|省流|低清包|资源档|下载.{0,12}画质档|画质档.{0,12}下载|双档|弱网包|data sav|save data|saver|quality tiers?|low bandwidth|下载两份|both tiers", r"节省|省流|节流|选择|下载|档|资源|开关|data sav|save data|tier|download|bandwidth"),
    "first-use": (WEB + r"|资源下载|首用|初次使用|第一次使用|first use|下载|download|fetch",
                  r"首次使用|第一次使用|按需|延迟下载|懒加载|首用|延后|首次进入(?!游戏)|首次下载|资源下载|外部资源|first use|on demand|lazy load|defer|external assets"),
    "arrival": (r"联网.{0,6}(?:进入|启动|进场|并行|登录)|(?:进入游戏|启动|进游戏|进场).{0,10}(?:登录|联网|并行|存档|初始化|同步)|"
                r"(?:淘金热|gold panner).{0,10}(?:启动|入场|进游戏|startup|login)|(?:online|parallel) (?:login|entry|startup)|"
                r"(?:startup|login).{0,14}(?:parallel|sync|auth)|(?:android|ios|手机|移动端|游戏).{0,5}冷?启动(?:慢|优化|耗时)",),
    "distribution": (r"(?:启动|进游戏|首次进入|进场|首包).{0,12}(?:分发|增量|补包|资源下载)|"
                     r"(?:startup|launch|initial).{0,12}(?:delivery|distribution|content download)",),
    "preload": (r"场景.{0,6}(?:预载|预加载)|(?:预加载|预载).{0,6}场景|选河.{0,6}预取|"
                r"(?:scene|level) pre(?:load|fetch)|pre(?:load|fetch)(?:ing)? (?:the |a |next )*(?:scene|level)",),
    "cache": (WEB + r"|http|重新加载|热启动", r"缓存|回访(?:流量|重下|慢|耗时)|二次|第二次|重载|刷新|再次打开|重进|重复下载|cache|warm|reload|repeat visit|revisit|second (?:visit|load)"),
    "cpu": (WEB + r"|弱机|低端机|低配机|cpu 限速|cpu thrott", r"点击|交互|按键|键盘|cpu|输入(?:延迟|卡顿|慢)|无响应|主线程|操作延迟|tap|click|interaction|input (?:lag|latency|delay)|keyboard|key ?press|main thread", LATENCY),
    "network": (WEB + r"|弱网|慢网|3g|4g|low bandwidth|slow network", r"弱网|慢网|首屏|(?:第一次|首次)(?:看到游戏(?:画面)?|进入游戏|打开(?:游戏)?).{0,5}(?:多久|耗时|慢)|网络|加载慢|网速|白屏|启动慢|3g|4g|wi ?fi|network|first (?:view|paint|screen|load|visit)|cold (?:load|start|visit)|slow (?:start|load)|loading time"),
    "heat": (r"发热|过热|升温|烫手|热状态|overheat|thermal|heats? up",
             r"排查|案例|淘金热|沙粒|降温|玩久|越玩|gold panner|after .{0,8}minutes|heat diagnosis|overheat"),
    "pacing": (
        r"帧率|帧时间|帧预算|慢帧|限帧|锁帧|降帧|掉帧|发热|过热|帧节奏|稳帧|fps|frame ?(?:pacing|rate|budget|cap(?:s|ped|ping)?\b)|thermal",
        r"过载|负载|发热|降频|过热|温度|降帧|帧节奏|稳帧|不稳|目标|锁帧|限帧|自适应|持续|连续|跌|降[档挡]|省电|节电|低电量|功耗|帧预算|"
        r"归属|接管|谁(?:来)?(?:设|写|控制)|(?:检查|核查|验证|优化)(?:手机|移动)?帧率策略|"
        r"pacing|thermal|target|sustained|overload|throttl|cap(?:s|ped|ping)?\b|adaptive|(?:low|save) power|power (?:sav|consumption)|"
        r"battery sav|frame budget|who (?:owns|sets|writes|controls)|frame rate (?:owner|policy)"),
    "tail": (
        r"p(?:95|99)|慢帧|长帧|尾延迟|帧耗时|卡顿|(?:偶发|偶尔|突然)(?:掉帧|卡一下)|帧时间|耗时分布|最慢的?(?:一?帧|耗时|样本)|"
        r"frame time|slow frames?|spikes?|stutter|hitch|percentile|jank|worst frames?\b|(?:scan|frame|tick) latency distribution",
        r"p(?:95|99)|慢帧|长帧|尾延迟|偶发|偶尔|抖动|尖峰|帧耗时|帧时间|慢样本|突然|掉帧|卡一下|耗时分布|最慢|"
        r"frame time|slow frames?|spikes?|stutter|hitch|percentile|jank|worst frame|latency distribution"),
}


# Diagnose loss of cadence before considering a change to a frame-rate policy.
FPS_REDUCE = re.compile(
    r"(?<![a-z])fps ?reduce(?![a-z])|掉帧|丢帧|卡帧|越玩越卡|越来越卡|帧率(?:骤降|下降|下滑|突然变低)|"
    r"内存(?:泄[漏露]|(?:持续|一直|逐渐)?(?:增长|上涨)|只增不减|不释放|不回落|越[来用]越[高大多])|游戏(?:玩久了|运行一段时间).{0,8}卡|"
    r"(?<![a-z])gc[. ]collect(?:incremental)?(?![a-z])|(?:gc|垃圾回收).{0,10}(?:停顿|卡顿|卡一下|尖峰|抖动)|卡顿.{0,10}(?:gc|垃圾回收)|"
    r"\b(?:memory leaks?|memory (?:keeps )?(?:growing|growth|creeps up)|retained memory|"
    r"(?:fps|frame rate) (?:is )?(?:drops?|dips?|falls?|declines?|dropping|falling|decreasing)|dropped frames?|frame drops?|"
    r"gc(?:[. ]alloc)? (?:pauses?|stalls?|spikes?|hitch(?:es)?|stutter)|garbage collection pauses?|stutters?|hitch(?:es)?)\b"
)


# Each alternative still needs both an object and evidence of the specific operation.
ALTERNATIVES = {
    "pickup": (r"rigid ?body ?2d", r"\bsimulated\b"),
    "actors": (r"\bstatic\b", r"\bdynamic\b"),
    "chunk": (r"大量|大面积|上千|上万|成千|很多|mass|many|thousands", r"碰撞|collis"),
    "texture": (r"素材|大图|贴图|纹理|精灵|背景图|立绘|\b(?:textures?|sprites?|background images?|art assets?)\b",
                r"(?:素材|贴图|纹理)(?:的)?(?:大小|尺寸)优化|(?:优化|检查|审查|排查).{0,8}(?:素材|贴图|纹理)(?:的)?(?:大小|尺寸)|"
                r"(?:素材|贴图|纹理|精灵)(?:的)?(?:太大|太小|过大|过小|大小不一)|"
                r"太清晰|不清晰|清晰度|发糊|(?:放大|近看|很|变得|太)模糊|像素密度|过度采样|实际显示大小|屏占尺寸|"
                r"\b(?:oversized|undersized|blurry|pixelated|texel density|over ?resolved|under ?resolved|"
                r"peak (?:display|draw) size|(?:texture|sprite) (?:sizing|sharpness|size optimi[sz]ation))\b"),
    "load": (r"音效|audio ?clips?|sound effects?", r"建表|创建|重建|生成|(?<!已)加载|缓存|creat|build|generat|synthesi[sz]|load(?:ing)?\b|cach",
             r"重复|反复|缓存|重开|重进|每次|复用|restart|rebuild|repeat|recreate|reuse|re entry|every (?:launch|load)"),
    "first-use": (FIRST_CLICK + r"|(?:首次|第一次)触发|first (?:trigger|activation)", r"下载|流量|请求|传输|download|fetch|transfer|request|bytes"),
}


def sheet_margins(part):
    """An unused border calls for a consumer trace before choosing a numbered comparison."""
    return (re.search(r"图集|精灵表|精灵图|序列帧|atlas|sprite ?sheet", part, re.I)
            and re.search(r"透明(?:的)?(?:空白|边|留白|区域)|空白透明|透明像素|transparent (?:padding|margins?|borders?|space)", part, re.I))


def game_signals(part):
    matches = [key for key, signals in RULES.items() if all(re.search(s, part) for s in signals)]
    if any(key in matches for key in STARTUP) and not re.search(r"web ?gl|h5|browser|网页|浏览器", part):
        matches = [k for k in matches if k not in ("network", "first-use")]
    if "heat" in matches and "pacing" in matches and not re.search(r"策略|自适应|policy|adaptive", part):
        matches.remove("pacing")
    if FPS_REDUCE.search(part):
        # Generic GC symptoms do not identify a reusable list as the offending caller.
        if "alloc" in matches and not re.search(r"列表|数组|分配|alloc|lists?|arrays?", part):
            matches.remove("alloc")
        # A sustained symptom alone does not request frame policy installation.
        if "pacing" in matches and not re.search(
                r"帧率策略|帧预算|帧节奏|发热|过热|节电|省电|温度|过载|锁帧|目标帧率|降[档挡]|功耗|"
                r"thermal|pacing|policy|frame budget|overload|throttl|power|frame cap|target fps", part):
            matches.remove("pacing")
        # A game trace comes first. The inventory fixture is only a secondary example.
        if "tail" in matches:
            matches.remove("tail")
        matches.insert(0, "frames")
    for key, signals in ALTERNATIVES.items():
        if key not in matches and all(re.search(s, part) for s in signals):
            matches.append(key)

    # A dimension on a specific lifecycle or query request is context, not a solver migration.
    if {"actors", "pickup", "depth", "grid"}.intersection(matches) and not re.search(
            r"求解器|批量|大面积|大量|ecs|solver|thousands|mass|many|physics ?core", part):
        matches = [key for key in matches if key not in ("chunk", "world")]
    if "chunk" in matches and not re.search(r"[23] ?d|[二三]维|\becs\b|\bdots\b", part):
        matches.append("world")
    if "world" in matches and "chunk" in matches and re.search(r"2 ?d|二维", part) and not re.search(r"3 ?d|三维", part):
        matches.remove("chunk")
    if not {"chunk", "world", "actors", "pickup"}.intersection(matches):
        for key, signals in SIMULATION.items():
            if all(re.search(s, part) for s in signals):
                matches.append("simulation:" + key)

    if "sprites" in matches and sheet_margins(part) and not re.search(DRAWS, part):
        matches.remove("sprites")

    # A concrete source of render work takes priority over a generic batching hint.
    if "masks" in matches and "canvas" in matches and not re.search(r"图集|纹理切换|atlas|texture switch", part):
        matches.remove("canvas")
    if "tiles" in matches and "sprites" in matches and not re.search(r"徽章|图标|badge|icon", part):
        matches.remove("sprites")
    if "casters" in matches and "frustum" in matches and not re.search(r"视锥|包围盒|frustum|bounds", part):
        matches.remove("frustum")
    if set(matches).intersection(DRAW_COURSE):
        matches = [key for key in matches if key not in {"draws", "sprites"} or
                   (key == "sprites" and re.search(r"图集|atlas", part)) or
                   (key == "draws" and re.search(r"静态合批|static batching", part))]

    # Existing shared textures need a material and submission check before another atlas.
    if (re.search(r"精灵|sprites?", part) and re.search(DRAWS + r"|重复提交|\bbatch\b", part)
            and re.search(r"共[用享]|同一[张份]?|(?<!不)同(?=材质|贴图|纹理)|相同|\b(?:shared|same)\b", part)
            and re.search(r"材质|纹理|贴图|material|texture", part)
            and not re.search(r"图集|atlas|图标|徽章|icons?|badges?", part)
            and not {"canvas", "passes", *DRAW_COURSE}.intersection(matches)):
        matches = [key for key in matches if key != "sprites"]
        if "tint" not in matches:
            matches.append("tint")

    # Separate frequent construction from repeated writes to a live effect.
    if re.search(SPARKS + r"|声[呐纳](?:脉冲|闪光|特效|灯光)|sonar (?:pulse|flash|light|effect)", part):
        if "simulation:pickup" in matches and not re.search(r"抢|占用|拾取物|道具|预留|争用|冲突|重生|reserv|claim|contest|respawn", part):
            matches.remove("simulation:pickup")
        if "pool" in matches and not re.search(r"弹丸|子弹|投射物|怪物|实例化|销毁|预热|bullet|projectile|prefab|instantiate|destroy|prewarm|spawn", part):
            matches.remove("pool")
        rewriting = re.search(r"(?:空闲|重复|反复|冗余).{0,6}(?:计算|写入|写属性|重设|重置|更新)|"
                              r"(?:idle|redundant|repeat\w*) (?:light )?(?:updates?|writes?|reset)", part)
        lighting = re.search(r"光照|灯光|点光|light ?2d|lighting", part)
        if "hits" not in matches and (rewriting or ("pool" not in matches and not lighting and re.search(TUNE, part))):
            matches.append("hits")
    return matches


def general_review(brief):
    """Offer a baseline for whole-game requests without choosing a cause."""
    text = brief.casefold().strip()
    if NEW_PROJECT.search(text) or NEGATIVE.search(text) or COPY.search(text):
        return False
    if re.search(r"光照|灯光|场景|界面|文案|菜单|翻译|素材|图片|打包|物理|图标|"
                 r"\b(?:ui|menus?|assets?|art|physics|lighting|scene|level|build|2d|3d)\b", text):
        return False
    return bool(re.search(r"游戏|项目|工程|整体性能|\b(?:game|project|performance)\b", text)
                and re.search(r"优化|排查|检查|分析|诊断|瓶颈|卡顿|掉帧|\b(?:optimi[sz]e|profile|investigate|improve|diagnose)\b", text))


def path_reuse(brief):
    """Recognize a world strip, including a spoken name only with geometric context."""
    text = unicodedata.normalize("NFKC", brief).casefold()
    if COPY.search(text):
        return False
    terrain = r"地形|地面|坡道|山坡|草沿|藤蔓|树根|绳索|围栏|河岸|道路|路面|长条图|长贴图|地砖|\b(?:terrain|ground|slopes?|paths?|roads?|vines?|roots?|ropes?|banks?|fences?|sprite strips?)\b"
    bend = r"弯曲|拐弯|曲线|样条|沿路径|\b(?:bend\w*|curv\w*|spline\w*)\b"
    extend = r"平铺|重复|复用|拉长|拉伸|延长|铺开|拼接|\b(?:repeat\w*|tiling|tiled?|stretch\w*|extend\w*|reus\w*)\b"
    for clause in re.split(r"[。!?！？;；\n]|\bbut\b|但是|改为", text):
        if NEW_PROJECT.search(clause) or NEGATIVE.search(clause):
            continue
        if re.search(r"\b(?:excel|csv|google sheets?|workbook)\b|电子表格|工作表", clause):
            continue
        if re.search(r"优化(?:一下)?(?:整个|所有|全部|游戏|场景|2d|的|\s)*素材(?!加载|下载|打包)|(?:游戏|场景|2d)(?:的)?素材优化|"
                     r"\boptimi[sz]e (?:all |the )?(?:2d |game |scene |world )+(?:assets|art|sprites)\b", clause):
            return True
        if re.search(r"(?<![a-z])sprite[ _-]*shape(?:controller|renderer)?(?![a-z])|精灵形状", clause):
            return True
        if re.search(terrain, clause) and re.search(bend + "|" + extend, clause) and not re.search(
                r"寻路|文件路径|\b(?:file paths?|pathfinding|routing|root motion)\b", clause):
            return True
        if (re.search(r"精灵|素材|贴图|长图|sprite|spreadsheet|texture", clause)
                and re.search(bend, clause) and re.search(extend, clause)):
            return True
    return False


def select(brief):
    text = unicodedata.normalize("NFKC", brief)
    text = re.sub(r"(?<=[a-z])(?=[A-Z])", " ", text).casefold()
    text = re.sub(r"[ \t‐‑–_-]+", " ", text)
    text = re.sub(r"(?<=\d),(?=\d{3}(?:\D|$))", "", text)
    found = []
    for part in re.split(r"[。!?！？;\n]|(?<!\d)\.(?=\s|$)|\b(?:but|instead)\b|但是|改为", text):
        if NEW_PROJECT.search(part):
            continue
        clauses = re.split(r"[,，]|\b(?:and|while) (?=(?:do not|don['’]t|skip|ignore|leave)\b)", part)
        if any(re.fullmatch(OPT_OUT, c.strip()) for c in clauses):
            continue
        part = " ".join(c.split("without ")[0] for c in clauses if not NEGATIVE.search(c))
        matches = game_signals(part)
        # Drop broad hints only when the same work already has a more specific trial.
        if "draws" in matches and "actors" in matches and not re.search(DRAWS + r"|同材质|批次|渲染|render", part):
            matches.remove("draws")
        if "draws" in matches and set(matches).intersection({"canvas", "sprites", "passes", "tint"}):
            matches.remove("draws")
        if ("load" in matches and set(matches).intersection({"bundle", "leases", "late"})
                and not re.search(READ_TIMING, part)):
            matches.remove("load")
        if ("floor" in matches and set(matches).intersection({"versions", "strip", "budget", "parity"})
                and not re.search(PACKAGE_FLOOR, part)):
            matches.remove("floor")
        if "simulation:actors" in matches and "tint" in matches and not re.search(r"启停|禁用|退场|状态|disabl|retire|state", part):
            matches.remove("simulation:actors")
        for key in matches:
            if key not in found:
                found.append(key)
    # A broad device review can name the provider and the goal in separate sentences.
    lifecycle = ["load", "leases", "late", "bundle"]
    if set(found) == set(lifecycle):
        return lifecycle
    if (found in ([], ["load"]) and re.search(r"addressables?", text)
            and re.search(r"加载|load(?:ing)?", text) and re.search(TUNE, text)
            and re.search(r"真机|实机|on (?:a )?device|physical device|real device", text)
            and not re.search(READ_TIMING + r"|卡顿|耗时|慢|cold|warm|slow|latency", text)
            and not (NEW_PROJECT.search(text) or COPY.search(text) or NEGATIVE.search(text))):
        return lifecycle
    # A complete build review compares the minimum, editor, stripping and budget together.
    if set(found[:4]) == {"floor", "versions", "strip", "budget"} and re.search(PACKAGE_FLOOR, text):
        return found[:4]
    return found[:3]


# The installed topic reader owns heading lookup. The examples supply the test method names.
GUIDES = {
    "texture": "case-evidence.md#asset-optimization",
    "batch": "draw-calls.md#run-the-urp-replay",
    "sprites": "draw-calls.md#optimize-sprite-atlases",
    "tint": "simulation-and-effects.md#reduce-shader-and-vfx-cost",
    "passes": "simulation-and-effects.md#reduce-shader-and-vfx-cost",
    "runtime": "runtime-code.md#frame-work-and-managed-allocations",
    "pool": "runtime-code.md#spawn-and-retire",
    "assets": "local-cases.md#check-addressables-in-a-player",
    "hits": "simulation-and-effects.md#reuse-an-impact-effect",
    "emit": "simulation-and-effects.md#reuse-an-impact-effect",
    "water": "fluid-mixer.md#verify-resource-reuse-across-casts",
    "physics": "simulation-and-effects.md#choose-a-collision-model",
    "chunk": "many-object-physics.md#3d-unity-physics",
    "world": "many-object-physics.md#2d-physicscore2d",
    "actors": "many-object-physics.md#body-types",
    "pickup": "many-object-physics.md#settled-drops",
    "build": "webgl-size.md#measure-each-change",
    "floor": "webgl-size.md#measure-a-webgl-player-floor",
    **dict.fromkeys(STARTUP, "local-cases.md#plan-game-startup"),
    "web": "webgl-validation.md#match-network-and-cpu-independently",
    "retry": "webgl-validation.md#run-the-shared-checks",
    "first-use": "webgl-size.md#verify-first-use",
    "saver": "webgl-tiers.md#use-the-installed-webgl-planner",
    "parity": "webgl-size.md#preserve-game-content",
    "frames": "fps-reduce.md#diagnose-frame-drops",
    "pacing": "mobile-frame-pacing.md#verify-the-receiving-game",
}


def trial(item, group):
    key = item["id"]
    if key in STARTUP:
        return f'"{PERFORMANCE}/scripts/startup_trace.py" "<evidence>/startup.json"'

    if key in ("heat", "triage"):
        return f'"{PACK}/unity-testing-skill/scripts/fps_reduce.py" "<run>/frames.csv" --fps "<effective-fps>"'
    if group == "texture":
        review = PACK / "unity-game-assets-list-skill/scripts/review_usage.py"
        return f'"{review}" --project "<game>" --all-images --target "<platform>"'
    tools = PERFORMANCE / "scripts"
    if key in DRAW_COURSE:
        return f'"{tools / "replay_visibility.py"}" --run "<tagged-run>"'
    if "probe" in item:
        extra = " --case drop-cost" if key == "pickup" else ""
        return f'"{CODE / "replay_game_physics.py"}" --case {key}{extra} --editor "<Editor>" --work "<run>/{key}"'
    if "replay" in item:
        method = item["replay"]
        if not re.fullmatch(r"\w+\.\w+", method):
            raise ValueError(f"Missing Unity replay for {key}")
        return f'"{tools / "replay_cases.py"}" --case {method} --editor "<Editor>" --work "<run>/{key}"'
    if key in ("draws", "canvas"):
        return f'"{tools}/draw_calls.py" "<run>/review/<id>" --assets "Game=<project>/Assets"'
    if key == "sprites":
        return f'"{tools}/atlas_check.py" --current "<a1>" "<a2>" "<a3>" --candidate "<b1>" "<b2>" "<b3>"'
    if key == "water":
        return f'"{PACK}/unity-effects-skill/scripts/replay_fluids.py" --editor "<Editor>" --case reuse --work "<run>/water-reuse"'
    if group == "build":
        budget = ' --budget-bytes "<cap>"' if key == "budget" else ""
        return f'"{tools}/webgl_size.py" "<current>/Build" "<candidate>/Build" --strict{budget}'
    if key == "saver":
        return f'"{tools}/webgl_saver.py" verify measured.json inventory.json'
    if key == "parity":
        return f'"{tools}/web_content.py" "<candidate>" --before "<current>"'
    if key == "pacing":
        return f'"{tools}/ensure_mobile_frame_pacing.py" --project-root "<game>" --check'
    if group == "web" or key in ("first-use", "retry"):
        return f'"{tools}/webgl_checks.py" "<zip>" --suite full --sha256 "<digest>" --stress "<evidence>/stress"'
    raise ValueError(f"No trial for {key}")


def frame_diagnosis():
    testing = PACK / "unity-testing-skill"
    return (f"[fps reduce]({(testing / 'references/fps-reduce.md').as_uri()}) · Keep the frame cap fixed. "
            "Record whole frames, GC.Alloc, collections and pauses. Compare memory after repeated cleanup. "
            "Confirm suspected leaks with retained objects and their owners. "
            "Verify cap ownership before attributing 30 FPS to CPU cost. Record device pressure alongside frame IDs. "
            f"[Thermal examples]({optimization_link.local_view('heat')}) · "
            f"[Capture and optional pressure adapter]({(testing / 'assets/FpsReduce/Usage.md').as_uri()})"
            f'\n\n`python3 -B "{testing}/scripts/fps_reduce.py" "<run>/frames.csv" --fps "<effective-fps>"`')


def inputs(key, group):
    if key in STARTUP:
        return ("Use one successful Player attempt per trace. Verify failures separately with login held, "
                "an account switch, a corrupt bundle and a cancelled departure. The example clock is illustrative.")
    if key in ("heat", "triage"):
        return "Log the current owner, target, temperature, power and measured frame intervals on the same continuous action."
    if key == "tail":
        return frame_diagnosis() + "\n\nCase 22 times one operation. Use the game trace for frame attribution."
    if key in DRAW_COURSE:
        return DRAW_COURSE[key] + " Replay the isolated course, then verify the receiving game separately."
    if key in ("chunk", "world"):
        return ("The native probe checks 64 pairs. Compare timings separately at the measured body counts. "
                "Verify gameplay contacts and step cost in a target Player before changing solvers.")
    if key == "pickup":
        return ("Check support and rest before stopping simulation. Retest overlap, a single award and "
                "recovery of all pooled bodies. Time the fixed step and replacement pickup query together.")
    if key == "actors":
        return "Check fixed contacts, impulse response and scripted movement. Profile step time independently."
    if group == "texture":
        return ("Trace the image, importer and all runtime consumers, including dynamic bindings. "
                "Replay the closest views and measure imported bytes on the target. "
                "Keep the block estimate separate from measured savings.")
    if key in ("draws", "canvas"):
        return ("Include the Animation and Terrain modules in the URP receiver. "
                "Run DrawCallReplay.Configure then Play Mode DrawCallReplay.Measure. "
                "Compare counters, pixels and memory in both views.")
    if key == "sprites":
        return ("Run SpriteAtlasBatch in isolation. Compare three alternating Player rounds per build. "
                "Check visuals, clicks and layouts before supplying review flags.")
    if key == "tint":
        return ("Inspect per-sprite material ownership. For shared textures, compare submissions, SetPass, "
                "visibility and pixels throughout the same motion before considering an atlas.")
    if key == "passes":
        return ("Check the target and LightMode before merging passes. Verify normal buffers and lit sprites "
                "even when the overlay renders unlit.")
    if key == "hits":
        return ("For prebuilt effects, count idle writes, resets and live hosts separately. Replay overlapping "
                "events and compare motion, color, expiry and the next use.")
    if key == "load":
        return ("Compare the same Addressables texture in a local bundle, remote download and disk cache. "
                "Check graphics allocation and process footprint separately. "
                "Compare an unloaded Addressables bundle with the same key while a load handle is held. "
                "Time cloning and activation separately. For generated clips check reuse, playback, "
                "sample ownership and cleanup across restarts. Measure in the target Player, outside Editor replay.")
    if key in ("leases", "late", "bundle"):
        return {
            "leases": "Release each InstantiateAsync handle once. Verify the surviving peer and then final teardown.",
            "late": "Close and reopen while a load is pending. Release stale instances and failed handles separately.",
            "bundle": "Compare built groups with direct references and keys. Track optional bundle residency before and after selection.",
        }[key] + " Repeat in the target Player. Editor replay alone cannot verify device behavior."
    if group == "web" or key in ("first-use", "retry"):
        return ("Capture the game in the registered browser first. This audits a release ZIP with release.json "
                "and existing stress receipts. It cannot time first view or consume a bare Unity Player.")
    if group == "build":
        return ("Compare matching gzip Build triples. Check per-file growth and the total budget independently "
                "of content parity and gameplay.")
    if key == "saver":
        return "Use measured browser requests, selected tier and built surfaces. Check for duplicate downloads."
    if key == "parity":
        return "Check matching Build folders or ZIPs and replay the game. Verify the byte budget separately."
    if key == "pacing":
        return "The check reports policy ownership only. Verify effective FPS and sustained frame times on device."
    return "Review the fixture results, then repeat the relevant behavior in the game."


def rows(name):
    source = optimization_link.checked_file(GALLERY, name).read_text(encoding="utf-8")
    return json.loads(source.partition("=")[2].strip().removesuffix(";"))


# These release checks have tools and guides, but no public gallery or review entry.
INTERNAL_CHECKS = {
    "parity": ("Content parity", "Content Check", "内容校验", "候选包的内容校验", "检查内容", "Check Content"),
    "retry": ("Interrupted downloads", "Retry", "失败重试", "中断恢复", "下载中断后能否启动", "Recover",
              "校验与重试", "Validation & Retry"),
}


def named_entry(brief):
    """Resolve exact technical requests before looking up legacy public aliases."""
    _, routes = optimization_link.gallery_names(rows("modules.js"))
    text = brief.casefold().strip()
    for key, names in INTERNAL_CHECKS.items():
        if text == key or any(label.casefold() == text for label in names):
            return key, names[0]
    if text in routes:
        return routes[text]
    for item in rows("catalog.js"):
        if any(name.casefold() == text for name in item.get("aliases", ())):
            return item["id"], item["title"]
    return None, None


def module_review(brief):
    """A topic name alone selects its existing cover and the evidence guide's opening check."""
    def compact(value):
        return re.sub(r"[\W_]+", "", unicodedata.normalize("NFKC", value).casefold())

    if NEW_PROJECT.search(brief) or NEGATIVE.search(brief):
        return
    text = compact(brief)
    browse = re.search(r"优化|调优|查看|看看|案例|模块|浏览|演示|examples?|cases?|gallery|module|review|optimi[sz]", brief, re.I)
    numbers = {item["id"]: item["number"] for item in rows("catalog.js")}
    evidence = EVIDENCE.read_text(encoding="utf-8")
    modules = rows("modules.js")
    labels, _ = optimization_link.gallery_names(modules)
    for topic in modules:
        for section in topic.get("sections", []):
            display = section["title"] + " · " + section["en"]
            key = section["id"]
            for label in (display, section["title"], section["en"], *section["aliases"]):
                token = compact(label)
                if token in {"vfx", "shader"} and not browse:
                    continue
                if token in text and re.fullmatch(
                        r"(?:请|帮我|看|一下|打开|的|优化|案例|代码|展示|调优|open|show|examples?|cases?|optimi[sz]ation)*",
                        text.replace(token, "", 1)):
                    return (f'[{display}]({optimization_link.local_view(key)})\n\n'
                            'Start with the shortest equivalent shader function or event handler. '
                            'Verify timing, appearance and overlap before measuring costs.\n\n'
                            f'`python3 -B "{CODE}/optimization_link.py" site {key} --no-open`\n')
        key = topic["id"]
        if key not in GUIDES:
            continue
        # The first comparison locates the module evidence even when the cover opens a guide.
        first = numbers[topic["items"][0][0]]
        section = evidence.partition(f"| [{first} · ")[0].rsplit("\n## ", 1)[-1]
        title, _, intro = section.partition("\n\n")
        display = labels["module:" + key]
        for name in (display, *display.split(" · "), title, *topic.get("aliases", ())):
            label = compact(name)
            if label not in text or (not browse and text != label):
                continue
            rest = text.replace(label, "", 1)
            # Any remaining symptom, object or platform belongs to the specific case matcher.
            if not re.fullmatch(
                r"(?:我|想|要|请|帮|给|一下|下|如何|怎么|的|看|查|浏览|打开|展示|了解|优化|调优|检查|性能|案例|模块|演示|有哪些|"
                r"unity|please|show|me|open|review|optimi[sz](?:e|ation)|examples?|cases?|module|gallery|the|for|of)*", rest
            ):
                continue
            focus = intro.partition("\n\n")[0]
            if key == "frames":
                focus = (frame_diagnosis() +
                         f'\n\n`python3 -B "{CODE}/read_topic.py" testing "references/{GUIDES[key]}"`')
            return (f'[{display}]({optimization_link.local_view(key)})\n\n{focus}\n\n'
                    f'`python3 -B "{CODE}/optimization_link.py" site {key} --no-open`\n')


def comparisons(keys):
    """Only read bundled metadata. Do not start a replay, fetch a checkout or open a page."""

    catalog = {item["id"]: item for item in rows("catalog.js")}
    modules = rows("modules.js")
    labels, _ = optimization_link.gallery_names(modules)
    groups = {key: topic["id"] for topic in modules for key, _ in topic["items"]}
    evidence = EVIDENCE.read_text(encoding="utf-8")
    yield ("## Check the receiving game\n\nConfirm the scene, caller, lifetime and target platform. "
           "Use the selected checks below. Gallery examples provide reference evidence only. "
           "Follow the guide before running tools in a fresh tagged workspace.\n")
    if any(k not in DRAW_COURSE and k not in STARTUP for k in keys) and not optimization_link.REPOSITORY.destination().is_dir():
        yield "Qin Optimization checkout unavailable. Offline comparisons work. Defer companion commands until setup.\n"
    for key in keys:
        if key.startswith("simulation:"):
            original = key.split(":")[1]
            method = catalog[original]["relatedReplay"]
            anchor = {"world": "choose-a-collision-model", "pickup": "simplify-a-ground-pickup"}.get(
                original, "choose-the-simulation-owner")
            yield (f"### {method}\n\n"
                   f'```sh\npython3 -B "{CODE}/read_topic.py" performance "references/simulation-and-effects.md#{anchor}"\n'
                   f'python3 -B "{PERFORMANCE / "scripts/replay_cases.py"}" --case {method} '
                   f'--editor "<Editor>" --work "<run>/{original}"\n```\n')
            continue
        if key in INTERNAL_CHECKS:
            command = trial({"id": key}, "assets")
            yield (f"### {INTERNAL_CHECKS[key][0]}\n\n{inputs(key, 'assets')}\n\n"
                   f'```sh\npython3 -B "{CODE}/read_topic.py" performance "references/{GUIDES[key]}"\n'
                   f"python3 -B {command}\n```\n")
            continue
        item = catalog[key]
        group = groups[key]
        number = item["number"]
        row = next(line for line in evidence.splitlines() if line.startswith(f"| [{number} · "))
        _, kind, note = row.split(" | ")[0:3]
        title = number + " · " + labels[key]
        note = re.sub(r"\[([^]]+)\]\([^)]+\)", r"\1", note.removesuffix(" |"))
        domain = "code" if "probe" in item else {"water": "effects", "tail": "testing", "heat": "testing", "triage": "testing"}.get(key, "performance")
        guide = "local-cases.md#reduce-draw-calls" if key in DRAW_COURSE else GUIDES.get(key, GUIDES[group])
        yield (f"### [{title}]({optimization_link.local_view(key)}) · {kind}\n\n{note}\n\n{inputs(key, group)}\n\n"
               f'```sh\npython3 -B "{CODE}/optimization_link.py" site {key} --no-open\n'
               f'python3 -B "{CODE}/read_topic.py" {domain} "references/{guide}"\n'
               f"python3 -B {trial(item, group)}\n```\n")
    yield ("Replay one controlled change on the same game inputs and target. Check behavior and resource costs. "
           "Keep a verified gain with equivalent output. Revert regressions or unproven changes. "
           "Report before/after readings separately from assertions and missing measurements. Link a gallery case only when one applies.\n")
