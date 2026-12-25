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
DRAWS = r"draw ?calls?|set ?pass|渲染提交|绘制调用|绘制批次|合批|batch(?:es|ing)"
COPY = re.compile(r"翻译|本地化|术语表|写文档|\b(?:translat\w*|locali[sz]\w*|glossary|documentation)\b", re.I)
NEW_PROJECT = re.compile(
    r"新建|新游戏|(?:做|创建|搭建).{0,8}(?:游戏|场景|工程)|(?:create|make|new|build) .{0,16}(?:game|scene|project)\b", re.I)
NEGATIVE = re.compile(
    r"不要|不用|不必|别动|别改|别优化|无需|不优化|不改|不做|保持不变|文案|显示标签|只改(?:文字|样式|颜色|布局)|解释|什么是|打开案例|"
    r"\b(?:skip(?! (?:inactive|redundant|idle))|ignore|leave|do not|don['’]t|no (?:changes|performance|optimi[sz]\w*)|"
    r"explain|what is|tutorial|tooltip|copy only|show the demo)\b", re.I)
FIRST_CLICK = r"(?:首次|第一次)(?:点击|操作|点开)|first (?:tap|click|action)"
LATENCY = r"弱|慢|限速|延迟|无响应|主线程|低端|卡顿|cpu|lag|latency|delay|slow|main thread|throttl|unresponsive"
RULES = {
    "sprites": (r"sprite ?atlas|精灵图集|图标|徽章|icons?|badges?|精灵|sprites?", DRAWS + r"|图集|打图集|atlas|散图|贴图页|texture pages"),
    "tint": (r"精灵|角色|材质|sprites?|material", r"染色|串色|变色|调色|独立颜色|材质实例|材质副本|材质克隆|tint|material (?:clon|instance)|sprite renderer\.color"),
    "passes": (r"shader|着色|光核|光环|光晕|特效|描边|glow|\bring\b|additive", r"多遍|绘制两次|多次绘制|多通道|着色步骤|(?<!set )pass(?:es)?(?![a-z])|合并.*pass"),
    "canvas": (r"canvas|ugui|画布|界面|(?<![a-z])ui(?![a-z])", DRAWS + r"|重建|重绘|rebuild|贴图页|纹理切换|texture (?:switch|page)|build batch"),
    "draws": (DRAWS + r"|静态物体|静态网格|static (?:mesh|geometry)", TUNE + r"|静态|合批|同材质|合并|批次|static|draw ?calls?|set ?pass|batches|batching"),
    "hud": (r"hud|血条|血量|弹药|金币|计分板|ammo|health bar|score|生命值", r"每帧|刷新|重写|脏标记|重复|更新|轮询|refresh|per frame|every frame|poll|dirty|update|write"),
    "pool": (r"弹丸|子弹|投射物|对象池|怪物|bullet|projectile|object pool|prefab|instantiate", r"频繁|回收|销毁|预热|对象池|弹池|实例化|destroy|spawn|pool|prewarm|instantiate"),
    "alloc": (r"(?<![a-z])gc(?![a-z])|垃圾回收|内存分配|分配内存|allocat|non ?alloc|临时列表|new list|临时数组|temporary (?:list|array)", TUNE + r"|每帧|每次|分配|回收|复用|抖动|alloc|spike|per frame|every frame|temporary|new list"),
    "active": (r"敌人|怪物|单位|实体|对象|角色|活跃|存活|npc|actor|enem|entities|inactive|active set|units?\b", r"全量|全表|遍历|扫描|无效更新|每帧循环|活跃集|scan|iterate|loop|update all|active set|every frame"),
    "logs": (r"日志|调试输出|debug\.? ?log|logging|(?<![a-z])logs?(?![a-z])|diagnostics?", TUNE + r"|关闭|关掉|禁用|拼接|格式化|插值|字符串|分配|format|disabl|concat|interpolat|strings?|alloc"),
    "late": (ASSETS + r"|请求|异步|request|async|loading", r"过期|迟到|晚到|晚回|旧请求|关闭.*(?:返回|回调)|取消|失效|乱序|迟来的|late |stale|cancel|after (?:closing|close|despawn)|out of order"),
    "leases": (ASSETS + r"|句柄|handles?|release instance", r"引用计数|释放|销毁|卸载|所有权|租约|共用|共享|release|ownership|leases?|reference count|unload|destroy"),
    "bundle": (ASSETS + r"|依赖包|依赖项|启动包|catalog", r"依赖|可选|连带|冗余|拆包|按需|dependencies|dependency|optional|unneeded|hard reference"),
    "load": (ASSETS, TUNE + r"|重复|反复|缓存|冷|热|多次|常驻|cache|cold|warm|repeat"),
    "water": (r"流体|水花|水面|液体|fluid|splash|water", TUNE + r"|求解器|反复|重用|重复|缓冲|solver|buffer|repeated|recast"),
    "emit": (r"粒子|发射器|particles?|emitter", r"跟随|跟着|带走|拖走|移动|错位|残留|世界|爆发|重发|发射|拖尾|world|move|burst|follow|local space|simulation space"),
    "hits": (r"命中特效|打击特效|受击特效|爆炸|vfx|impact|hit effect", TUNE + r"|多点|命中|并发|共享|实例|同时|重叠|位置|宿主|concurrent|shared|impact|simultaneous|overlap|host"),
    "pickup": (r"拾取|捡取|抢道具|掉落物|争抢|pickup|pick up|collectible", r"抢|占用|重复|预约|预留|释放|丢失|销毁|复用|同时|冲突|reserv|claim|contest|reuse|conflict|two |lost|despawn"),
    "depth": (r"射线|碰撞|平面|ray ?cast|collider|planar", r"深度|z ?轴|z ?值|不命中|穿过|打不中|检测不到|漏检|depth|miss|z (?:axis|offset|plane)|wrong plane"),
    "world": (r"物理|碰撞|physics|collis|dots", r"世界|隔离|查询不到|跨场景|world|isolat|cross scene"),
    "actors": (r"角色|伙伴|同伴|跟班|actors?|companions?|characters?", r"独立|互相影响|联动|共享状态|一起消失|同步消失|independent|shared state|disabl.*both|coupled"),
    "grid": (r"碰撞|弹幕|子弹|投射物|collis|broad ?phase|projectile|swept grid", r"网格|漏碰|穿透|高速|两两|穿模|格子|宽相|粗筛|broad ?phase|grid|tunnel|swept|all pairs|quadratic|fast moving"),
    "chunk": (r"ecs|dots|burst (?:compiler|jobs?)|job system|海量|大量|成千|上千|几千|上万|thousands|crowd|群体|万级|[0-9]{3,}", r"并行|更新|移动|寻路|追踪|跟随|实体|群体|批量|分块|chunk|jobs?|actors?|movement|move|tick|follow|update|entities|simulation"),
    "versions": (WEB, r"编辑器|版本|升级|降级|切换版本|editor|version|upgrad|downgrad|unity [56]\d*\."),
    "strip": (WEB + r"|il2cpp|wasm|构建|包体", r"裁剪|剥离|裁切|变体|裁掉|代码剥离|stripp?ing|strip\b|variants?|managed linker"),
    "budget": (WEB + r"|wasm|包体|压缩包|gzip", r"预算|上限|超限|限额|限制|限到|以内|budget|exceed|size limit|headroom|under \d"),
    "floor": (WEB, r"包体|空包|空场景|首包大小|基线|基础包|构建大小|体积|渲染管线|urp|内置管线|减包|瘦身|包太大|build size|empty (?:scene|build|player)|baseline|floor|binary size|bundle size|shrink|built in|download size"),
    "retry": (WEB + r"|下载|断网|download|connection", r"断网|断线|中断|重试|截断|不完整|续传|重连|断点|retry|retries|interrupt|resume|truncat|disconnect|partial|corrupt"),
    "parity": (WEB + r"|压缩|瘦身|减包|压缩包|包体|compression|smaller build", r"一致|内容|缺失|缺图|缺少|丢失|丢图|完整性|画面变化|parity|missing|content|lost|identical"),
    "saver": (r"流量|流模式|节流|省流|低清包|资源档|双档|弱网包|data sav|save data|saver|quality tiers?|low bandwidth|下载两份|both tiers", r"节省|省流|节流|选择|下载|档|资源|开关|data sav|save data|tier|download|bandwidth"),
    "first-use": (WEB + r"|资源下载|首用|初次使用|第一次使用|first use|下载|download|fetch", FIRST_CLICK + r"|首次使用|第一次使用|按需|延迟下载|懒加载|首用|延后|首次进入|首次下载|资源下载|外部资源|first use|on demand|lazy load|defer|external assets"),
    "cache": (WEB + r"|http|重新加载|热启动", r"缓存|二次|第二次|重载|刷新|再次打开|重进|重复下载|cache|warm|reload|repeat visit|revisit|second (?:visit|load)"),
    "cpu": (WEB + r"|弱机|低端机|低配机|cpu 限速|cpu thrott", r"点击|交互|cpu|输入延迟|无响应|主线程|操作延迟|tap|click|interaction|input latency|main thread", LATENCY),
    "network": (WEB + r"|弱网|慢网|3g|4g|low bandwidth|slow network", r"弱网|慢网|首屏|网络|加载慢|网速|白屏|启动慢|3g|4g|wi ?fi|network|first (?:view|paint|screen|load|visit)|cold (?:load|start|visit)|slow (?:start|load)|loading time"),
    "pacing": (r"帧率|帧时间|限帧|锁帧|降帧|掉帧|发热|过热|帧节奏|稳帧|fps|frame ?(?:pacing|rate)|thermal", r"过载|负载|发热|降频|过热|温度|降帧|帧节奏|稳帧|不稳|目标|锁帧|限帧|自适应|持续|连续|跌|pacing|thermal|target|sustained|overload|throttl|cap|adaptive|drops?"),
    "tail": (r"p(?:95|99)|慢帧|长帧|尾延迟|帧耗时|卡顿|偶发掉帧|帧时间|frame time|slow frames?|spikes?|stutter|hitch|percentile|jank", r"p(?:95|99)|慢帧|长帧|尾延迟|偶发|抖动|尖峰|帧耗时|帧时间|慢样本|突然|掉帧|卡一下|frame time|slow frames?|spikes?|stutter|hitch|percentile|jank"),
}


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


