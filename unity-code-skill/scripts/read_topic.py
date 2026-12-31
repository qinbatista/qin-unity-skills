"""Read one task menu or Markdown section from this installed Unity Skill pack."""

import argparse
import re
import subprocess
import sys
import unicodedata
from pathlib import Path
from typing import NamedTuple

sys.path.insert(0, str(Path(__file__).resolve().parent))
import optimization_link
import performance_routes

PACK = Path(__file__).resolve().parents[2]
HUB = "references/global-skill-routing.md"
NATIVE_SETTINGS = "references/unity-game-code-structure-design.md#use-unity-settings-first"
COLOR_REUSE = "references/texture-intake.md#reuse-art-for-color-variants"
HEADING = re.compile(r"^ {0,3}(#{1,6})[ \t]+(.+?)\s*$")
FENCE = re.compile(r"^ {0,3}(`{3,}|~{3,})(.*)$")


class Heading(NamedTuple):
    line: int
    depth: int
    title: str
    anchor: str


def markdown_headings(lines):
    """Index ATX headings in the shipped guides, skipping fenced examples."""
    headings = []
    used = set()
    fence = ""
    for index, line in enumerate(lines):
        marker = FENCE.match(line)
        if fence:
            if marker and marker[1].startswith(fence) and not marker[2].strip():
                fence = ""
            continue
        if marker:
            fence = marker[1]
            continue
        heading = HEADING.match(line)
        if heading:
            title = re.sub(r"\s+#+\s*$", "", heading[2])
            base = re.sub(r"[^\w -]", "", title.lower()).replace(" ", "-")
            anchor = base
            number = 0
            while anchor in used:
                number += 1
                anchor = f"{base}-{number}"
            used.add(anchor)
            headings.append(Heading(index, len(heading[1]), title, anchor))
    return headings


def insert_entry_case(entry, guide, anchor, link):
    """Keep the installed routing decision alongside the companion's current procedure."""
    cases = [p for p in entry.read_text(encoding="utf-8").split("\n\n") if f"]({link})" in p]
    if len(cases) != 1:
        raise ValueError(f"Expected one route to {link} in {entry}")
    lines = guide.splitlines(keepends=True)
    for heading in markdown_headings(lines):
        if heading.anchor == anchor:
            lines.insert(heading.line + 1, "\n" + cases[0] + "\n")
            return "".join(lines)
    raise ValueError(f"Missing #{anchor} in the {entry.parent.name} guide")