def select(brief):
    text = unicodedata.normalize("NFKC", brief)
    text = re.sub(r"(?<=[a-z])(?=[A-Z])", " ", text).casefold()
    text = re.sub(r"[ \t‐‑–_-]+", " ", text)
    found = []
    for part in re.split(r"[。!?！？;\n]|(?<!\d)\.(?=\s|$)|\b(?:but|instead)\b|但是|改为", text):
        if NEW_PROJECT.search(part):
            continue
        clauses = re.split(r"[,，]|\b(?:and|while) (?=(?:do not|don['’]t|skip|ignore|leave)\b)", part)
        part = " ".join(c.split("without ")[0] for c in clauses if not NEGATIVE.search(c))
        matches = [key for key, signals in RULES.items() if all(re.search(s, part) for s in signals)]
        # Drop broad hints only when the same work already has a more specific trial.
        if "draws" in matches and set(matches).intersection({"canvas", "sprites", "passes", "tint"}):
            matches.remove("draws")
        if "load" in matches and set(matches).intersection({"bundle", "leases", "late"}):
            matches.remove("load")
        if "floor" in matches and set(matches).intersection({"versions", "strip", "budget", "parity"}):
            matches.remove("floor")
        if "actors" in matches and "tint" in matches and not re.search(r"启停|禁用|退场|状态|disabl|retire|state", part):
            matches.remove("actors")
        for key in matches:
            if key not in found:
                found.append(key)
    return found[:3]


# The installed topic reader owns heading lookup. The examples supply the test method names.
GUIDES = {
    "batch": "draw-calls.md#run-the-urp-replay",
    "sprites": "draw-calls.md#optimize-sprite-atlases",
    "tint": "simulation-and-effects.md#reduce-shader-and-vfx-cost",
    "passes": "simulation-and-effects.md#reduce-shader-and-vfx-cost",
    "runtime": "runtime-code.md#frame-work-and-managed-allocations",
    "pool": "runtime-code.md#spawn-and-retire",
    "assets": "runtime-code.md#load-and-release-content",
    "effects": "simulation-and-effects.md#reuse-an-impact-effect",
    "water": "fluid-mixer.md#verify-resource-reuse-across-casts",
    "physics": "simulation-and-effects.md#choose-a-collision-model",
    "chunk": "simulation-and-effects.md#choose-the-simulation-owner",
    "actors": "simulation-and-effects.md#choose-the-simulation-owner",
    "pickup": "simulation-and-effects.md#simplify-a-ground-pickup",
    "build": "webgl-size.md#measure-each-change",
    "floor": "webgl-size.md#measure-a-webgl-player-floor",
    "web": "webgl-validation.md#match-network-and-cpu-independently",
    "delivery": "webgl-validation.md#run-the-shared-checks",
    "first-use": "webgl-size.md#verify-first-use",
    "saver": "webgl-tiers.md#use-the-installed-webgl-planner",
    "parity": "webgl-size.md#preserve-game-content",
    "frames": "measure-and-verify.md#compare-the-same-workload",
    "pacing": "mobile-frame-pacing.md#verify-the-receiving-game",
}