def read_topic(domain, address, *, local_only=False):
    """Resolve a menu-relative link and return its text, outline or scoped section."""
    # Codex calls a Skill with $ and Claude Code with /. Both may add this pack's plugin prefix.
    skill = re.fullmatch(r"[$/]?(?:qin-unity-skills:)?unity-([a-z0-9-]+)-skill", domain)
    if skill:
        domain = skill[1]
    elif not re.fullmatch(r"[a-z0-9-]+", domain):
        raise ValueError("Use a Unity domain or a Skill name from this pack.")
    owner = PACK / f"unity-{domain}-skill"
    if not (owner / "SKILL.md").is_file():
        raise ValueError(f"Unknown Unity domain: {domain}")
    name, separator, anchor = address.partition("#")
    path = (owner / (name or "SKILL.md")).resolve()
    relative = path.relative_to(PACK).parts
    if len(relative) < 2 or not re.fullmatch(r"unity-[a-z0-9-]+-skill", relative[0]):
        raise ValueError("Select a published Skill entry or reference.")
    if not (PACK / relative[0] / "SKILL.md").is_file():
        raise ValueError("Select a domain from the installed pack.")
    entry = relative[1:] == ("SKILL.md",)
    # Packaged source carries its own integration guide under assets/script.
    packaged = len(relative) >= 5 and relative[1:3] == ("assets", "script") and path.suffix == ".md"
    if not entry and not packaged and not (len(relative) >= 3 and relative[1] == "references" and path.suffix == ".md"):
        raise ValueError("Select a published Skill entry or Markdown reference.")
    # Resolve only after applying the installed reader's domain and Markdown restrictions.
    local_audit = relative == ("unity-game-assets-list-skill", "SKILL.md") and anchor in {
        "inspect-transparent-atlas-margins", "check-sprite-size-in-every-scene"
    }
    local_release = relative == ("unity-performance-skill", "SKILL.md") and anchor == "webgl-release-and-verification"
    if packaged or local_audit or local_release or relative in {
        ("unity-performance-skill", "references", "local-cases.md"),
        ("unity-performance-skill", "references", "case-evidence.md"),
    }:
        source = path.read_text(encoding="utf-8")
    elif relative[0] in optimization_link.DOMAINS:
        source = optimization_link.topic(relative, local_only=local_only)
        # The packaged shortcuts have shorter titles than the complete companion guides.
        if relative == ("unity-performance-skill", "references", "performance-cases.md") and anchor == "performance-cases":
            anchor = "unity-performance-casebook"
        elif relative == ("unity-game-assets-list-skill", "references", "asset-audit.md") and anchor == "asset-audit":
            anchor = "audit-individual-unity-assets"
        menu = entry and (not separator or anchor == "choose-an-operation")
        if entry and (menu or (relative[0], anchor) in {
            ("unity-performance-skill", "review-every-unity-task"),
            ("unity-game-assets-list-skill", "review-and-optimize-textures"),
        }):
            source = insert_entry_case(path, source, anchor or "choose-an-operation",
                                       f"../unity-assets-skill/{COLOR_REUSE}")
        if menu:
            source = insert_entry_case(path, source, "choose-an-operation",
                                       f"../unity-code-skill/{NATIVE_SETTINGS}")
            source = insert_entry_case(path, source, "choose-an-operation",
                                       f"../unity-code-skill/{HUB}#scope-and-review-a-change")
            if relative[0] == "unity-performance-skill":
                source = insert_entry_case(path, source, "choose-an-operation",
                                           f"../unity-code-skill/{HUB}#optimize-by-cost")
                source = insert_entry_case(path, source, "choose-an-operation",
                                           "../unity-testing-skill/references/fps-reduce.md#diagnose-frame-drops")
                source = insert_entry_case(path, source, "choose-an-operation",
                                           "../unity-code-skill/references/many-object-physics.md#choose-the-object-model")
                source = insert_entry_case(path, source, "choose-an-operation",
                                           "../unity-lighting-skill/references/scene-optimization.md#inspect-the-scene-before-changing-lighting")
                source = insert_entry_case(path, source, "choose-an-operation",
                                           "../unity-shader-skill/references/common-shader-2d.md#add-2d-lighting")
        if relative[0] == "unity-performance-skill" and entry and (not separator or anchor == "review-every-unity-task"):
            source = insert_entry_case(path, source, "review-every-unity-task",
                                       "../unity-lighting-skill/references/scene-optimization.md#verify-the-choice")
        if relative[0] == "unity-game-assets-list-skill" and (menu or anchor == "open-asset-review-mode"):
            source = insert_entry_case(PACK / relative[0] / "SKILL.md", source,
                                       anchor or "choose-an-operation", "#open-asset-review-mode")
    else:
        source = path.read_text(encoding="utf-8")
    if entry and not separator:
        return source
    lines = source.splitlines(keepends=True)
    headings = markdown_headings(lines)
    if not separator:
        return "".join(f"{'#' * h.depth} {h.title}  (#{h.anchor})\n" for h in headings)

    # Keep the introductions of enclosing sections, including any shared prerequisites.
    parents = []
    for position, heading in enumerate(headings):
        while parents and headings[parents[-1]].depth >= heading.depth:
            parents.pop()
        if heading.anchor == anchor:
            end = next((h.line for h in headings[position + 1:] if h.depth <= heading.depth), len(lines))
            parts = ["".join(lines[headings[p].line:headings[p + 1].line]).rstrip() for p in parents]
            parts.append("".join(lines[heading.line:end]).rstrip())
            return "\n\n".join(parts) + "\n"
        parents.append(position)
    raise ValueError(f"Unknown heading #{anchor} in {path.name}. Omit the fragment to list its headings.")


def artwork_request(brief):
    """Keep independent art requests when the user also protects a color or excludes an edit."""
    text = unicodedata.normalize("NFKC", brief).casefold()
    text = re.sub(r"(?:不要|不用|无需|别|不)(?:再|去)?(?:新增|生成|复制|添加)|\b(?:do not|don['’]t) (?:add|create)\b", "", text)
    exclude = (r"解释|什么是|(?:不要|不用|无需|别|不)(?:再)?(?:改|换|变|调整|修改|染|动).{0,12}色|"
               r"\b(?:explain|what is)\b|\b(?:do not|don['’]t|skip|avoid) (?:recolou?r|tint|chang|modify)")
    return ", ".join(part for part in re.split(r"[,;。！？\n]", text) if not re.search(exclude, part))


def color_variant_task(text):
    """Recognize a visual and a color cue even when a comma separates them."""
    visual = (r"图标|按钮|血条|徽章|界面|素材|贴图|图片|张图|精灵|角色|皮肤|衣服|材质|纹理|特效|效果|粒子|拖尾|光环|边框|"
              r"(?<![a-z])(?:ui|ugui|hud|vfx|shader|art|artwork|(?:asset|image|icon|button|badge|sprite|skin|"
              r"material|texture|effect|particle|trail|spell|emitter|prefab)s?)(?![a-z])")
    hue = r"red|green|blue|yellow|purple|orange|white|black|pink|gold|cyan|magenta|teal"
    color = (r"换色|改色|变色|调色|染色|配色|颜色|色调|色版|色相|(?:改|换|变)成.{0,5}色|[红橙黄绿青蓝紫黑白金银粉]色|"
             r"\b(?:recolou?r\w*|tint\w*|palette|colou?rs?(?! (?:space|profile|format))|"
             rf"(?:{hue}) (?:to|and|or) (?:{hue}))\b")
    return bool(re.search(visual, text) and re.search(color, text))


def image_task(brief):
    """Recognize common image edits and packaging requests before inspecting actual inputs."""
    text = brief.casefold().strip()
    package = (r"打包|打(?:一?个|一下)?\s*(?:webgl|安卓|ios|android|windows|资源|游戏|发布|测试)?\s*包"
               r"|构建.{0,18}(?:webgl|玩家|资源包)|\b(?:build|package|export|ship)\b.{0,30}"
               r"\b(?:aab|apk|webgl|player|bundles?|addressables|ios|android|game)\b")
    edits = r"加|增|换(?!个?颜?色)|导入|修改|更新|改动|重画|调整|生成|绘制|打入|\b(?:add|import|replace|edit|update|create|resize|draw)\b"
    art = r"图标|图片|贴图|精灵|立绘|界面图|按钮图|背景图|插画|纹理|图像|\.(?:png|jpe?g|webp|psd)\b|\b(?:icons?|sprites?|images?|textures?|artwork)\b"
    if re.search(package, text) and not re.search(r"不(?:要|用|需)?打包|without building|build script|打包脚本|打包逻辑|打包代码|构建脚本|打包工具|不打.{0,8}包", text):
        return True
    if re.search(r"只改代码|纯代码|不改图|code[ -]only|without (?:art|images)|(?:图标|图片|精灵|贴图)(?:的)?(?:点击逻辑|加载代码|加载逻辑|控制器)|(?:image|icon|sprite) (?:controller|handler|loader)\b", text):
        return False
    # Lightmaps and cubemaps belong to the scene. Preserve independent UI artwork requests.
    art_text = re.sub(r"(?:光照|光照度|环境反射|立方体)贴图|(?:lightmap|cubemap) textures?|切换|加载|叠加", "", text)
    return bool(re.search(edits, text) and re.search(art, art_text))