def trial(item, group):
    key = item["id"]
    tools = PERFORMANCE / "scripts"
    if "replay" in item:
        method = item["replay"]
        if not re.fullmatch(r"\w+\.\w+", method):
            raise ValueError(f"Missing Unity replay for {key}")
        return f'"{tools}/replay_cases.py" --case {method} --editor "<Editor>" --work "<run>/{key}"'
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


def inputs(key, group):
    if key in ("draws", "canvas"):
        return ("Include the Animation and Terrain modules in the URP receiver. "
                "Run DrawCallReplay.Configure then Play Mode DrawCallReplay.Measure. "
                "Compare counters, pixels and memory in both views.")
    if key == "sprites":
        return ("Run SpriteAtlasBatch in isolation. Compare three alternating Player rounds per build. "
                "Check visuals, clicks and layouts before supplying review flags.")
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


def named_entry(brief):
    """Accept a complete gallery label without broadening ordinary symptom matching."""
    _, routes = optimization_link.gallery_names(rows("modules.js"))
    return routes.get(brief.casefold().strip(), (None, None))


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
        key = topic["id"]
        if key not in GUIDES:
            continue
        # A module opens on its first case. Avoid assuming that method solves the user's problem.
        first = numbers[topic["items"][0][0]]
        section = evidence.partition(f"| [{first} · ")[0].rsplit("\n## ", 1)[-1]
        title, _, intro = section.partition("\n\n")
        display = labels["module:" + key]
        for name in (display, *display.split(" · "), title):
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
           "Use the relevant comparison below. Gallery inputs are reference evidence, never measured game savings. "
           "Follow the guide before running tools in a fresh tagged workspace.\n")
    if not optimization_link.REPOSITORY.destination().is_dir():
        yield "Qin Optimization checkout unavailable. Offline comparisons work. Defer companion commands until setup.\n"
    for key in keys:
        item = catalog[key]
        group = groups[key]
        number = item["number"]
        row = next(line for line in evidence.splitlines() if line.startswith(f"| [{number} · "))
        _, kind, note = row.split(" | ")[0:3]
        title = number + " · " + labels[key]
        note = re.sub(r"\[([^]]+)\]\([^)]+\)", r"\1", note.removesuffix(" |"))
        domain = "effects" if key == "water" else "performance"
        guide = GUIDES.get(key, GUIDES[group])
        yield (f"### [{title}]({optimization_link.local_view(key)}) · {kind}\n\n{note}\n\n{inputs(key, group)}\n\n"
               f'```sh\npython3 -B "{CODE}/optimization_link.py" site {key} --no-open\n'
               f'python3 -B "{CODE}/read_topic.py" {domain} "references/{guide}"\n'
               f"python3 -B {trial(item, group)}\n```\n")
    yield ("Replay one controlled change on the same game inputs and target. Check behavior and resource costs. "
           "Keep a verified gain with equivalent output. Revert regressions or unproven changes. "
           "Report before/after readings separately from assertions and missing measurements. Link the closest case.\n")