def atlas_task(brief):
    """Recognize a request that names the shared page itself, with or without an edit verb."""
    text = brief.casefold().strip()
    page = (r"图集|合图|散图|\batlas(?:es|ing)?\b|spriteatlas"
            r"|(?:小图|图标|图片|精灵|贴图|切图).{0,8}(?:合并|合成|合到|拼成|拼到|拼在|打成|打到|打进).{0,6}(?:一张|1 ?张|一页|大图)")
    other = (r"(?:字体|文字|光照|阴影|动画|骨骼)图集|\b(?:font|glyph|light ?map|shadow|spine|animation) atlas"
             r"|只改代码|纯代码|code[ -]only|图集(?:的)?(?:加载|读取)(?:代码|逻辑)|\batlas (?:controller|handler|loader)\b")
    return bool(re.search(page, text) and not re.search(other, text)
                and not performance_routes.NEGATIVE.search(text) and not performance_routes.COPY.search(text))


def lighting_task(brief, *, sprites=False):
    """Select a scene workflow from the brief and known renderer. Confirm both in the game."""
    text = unicodedata.normalize("NFKC", brief).casefold()
    text = re.sub(r"[ \t‐‑–-]+", " ", text).strip()
    if re.search(r"(?:不(?:要|用|必|需)?|别)(?:改动?|动|做|优化|处理|调整|设置|配置|启用|禁用) *(?:任何|场景的?)? *(?:[23] ?d ?)?(?:灯光|光照|光源|点光|light2d|lights?(?![a-z]))|"
                 r"(?:灯光|光照)(?:保持不变|别动|不动|不改)|\bno lighting changes\b|"
                 r"\b(?:skip|without|ignore|leave|(?:do not|don['’]t) (?:touch|modify|change|optimi[sz]e|adjust|configure|enable|disable|tune)) (?:the )?(?:2d |3d )?(?:lighting|lights?|light2d)\b|"
                 r"只改代码|纯代码|\bcode only\b", text):
        return False
    three = r"(?<!\d)3 ?d|三维|\bthree dimensional\b"
    two = r"(?<!\d)2 ?d|二 ?d|二维|精灵灯|法线遮罩|sprite (?:lit|lights?|lighting)|精灵光照|精灵|瓦片|\b(?:sprites?|tilemaps?)\b"
    explicit = two if sprites else three
    opposite = three if sprites else two
    if not re.search(explicit, text) and (sprites or re.search(opposite, text)):
        return False
    scene = r"场景|关卡|地图|世界|工程|游戏|项目|\b(?:scenes?|levels?|environment|world|project|game)\b"
    create = r"新建|新创|创建|搭建|搭个|做(?:一?个|一套)|制作|布置|建一个|新(?:的)?(?:3 ?d|三维|场景|关卡)|\b(?:new|create|design|build|set up|make)\b"
    optimize = r"优化|降耗|性能|提帧|提升帧率|掉帧|卡顿|\b(?:optimi[sz]\w*|performance|faster|fps|frame time|frame rate|gpu cost)\b"
    lighting = (r"光照|灯光|布光|光源|直接光|间接光|实时光|动态光|烘焙光|聚光灯|光探针|反射探针|光影|阴影|环境反射|立方体贴图|"
                r"(?<![a-z])(?:lights?|lighting|light ?maps?|shadows?|gi|cube ?maps?|(?:light|reflection) probes?)(?![a-z])")
    edit = r"设置|配置|加|调整|改|检查|排查|烘焙|布光|调优|启用|关闭|\b(?:add|audit|check|fix|adjust|bake|rebake|configure|tune|reduce|enable|disable)\b"
    ui = r"按钮|图标|文字|字体|(?<![a-z])(?:ui|hud|css|buttons?|icons?|text|fonts?)(?![a-z])"
    other = r"脚本|背包|寻路|物理|加载|网络|\b(?:physics|scripts?|loading|inventory|network)\b"
    mixed = re.search(opposite, text)
    for part in re.split(r"[,;。.!?！？\n]", text):
        selected = re.search(explicit, part)
        if mixed and not selected:
            continue
        if re.search(r"案例库|看案例|演示网站|播放视频|什么是|讲解|解释|区别|\b(?:explain|tutorial|gallery|what is|show the demo|light theme)\b", part):
            continue
        if re.search(r"(?:打开|看|浏览).{0,20}(?:案例|演示|视频)|\b(?:open|watch|show)\b.{0,30}\b(?:demo|example|video|case)\b", part):
            continue
        subject = re.search(scene, part)
        build = re.search(create, part)
        tuning = re.search(optimize, part)
        if sprites:
            # New games start with Base Map. Audit existing lit layers only when in scope.
            if re.search(ui, part):
                continue
            if re.fullmatch(r"(?:unity )?(?:2 ?d|二 ?d|二维) *(?:lights?|lighting|光照|灯光)|light ?2d", part.strip()):
                return True
            effect = (r"灯|光照|光源|布光|光影|点光|打雷|闪电|阴影|法线|遮罩|light2d|"
                      r"(?<![a-z])(?:lights?|lighting|lightning|shadows?|normal(?: maps?)?|masks?|sprite lit)(?![a-z])")
            if re.search(r"(?:不(?:要|用|必|需)?|别)(?:生成|补齐|烘焙)|\b(?:skip|avoid|do not|don['’]t) (?:generate|bake|create)\b", part):
                continue
            review = r"生成|补齐|补全|重建|找|识别|检测|扫描|完善|测试|对比|验证|验收|\b(?:generate|regenerate|rebuild|inspect|find|improve|review|identify|test|compare|verify)\b"
            if re.search(effect, part) and (tuning or build or re.search(edit + "|" + review, part)):
                return True
            if subject and tuning and not re.search(other, part):
                return True
            continue
        if re.search(lighting, part) and (tuning or re.search(edit, part) or build):
            if not re.search(ui, part) or (selected and not re.search(r"按钮阴影|文字阴影|ui ?阴影|text shadow|button shadow", part)):
                return True
        if not subject or not (selected or re.search(r"场景|\bscenes?\b", part)):
            continue
        # A new level may also ask for icons. Optimizing only its UI or physics is a separate task.
        if build and build.start() <= subject.start() and not re.search(other + "|" + ui, part[:subject.start()]):
            return True
        if tuning and not re.search(other + "|" + ui, part):
            return True
    return False


def cost_rule_task(brief):
    """Recognize costly C# in per-frame code. Asking to avoid it needs the same rules as asking to fix it."""
    text = unicodedata.normalize("NFKC", brief)
    place = r"(?<![A-Za-z])(?:Late|Fixed)?Update(?![A-Za-z])(?!\s+(?:the|a|an|all|my|our|this|icons?|text)\b)|(?i:每帧|逐帧|热路径|循环里|hot path|per[- ]frame|every frame|(?:in|inside) (?:a |the )?loops?\b)"
    cost = (r"(?i:try\W{0,3}catch|捕获异常|异常捕获|(?<![a-z])(?:for|foreach|while)\s*(?:循环|loops?\b)|(?<![a-z])foreach\b|循环|"
            r"字符串|拼接|string (?:building|concat\w*)|concatenat\w*|日志|打印|debug\.log|(?<![a-z])logs?(?![a-z])|logging|"
            r"getcomponent|gameobject\.find|camera\.main|linq|new list)")
    return bool(re.search(place, text) and re.search(cost, text) or re.search(r"(?i)(?:c#|unity|脚本|代码).{0,20}try\W{0,3}catch|try\W{0,3}catch.{0,20}(?:c#|unity|脚本|代码)", text))


def settings_task(brief):
    """Select the shared check and any named owners. An action can span UI and animation."""
    original = unicodedata.normalize("NFKC", brief)
    protected = (r"(?:别|不要|无需|不)(?:改动?|动|调整|修改|配置|设置|启用|禁用)|"
                 r"\b(?:skip|leave|ignore|(?:do not|don['’]t) (?:change|edit|touch|configure|adjust|set|enable|disable|tune))\b")
    original = ", ".join(part for part in re.split(r"[,;。！？\n]", original) if not re.search(protected, part.casefold()))
    text = original.casefold()
    owners = set()
    # A type name may come from any installed package or game. Keep its case until after this check.
    edit = r"(?i:设置|配置|调整|修改|启用|禁用|把|让|\b(?:set|configure|adjust|edit|change|enable|disable|tune)\s+(?:the\s+)?)"
    type_name = r"(?![A-Za-z0-9_+.]*\.(?:cs|py|md)\b)(?=[A-Z0-9_+.]*[a-z])[A-Z][A-Za-z0-9_+.]*"
    external = re.search(r"\b(?:blender|spine|css|maya)\b", text) and "unity" not in text
    if not external and re.search(edit + r"\s*" + type_name, original):
        owners.add("code")
    animator = r"(?<![a-z])(?:animator(?:controller)?|blend[ -]?trees?)(?![a-z])|动画控制器|动画状态机|混合树"
    motion = r"动画|(?<![a-z])animations?(?![a-z])"
    playback = r"混合|过渡|触发|速度|倍速|循环|播放|切换|blend|transition|trigger|speed|loop|playback"
    if re.search(animator, text) or (not external and re.search(motion, text) and re.search(playback, text)):
        owners.add("animation")
    unity_defaults = r"unity\s*(?:的)?(?:内置|原生|默认)?(?:设置|配置)|\bunity(?:['’]s)? (?:native |default |built-in )?(?:settings|defaults|configuration)\b"
    component = (r"组件|检视面板|序列化字段|刚体|碰撞体|粒子系统|音频源|(?<![a-z])(?:components?|compents?|inspector|unityevents?|serialized fields?|"
                 r"audio ?source|rigid ?body|(?:box|sphere|capsule|mesh|circle)?collider|particle ?system|navmeshagent|"
                 r"canvasgroup|recttransform|spriterenderer)(?:2d)?(?![a-z])")
    field_edit = r"(?<![a-z0-9_])[a-z_][a-z0-9_]*\.[a-z_][a-z0-9_]*\s*(?:=(?!=)|为|到|设为|\bto\b)"
    control = re.search(r"按钮|开关|滑条|滑块|(?<![a-z])(?:buttons?|toggles?|sliders?)(?![a-z])", text)
    property_edit = r"交互|禁用|启用|过渡|默认值|最[大小]值|interactable|disable|enable|transition|default value|minimum|maximum"
    if (re.search(unity_defaults, text) or re.search(component, text) or re.search(field_edit, text)
            or (control and re.search(property_edit, text))):
        owners.add("code")
    action = r"事件|回调|绑定|点[击按]?|按下|关闭|打开|显示|隐藏|触发|(?<![a-z])(?:bind|wire|click\w*|press|events?|callbacks?|close|open|show|hide|trigger)(?![a-z])"
    persistent = re.search(r"(?<![a-z])(?:on\s*click|onvaluechanged)(?![a-z])", text)
    if persistent or (control and re.search(action, text)):
        owners.add("code")
        toolkit = re.search(r"ui\s*toolkit|uielements|uxml|button\.clicked", text)
        if toolkit:
            owners.add("ui")
        if re.search(r"(?<![a-z])(?:ugui|canvas|unityengine\.ui)(?![a-z])", text) or (persistent and not toolkit):
            owners.add("ugui")
    return owners


def whole_game_task(brief):
    """Recognize a request to write a whole game or gameplay system, which needs every owner named first."""
    text = unicodedata.normalize("NFKC", brief)
    if re.search(r"(?i)翻译|translate|解释|explain|截图|screenshot|录屏|包体|package size|图标|\bicons?\b|名字|改名|rename", text):
        return False
    make = r"(?i:写|做|开发|实现|搭|创建|新建|生成|\b(?:write|build|create|make|implement|develop|code|scaffold)\b)"
    game = r"(?i:小游戏|完整(?:的)?(?:小)?游戏|游戏系统|玩法系统|完整(?:的)?系统|\bmini[- ]?games?\b|\b(?:whole|complete|full|small|simple) (?:unity )?(?:2d |3d )?games?\b|\bgameplay systems?\b|\bgame from scratch\b)"
    return bool(re.search(make, text) and re.search(game, text))


def task_sections(brief):
    """Compose independent checks without replacing the primary task menu."""
    # Component names such as LocalizeStringEvent are not requests to translate the brief.
    if performance_routes.COPY.search(re.sub(r"\bLocaliz(?:ed?|ation)(?=[A-Z])", "", brief)):
        return
    settings = settings_task(brief)
    whole_game = whole_game_task(brief)
    if settings or whole_game:
        yield read_topic("code", NATIVE_SETTINGS)
    if "animation" in settings:
        yield read_topic("animation", "references/playback-and-animator.md#choose-animator-settings")
    if "ugui" in settings:
        yield read_topic("ugui", "references/canvas.md#bind-an-existing-action")
    if "ui" in settings:
        yield read_topic("ui", "references/layout-and-input.md#check-buttons-and-destination-pages")
    art = artwork_request(brief)
    image_work = image_task(art)
    if image_work or color_variant_task(art):
        yield read_topic("assets", COLOR_REUSE)
    module = performance_routes.module_review(brief)
    if module:
        yield module
        return
    key, label = performance_routes.named_entry(brief)
    if key in performance_routes.RULES:
        cases = [key]
    elif key:
        cases = []
        yield (f"[{label}]({optimization_link.local_view(key)})\n\n"
               f'`python3 -B "{performance_routes.CODE}/optimization_link.py" site {key} --no-open`\n')
    else:
        cases = performance_routes.select(brief)
    diagnose_frames = "frames" in cases
    if diagnose_frames:
        yield performance_routes.module_review("fps reduce")
        cases.remove("frames")
    margins = (performance_routes.sheet_margins(brief) and not performance_routes.NEGATIVE.search(brief)
               and not performance_routes.NEW_PROJECT.search(brief))
    if margins:
        yield read_topic("game-assets-list", "#inspect-transparent-atlas-margins")
    reuse = performance_routes.path_reuse(brief)
    if reuse or "texture" in cases:
        yield read_topic("assets", "references/texture-intake.md#fit-a-repeat-to-a-path")
    if "texture" in cases:
        yield read_topic("game-assets-list", "#check-sprite-size-in-every-scene")
    if cases:
        yield from performance_routes.comparisons(cases)
    elif not reuse and not margins and not diagnose_frames and performance_routes.general_review(brief):
        yield ("Identify the active scene, target platform and reproducible action. Measure a baseline there, "
               "then repeat `read_topic.py --task` with the observed cost and caller. "
               f"[Offline comparisons]({optimization_link.local_view()})\n")
    if whole_game:
        yield read_topic("code", "references/unity-game-code-structure-design.md#a-complete-small-game")
        yield read_topic("code", "references/unity-csharp-rules.md#runtime-cost-rules")
        return
    if cost_rule_task(brief):
        yield read_topic("code", "references/unity-csharp-rules.md#runtime-cost-rules")
    if lighting_task(brief, sprites=True):
        yield read_topic("shader", "references/common-shader-2d.md#add-2d-lighting")
    if lighting_task(brief):
        yield read_topic("lighting", "references/scene-optimization.md#optimize-a-3d-scene")
    if image_work or (atlas_task(brief) and not margins and "atlas" not in cases):
        yield read_topic("assets", "references/texture-intake.md#pack-sprites-that-load-together")
        if optimization_link.REPOSITORY.destination().is_dir():
            yield read_topic("performance", "references/draw-calls.md#optimize-sprite-atlases", local_only=True)
        elif not cases:
            yield "Qin Optimization checkout unavailable. Inspect image inputs and defer atlas trials until setup.\n"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("domain", nargs="?", help="Domain, installed Skill name or #heading in the task menu")
    parser.add_argument("link", nargs="?", help="Link from the domain entry, including its #heading")
    parser.add_argument("--task", help="Match component, Animator, lighting, artwork and performance checks to a brief or observed signals")
    args = parser.parse_args()
    if args.task is not None and (args.domain or args.link):
        parser.error("Use --task by itself.")
    domain = args.domain or "#choose-by-task"
    address = args.link or "#choose-an-operation"
    if domain.startswith("#"):
        if args.link:
            parser.error("Pass a task-menu heading by itself.")
        address = HUB + domain
        domain = "code"
    try:
        if args.task is not None:
            result = "\n".join(task_sections(args.task))
        else:
            result = read_topic(domain, address)
    except (ValueError, OSError, RuntimeError, subprocess.SubprocessError) as error:
        parser.exit(2, f"{error}\n")
    sys.stdout.buffer.write(result.encode("utf-8"))


if __name__ == "__main__":
    main()
