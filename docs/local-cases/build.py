"""Build portable, self-contained lessons from the measured Qin Optimization fixtures."""
import argparse
import hashlib
import html
import json
import re
import statistics
import zipfile
from itertools import count
from pathlib import Path
from urllib.parse import quote

HERE = Path(__file__).resolve().parent
BASE = HERE.parents[1] / "unity-performance-skill/assets/CaseLibrary"


def read_modules():
    modules = json.loads((HERE / "modules.json").read_text(encoding="utf-8"))
    items = {}
    seen = set()
    reserved = {row[0] for module in modules for row in module["items"]} | {m["id"] for m in modules}
    for module in modules:
        if module["id"] in seen or not module["items"]:
            raise ValueError(f"Empty or duplicate module: {module['id']}")
        if not isinstance(module.get("ownerApproved", False), bool):
            raise ValueError(f"Expected a boolean ownerApproved flag for {module['id']}")
        seen.add(module["id"])
        for key, label, *guide in module["items"]:
            if key in items or not label or len(guide) != (0 if key in {"car", "lighting-2d"} else 1):
                raise ValueError(f"Check the module and instructions for {key}")
            items[key] = guide[0] if guide else ""
        available = {row[0] for row in module["items"]}
        for key, player in module.get("films", {}).items():
            if key not in available or not (BASE / player).is_file():
                raise ValueError(f"Check the comparison film for {key} in {module['id']}")
        expected = available | {"module"}
        if preview := module.get("preview"):
            key = preview["id"]
            if (not re.fullmatch(r"[a-z][a-z0-9-]*", key) or key in reserved or "landing" in module
                    or not preview["title"].strip() or not (BASE / preview["path"]).is_file()):
                raise ValueError(f"Check the in-reader preview for {module['id']}")
            reserved.add(key)
            expected.add(key)
        # The reader groups the flat inventory without losing or duplicating any route.
        if "categories" in module:
            remaining = expected - {"module"}
            for category in module["categories"]:
                slot = "category:" + category["id"]
                if not category["title"].strip() or slot in expected or not category["cases"]:
                    raise ValueError(f"Invalid category in {module['id']}: {slot}")
                expected.add(slot)
                # A saved comparison can belong to a visible method without adding another tab.
                records = category.get("records", {})
                if any(target not in category["cases"] for target in records.values()):
                    raise ValueError(f"Missing visible case for record in {slot}")
                for key in [*category["cases"], *records]:
                    if key not in remaining:
                        raise ValueError(f"Unknown or repeated case in {slot}: {key}")
                    remaining.remove(key)
            if remaining:
                raise ValueError(f"Uncategorized cases in {module['id']}: {sorted(remaining)}")
        titles = set()
        for group in module.get("methodGroups", []):
            title, variants = group["title"], group["variants"]
            if not title.strip() or title in titles or len(variants) < 2:
                raise ValueError(f"Invalid method group in {module['id']}: {title}")
            titles.add(title)
            expected.add("group:" + variants[0][0])
            labels = set()
            for key, label in variants:
                if key not in available or not label.strip() or label in labels:
                    raise ValueError(f"Invalid variant for {title}: {key}")
                available.remove(key)
                expected.add("option:" + key)
                labels.add(label)
        # Every case states its scene, action and result in its own card.
        if "examples" in module:
            raise ValueError(f"{module['id']} cases already include their scene and result")
        if set(module["names"]) != expected:
            raise ValueError(f"Check bilingual names for {module['id']}")
        for key, name in module["names"].items():
            if isinstance(name, list):
                zh, name = name
                if not zh.strip():
                    raise ValueError(f"Missing Chinese name for {key}")
            if not name.strip() or not name.isascii():
                raise ValueError(f"Check the English name for {key}")
    return modules, items


def asset_page(content, comparison, title, key):
    """Upgrade pinned examples and keep regeneration idempotent."""
    scripts = ['<link rel="stylesheet" href="../../platforms.css">']
    scripts.extend(f'<script src="../../{name}" defer></script>' for name in
                   ("formats/records.js", "platform-picker.js", "platforms.js"))
    if key in {"slice", "caps"}:
        scripts.append('<link rel="stylesheet" href="../../sliced.css">')
        scripts.append('<script src="../../sliced.js" defer></script>')
    if content.count("</head>") != 1:
        raise ValueError("Missing asset page head")
    for tag in scripts:
        content = content.replace(tag, "")
    content = content.replace("</head>", "".join(scripts) + "</head>")
    if not comparison:
        return content
    # Use the same action name in the catalog, browser tab, standalone header and comparison.
    for pattern in (r"(<title>)[^<]*( · Qin</title>)", r"(<header>.*?<span>)[^<]*(</span>)",
                    r"(<article[^>]*><h1>)[^<]*(</h1>)"):
        content, matches = re.subn(pattern, lambda match: match[1] + html.escape(title) + match[2], content)
        if matches != 1:
            raise ValueError(f"Missing or duplicated asset title for {title}")
    # Keep native slider and zoom handlers, remove the text toolbar and long derivation.
    tools = ('<div class="tools">'
             '<button id="center" aria-label="居中对比线" title="居中对比线">'
             '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="3"/>'
             '<path d="M12 2v20"/></svg></button>'
             '<button id="minus" aria-label="缩小">−</button><output hidden>1×</output>'
             '<button id="plus" aria-label="放大">＋</button></div>')
    content, count = re.subn(r'</figure>\s*<div class="(?:pair|tools)">.*?</section>',
                             "</figure>\n" + tools + "</section>", content, flags=re.S)
    if count != 1:
        raise ValueError("Missing asset comparison controls")
    return re.sub(r'<details><summary>怎么算</summary>.*?</details>\s*', "", content, flags=re.S)


def read_comparisons():
    return json.loads((HERE / "comparisons.json").read_text(encoding="utf-8"))


def batch_measurements(folder):
    """Embed only the selected counters so file:// pages need no data request."""
    if folder.name == "sprites":
        record = json.loads((folder / "source/evidence.json").read_text(encoding="utf-8"))
        fields = ("draws", "textures", "textureBytes", "download", "meanRGB", "selectedRGB", "page")
        return {role: {key: values[key] for key in fields if key in values}
                for role, values in record["players"].items()}
    record = json.loads((folder / "source/comparison.json").read_text(encoding="utf-8"))
    result, = record["results"]
    views = []
    for view in result["views"]:
        pair = [view["current"], view["candidate"]]
        counters = {key: [row[key]["median"] for row in pair]
                    for key in ("draws", "passes", "triangles")}
        for key in ("meshBytes", "atlasPages", "targets"):
            if key in pair[0]:
                counters[key] = [row[key] for row in pair]
        views.append(dict(counters, pixels=view["pixels"]))
    return views


def batch_page(content, folder):
    data = json.dumps(batch_measurements(folder), separators=(",", ":")).replace("</", "<\\/")
    tags = ('<link rel="stylesheet" href="../../demos/batch/demo.css">'
            f'<script type="application/json" id="batch-source">{data}</script>'
            '<script src="../../demos/batch.js" defer></script>'
            '<script src="../../demos/batch/captures.js" defer></script>')
    content = re.sub(r'<link rel="stylesheet" href="../../demos/batch/demo.css">.*?'
                     r'<script src="../../demos/batch/captures.js" defer></script>', "", content)
    return content.replace("</head>", tags + "</head>")


def write_modules(modules):
    navigation = [{**module, "items": [item[:2] for item in module["items"]]} for module in modules]
    data = json.dumps(navigation, ensure_ascii=False, indent=2)
    (BASE / "modules.js").write_text("const topics = " + data + ";\n", encoding="utf-8")


# These checks still run through the technical guides. Reserve the published numbers for old bookmarks.
LOADING_REDIRECTS = {
    41: ("parity", "内容校验", "Content Check", "候选包的内容校验", "检查内容", "Check Content", "校验与重试", "Validation & Retry"),
    43: ("retry", "失败重试", "下载中断后能否启动", "中断恢复", "Recover"),
}


def number_cases(manifest):
    numbers = (n for n in count(1) if n not in LOADING_REDIRECTS)
    for row in manifest:
        row["number"] = f"{next(numbers):02d}"
    loading = next(row for row in manifest if row["id"] == "load")
    destination = "../../index.html#case=" + loading["number"]
    for number, (slug, *names) in LOADING_REDIRECTS.items():
        loading["aliases"].extend([str(number), slug, *names])
        folder = BASE / "rules" / slug
        folder.mkdir(parents=True, exist_ok=True)
        redirect = ('<!doctype html><meta charset="utf-8"><meta name="color-scheme" content="dark">\n'
                    '<link rel="stylesheet" href="../../theme.css">\n'
                    f'<meta http-equiv="refresh" content="0;url={destination}"><title>Addressables</title>\n')
        (folder / "index.html").write_text(redirect, encoding="utf-8")


def write_navigation(modules, guides, manifest):
    comparisons = read_comparisons()
    required = {key for module in modules if module["id"] not in {"texture", "lighting", "car"}
                for key, *_ in module["items"]}
    if required != set(comparisons) or not all(row["scene"] and row["check"] for row in comparisons.values()):
        raise ValueError("Every comparison needs a scene and an acceptance check")
    missing = set(guides).symmetric_difference(item["id"] for item in manifest)
    if missing:
        raise ValueError(f"Unmatched case IDs: {sorted(missing)}")
    write_modules(modules)
    # The shader viewer can also run alone under its own offline server.
    preview = HERE.parents[1] / "unity-shader-skill/assets/LightingLab/preview"
    (preview / "theme.css").write_bytes((BASE / "theme.css").read_bytes())
    assets = {item[0] for module in modules if module["id"] == "texture" for item in module["items"]}
    for card in manifest:
        if card["id"] in assets:
            page = BASE / card["path"]
            content = asset_page(page.read_text(encoding="utf-8"), bool(card.get("repo")), card["title"], card["id"])
            page.write_text(content, encoding="utf-8")
        if not card.get("repo") or not guides[card["id"]]:
            continue
        page = BASE / card["path"]
        content = page.read_text(encoding="utf-8")
        # Keep the pinned files available locally without a download panel in each comparison.
        content = re.sub(r'<details id="code">.*?</details>', '', content, flags=re.S)
        guide = html.escape(guides[card["id"]])
        if card["id"] in assets:
            # The diagram conveys the operation visually. Keep the instruction for screen readers.
            heading = r'<article(?: aria-description="[^"]*")?>(<h1>[^<]+</h1>)(?:<p>[^<]*</p>)?'
            content, count = re.subn(heading, lambda m: f'<article aria-description="{guide}">{m[1]}', content)
        else:
            content, count = re.subn(r"(<article><h1>[^<]+</h1><p>)[^<]*(</p>)", lambda m: m[1] + guide + m[2], content)
        if count != 1:
            raise ValueError(f"Missing instruction area: {page}")
        if card["id"] in comparisons:
            info = comparisons[card["id"]]
            # Keep the project capture, comparison slider and raw measurements intact.
            content = re.sub(r'<div class="scene-check">.*?</div>', "", content)
            content = re.sub(r'(<article><h1>).*?(</h1>)',
                             lambda m: m[1] + html.escape(info["scene"]) + m[2], content)
            focus = '<div class="scene-check">' + html.escape(info["check"]) + '</div>'
            content = content.replace('<details>', focus + '<details>', 1)
        # The parent handles navigation when a comparison is embedded.
        marker = '<script>if(window!==window.top)document.querySelector("header").style.display="none";</script>'
        content, count = re.subn(r'</header>(?:<script>if\(window!==window.top\)[^<]*</script>)?',
                                 "</header>" + marker, content, count=1)
        if not count:
            raise ValueError(f"Missing standalone header: {page}")
        diagram = ('<link rel="stylesheet" href="../../method-diagrams.css">'
                   '<script src="../../method-diagrams.js" defer></script>')
        content = content.replace(diagram, "").replace("</head>", diagram + "</head>")
        if card["id"] in {"draws", "canvas", "sprites"}:
            content = batch_page(content, page.parent)
        page.write_text(content, encoding="utf-8")

    # Bind the shared standalone bar or embedded sizing after each page initializes.
    labels = {key: module for module in modules if module["id"] not in {"car", "lighting"}
              for key, *_ in module["items"]}
    for card in {row["path"]: row for row in manifest}.values():
        if card["id"] not in labels:
            continue
        module = labels[card["id"]]
        page = BASE / card["path"]
        tag = ('<script src="../../case-page.js" defer '
               f'data-zh="{html.escape(module["title"])}" data-en="{html.escape(module["names"]["module"])}"></script>')
        content = re.sub(r'<script src="../../case-page[.]js"[^>]*></script>', '', page.read_text(encoding="utf-8"))
        # Defer in document order so each interactive report uses the same arithmetic.
        costs = '<script src="../../costs.js" defer></script>'
        content = content.replace(costs, "")
        if card["id"] not in {"arrival", "distribution", "preload", "actors", "depth", "hits", "emit", "pacing", "late"}:
            content = content.replace("<head>", "<head>" + costs, 1)
        page.write_text(content.replace("</head>", tag + "</head>"), encoding="utf-8")


def check_project_sources(projects, registry, optimization):
    """Match each gallery case to its own registered source at the pinned revision."""
    sources = {path for owner, path, receiver, _ in registry["paths"]
               if owner == "labs" and receiver == "library"}
    for row in projects:
        case = row["id"]
        owner = registry["owners"]["car" if case == "car" else "labs"]
        if (owner["repo"], owner["ref"]) != ("qinbatista/" + row["repo"], row["revision"]):
            raise ValueError(f"Check the source revision for {case}")
        if case == "car":
            continue
        path = row["source"]
        if (not path.startswith(f"examples/unity-labs/{case}/") or path not in sources
                or not (optimization / path).is_dir()):
            raise ValueError(f"Check the source directory for {case}")


def add_lighting_references(directory):
    source = json.loads((HERE / "lighting.json").read_text(encoding="utf-8"))
    car = directory["owners"]["car"]
    root = f"https://github.com/{car['repo']}/blob/{car['ref']}/"
    consumer = "unity-performance-skill/assets/CaseLibrary/projects/car/methods.js"
    refs = directory["references"]
    refs.append(dict(title="UnityCar · Twelve lighting checks", used=[consumer],
                     url=root + "README.md#twelve-lighting-checks"))
    for number, (title, path) in enumerate(source["notes"].items(), 1):
        refs.append(dict(title=f"UnityCar {number:02} · {title}", used=[consumer],
                         url=root + quote(path), lightingNote=number))
        directory["paths"].append(["car", path, "car", "README.md"])
    for title, url in source["manual"].items():
        refs.append(dict(title=f"Unity 6.7 · {title}", url=url, used=[consumer]))


PHYSICS_GUIDE = "unity-code-skill/references/many-object-physics.md"
PHYSICS_SOURCE = "unity-code-skill/assets/GamePhysics/Editor/GamePhysics.cs"
PHYSICS_RECEIPT = "unity-code-skill/assets/GamePhysics/Verification.json"


def physics_timings(web=False):
    """Only show workloads and precision recorded in the shared reference."""
    guide = (HERE.parents[1] / PHYSICS_GUIDE).read_text(encoding="utf-8")
    editor, player = guide.split("## Measured costs\n", 1)[1].split("\n\nSingle-threaded", 1)
    section = player.split("\n\nMac **Player**", 1)[0] if web else editor
    table = section.split("| Bodies | Rigidbody | Unity Physics | Rigidbody2D | PhysicsCore2D |", 1)[1]
    rows = [line.strip("| ").split(" | ") for line in table.splitlines() if re.match(r"^\| \d", line)]
    # The WebGL record also holds 2,000 bodies. Show the four workloads both targets share.
    counts = ["1,000", "5,000", "10,000", "20,000"]
    rows = [row for row in rows if row[0] in counts]
    assert [row[0] for row in rows] == counts
    return [(count, *map(float, values)) for count, *values in rows]


def drop_timings(receipt):
    """Use captured workloads without interpolating between them."""
    probe = receipt["cases"]["GamePhysics.DropStepCosts"]
    observations = probe["observations"]
    if probe["result"] != "Passed" or observations[-1] != "CPU Apple M3 Max":
        raise ValueError("Check the settled drop measurements and machine label")
    costs = {}
    for line in observations[:-1]:
        prefix, size, mode, samples, frequency, values = line.split()
        ticks = [int(t) for t in values.split(",")]
        key = (int(size), mode)
        if (prefix != "DROP" or samples != "256" or int(frequency) <= 0 or len(ticks) != 10
                or min(ticks) <= 0 or key in costs):
            raise ValueError(f"Invalid settled drop measurement: {line}")
        costs[key] = round(statistics.median(ticks) * 1_000_000 / (int(samples) * int(frequency)), 3)
    if set(costs) != {(n, mode) for n in (24, 1024) for mode in ("Awake", "Sleeping", "Fixed", "Scan", "Grid")}:
        raise ValueError("Incomplete settled drop comparison")
    return costs


def vault_lesson():
    """Build the map benchmark from the released Player readings."""
    proof = json.loads((BASE / "demos/assets/vault.json").read_text(encoding="utf-8"))
    labels = {"local": "本地随包", "direct": "远程直载", "download": "大厅预下载",
              "cached": "缓存回访", "mini": "本地 1024"}
    visits = [visit for run in proof["runs"] for visit in run]
    assert len(proof["runs"]) == 3 and len(visits) == 45
    assert all(v["same"] and v["pickups"] == 3 and v["retired"]["textures"] == 0 for v in visits)
    sizes, opened, fetched = {}, {}, {}
    for route in labels:
        rows = [v for v in visits if v["route"] == route]
        assert len(rows) == 9
        sizes[route], = {v["visible"]["textureBytes"] for v in rows}
        fetched[route], = {v["received"] for v in rows}
        opened[route] = statistics.median(v["openMs"] for v in rows)
    assert len(set(sizes[r] for r in labels if r != "mini")) == 1
    assert fetched["direct"] and not fetched["cached"] and opened["download"] < opened["direct"]
    observed = proof["serverResponseBodyBytes"]
    assert len(observed) == 18 and set(observed) == {proof["bundleBytes"]["remote"]}
    preload = statistics.median(v["downloadMs"] for v in visits if v["route"] == "download")
    fields = dict(PRELOAD=f"{preload:.1f}", DIRECT=f"{opened['direct']:.1f}", DOWNLOAD=f"{opened['download']:.1f}",
                  CACHED=f"{opened['cached']:.1f}", LOCAL=f"{opened['local']:.1f}", SMALL=f"{opened['mini']:.1f}",
                  FETCHED=f"{fetched['direct']/1024:.1f}", FULL=f"{sizes['local']/2**20:.3f}",
                  MINI=f"{sizes['mini']/2**20:.3f}")
    template = (HERE / "vault.html").read_text(encoding="utf-8")
    return re.sub(r"__([A-Z]+)__", lambda m: fields[m[1]], template)


def build(owner):
    modules, guides = read_modules()
    demo_modules = {key: module.get("players", {}).get(key, module["id"])
                    for module in modules for key, *_ in module["items"]}
    template = (HERE / "lab.html").read_text(encoding="utf-8")
    # Loading examples own their one caption and controls, including when embedded.
    loading = (HERE / "loading.html").read_text(encoding="utf-8")
    compact = re.sub(r"<main>.*?</main>\n", lambda _: loading, template, count=1, flags=re.S)
    compact = compact.replace('<script src="../../rule-diagrams.js" defer></script>', '')
    comparisons = read_comparisons()
    results = json.loads((owner / "examples/performance-cases/Verification.json").read_text(encoding="utf-8"))["cases"]
    recorded = {}
    cards = []
    group = "runtime"

    def page(slug, title, mark, source, pick, items, measure, labels, unit, formula, limit,
             calculation="", slider=None, player=None):
        assert all(slug != card["id"] for card in cards)
        model = dict(source=source, pick=pick, items=items, measure=measure, labels=labels.split("|"),
                     unit=unit, formula=formula, limit=limit, range=slider)
        assert len(model["labels"]) == 2 and items
        # The grouped installer excludes Cache directories on every platform.
        folder = BASE / "rules" / ("webgl-cache" if slug == "cache" else slug)
        folder.mkdir(parents=True, exist_ok=True)
        info = comparisons[slug]
        module = demo_modules[slug]
        if not (BASE / "demos" / f"{module}.js").is_file():
            raise FileNotFoundError(f"Missing {module} demonstration for {slug}")
        style = '<link rel="stylesheet" href="../../demos/batch/demo.css">' if module == "batch" else ""
        if module == "assets":
            style = '<link rel="stylesheet" href="../../demos/assets/vault.css">'
        if source.startswith("demos/batch/course/"):
            model["capture"] = True
        if player:
            model["player"] = player
        values = dict(CASE=slug, MODULE=module, STYLE=style, TITLE=html.escape(title),
                      METHOD=html.escape(guides[slug]), MARK=html.escape(mark),
                      SCENE=html.escape(info["scene"]), CHECK=html.escape(info["check"]),
                      MODEL=json.dumps(model, ensure_ascii=False, indent=1).replace("</", "<\\/"),
                      CALCULATE=calculation)
        values["EXTRA"] = (
            '<div class="row"><label for="share">每秒达到该耗时的帧</label>'
            '<output for="share" id="portion"></output></div>'
            '<input type="range" id="share" min="0" max="100" value="50">'
            if slug == "pacing" else "")
        if module == "assets":
            values.update(VAULT=vault_lesson() if slug == "load" else "", PICK=html.escape(pick))
        markup = compact if module == "assets" else template
        text = re.sub(r"__([A-Z]+)__", lambda m: values[m[1]], markup)
        (folder / "index.html").write_text(text, encoding="utf-8")
        cards.append(dict(id=slug, title=title, group=group, mark=mark, path=(folder / "index.html").relative_to(BASE).as_posix(),
                          source=source.splitlines()[0]))

    def companion(slug, method):
        name, = (k for k in results if k.split(".")[1].startswith(method))
        case = results[name]
        assert case["result"] == "Passed" and name not in recorded
        recorded[name] = slug
        return name, case

    def runtime(slug, method, title, pick, items, measure, labels, unit, formula, limit,
                calc="", slider=None, mode="演算"):
        name, case = companion(slug, method)
        if not case["observations"]:
            # These tests verify behavior without recording performance counters.
            mode = "断言"
        source = "examples/performance-cases/Verification.json\n" + name + "\n" + "\n".join(case["observations"])
        page(slug, title, "Unity 记录 · " + mode, source, pick, items, measure, labels, unit, formula, limit, calc, slider)
        cards[-1]["replay"] = name

    runtime("hud","HudRefreshes","弹药变化才刷新 HUD","统计范围",
            [["可见 60 帧",60,2,""],["含重挂和换源",2,4,""]],
            "HUD 写入","逐帧写入|按需写入","次","可见期写入 = 首次同步 1 次 + 实际变化次数。",
            "记录中弹药从 7 变为 6，重复设置 6 未触发刷新。重新挂载读到 5，切换来源读到 12。",
            """b=1+x;
if(i){a=b;b+=2;formula+=' 重挂与换源额外同步两次。'}
note=i?'重新挂载和切换弹药来源，各同步一次。':x===1?'初始同步一次，弹药 7 → 6 再写一次。':'初次同步 1 次，之后按实际变化写入。';""",
            ["实际数值变化",0,60,1,1," 次"])
    runtime("pool","PrewarmedProjectiles","按并发上限预热弹丸","每波发射",
            [["2 发",16,2,""],["4 发",32,4,""],["8 发",64,8,""]],"创建次数变化","逐发创建|预热复用","次",
            "逐发创建 = 波数 × 每波弹数。波间全部归还，池只需容纳一波。",
            "实测 8 波共命中 16 次，创建从 16 次变为 2 次。池满和旧回调另有校验。",
            "b=[2,4,8][i];a=b*x;note='波间无重叠，每波归还 '+b+' 个对象。';",["发射波数",1,20,1,8," 波"])
    runtime("alloc","ColdGrowth","复用筛选列表","筛选阶段",
            [["稳定运行",128,0,"两组各筛选 64 次，校验和均为 1,658。"],["首次扩容",0,1,"空操作与一次冷筛选，单独观察首次扩容。"]],
            "GC.Alloc 事件","临时列表|预热复用","次","64 次筛选，统计当前线程的分配事件。",
            "单次冷启动独立采样，不与 64 次筛选求差。",
            "if(i)formula='空操作记录 0 次，首次筛选扩容记录 1 次。';",mode="实测")
    runtime("active","ActiveSetMatches","只更新活跃角色","16 轮更新",
            [["回放",2048,45,"16 次更新后位置和顺序一致。"],["全部激活",2048,2048,"全部活跃时跳过空槽没有收益。"]],
            "访问槽位变化","遍历全部|活跃列表","次","总槽位 = 128 × 16。活跃列表只访问实际参与者。","回放共访问 45 个活跃槽位。全部激活是边界演算。")
    runtime("logs","DisabledDiagnostics","先判断再拼日志","日志开关",
            [["关闭",128,0,"关闭日志时，不再为每个角色拼字符串。"],["开启",128,128,"开启状态的批量调用数为演算。"]],
            "格式化调用变化","提前拼接|按开关拼接","次","调用数 = 角色数 × 每个角色的日志次数。","实测禁用时 128 次变为 0，启用时验证了一条消息能到达。",
            "a=x;b=i?x:0;",["角色数量",1,512,1,128," 个"])
    runtime("tint","SharedSpriteMaterial","不同颜色共用材质","角色状态",
            [["同时显示",2,1,"点红色角色退场，点绿色看材质。"],["移除红色",1,1,"绿色角色仍用原材质。"]],
            "材质份数","逐个克隆|共享材质","份","左侧按每个角色一份材质估算。右侧两人都引用同一个 sharedMaterial。","Unity 断言验证染色和退场后的材质绑定，未测绘制次数或内存。")
    # The companion command remains an independent Editor check. Player values come from the game.
    receipt = "demos/assets/addressables.json"
    records = json.loads((BASE / receipt).read_text(encoding="utf-8"))
    platform = records
    runs = platform["runs"]
    samples = [s for run in runs for s in run["samples"]]
    medians = [statistics.median(col) for col in zip(*samples, strict=True)]
    target = platform["target"]
    badge = "M3 Max" if target == "Apple M3 Max" else target
    for run in runs:
        assert len(run["samples"]) == 9
        assert all(len(row) == 4 and min(row) > 0 for row in run["samples"])
        assert run["events"][-1] == "PASS released=True"
        assert any(line.startswith("late order=21 staleReleased=1") for line in run["events"])
        assert len(run["catalog"]) == 5
    timing = f"{len(runs)} 次启动，每次 9 轮。含首轮，按列取中位数。"
    context = f'{target} · {platform["player"]}\nUnity {records["unity"]} · Addressables {records["addressables"]}'
    game = records["behavior"]
    peak = max(frame[2] for run in records["runs"] for group in run["frames"].values() for frame in group)
    context += (f'\n关卡复测 · 原场景直放 {len(game["pickupSteps"])} 个拾取物，副本复用一个本地预制体。'
                f'两版首玩和重开都在第 {game["dockedAt"]} 步入闸，剩余 {game["secondsLeft"]:.2f} 秒。'
                f'截图最大单通道差 {peak}/255。图中角色是流程示意。')
    count = len(samples)

    def addressable(slug, method, pick, items, measure, labels, unit, formula, limit, observed,
                    calculation="", slider=None, **player):
        name, _ = companion(slug, method)
        mode = "断言" if slug in {"leases", "late"} else "实测"
        detail = f"{receipt}\n{context}\n{observed}\nEditor 另测 · {name}"
        player["label"] = f"{badge} {mode}"
        page(slug, comparisons[slug]["scene"], "Unity 记录 · " + mode, detail, pick, items, measure, labels, unit, formula, limit, calculation, slider, player)
        cards[-1].update(replay=name, local=True, download="addressables.json")

    addressable("load", "ColdLoadAndWarm", "选择操作",
                [["同键读取", *medians[:2], "卸载后重新读取要等待本地包。保留源句柄，同键命中同一预制体。"],
                 ["克隆和激活", *medians[2:], "在未激活的父节点下克隆两个实例，再启用父节点。两边都是两个实例的总耗时。"]],
                "操作耗时", "包已卸载|持有源句柄", "ms",
                timing + "计时包含异步等待，初始化单列。系统磁盘缓存未清空。",
                "保留句柄会延长资源驻留。不要把局部读数当作关卡提速。",
                timing + "本地包，无网络。主机存在后台负载。\n" +
                "卸载后读取范围 " + str(min(s[0] for s in samples)) + "–" + str(max(s[0] for s in samples)) + " ms",
                "if(x){[a,b]=model.player.samples[x-1].slice(i*2,i*2+2);}",
                ["实测样本", 0, count, 1, 0], samples=samples)
    aliases = ["水晶矿洞的地图放本地还是远程？", "同一预制体，重载还是复用", "缓存与实例化", "Cache & Clone", "缓存与实例化 · Cache & Clone"]
    cards[-1].update(source="demos/assets/vault.json", download="vault.json", aliases=aliases)
    addressable("leases", "InstantiatedPeers", "释放顺序",
                [["召唤两只",2,2,"两个实例各有自己的句柄，共用一份精灵。"],
                 ["释放 A",2,1,"A 已销毁，B 的精灵和灯光仍有效。目标包还在。"],
                 ["再释放 B",2,0,"两个实例都已销毁。目标包退出已加载列表。"]],
                "存活句柄", "初始持有|当前持有", "个",
                "每次 InstantiateAsync 对应一次 ReleaseInstance。不要再对同一份实例句柄调用 Release。",
                "普通 Instantiate 的克隆只需 Destroy，源句柄由持有人归还。",
                "\n".join(row for row in runs[0]["events"] if row.startswith("peer ")))
    addressable("late", "ClosedRequest", "返回结果",
                [["旧请求",1,0,"实测新请求先返回。旧实例到达时编号已过期，立即交还。"],
                 ["新请求",1,1,"新实例继续显示，旧回调没有清除它。"]],
                "保留结果", "本次返回|本次保留", "个",
                "请求 1 读取未加载的目标，关页重开后请求 2 读取已持有的目标。先后顺序由实际回调记录。",
                "切换回调顺序只改变示意图。",
                "\n".join(row for row in runs[0]["events"] if row.startswith("late ")))
    addressable("bundle", "LightweightCatalog", "访问阶段",
                [["选关",1,0,"直接引用会带入目标包。只存键时，两次进入都没有加载它。"],
                 ["进矿洞",0,1,"只存键的目录保持打开，按键请求后目标包才出现。"],
                 ["退出矿洞",1,0,"归还所选资源的句柄，目录仍有效，目标包已卸载。"]],
                "已加载的目标包", "直接引用|只存地址", "个",
                "只统计这个可选包。直接引用与只存键的硬依赖为 1 和 0，运行时加载不会改写依赖。",
                "推迟加载把等待移到选中时，频繁切换时要复查重复卸载。",
                "\n".join(runs[0]["catalog"]), visits=runs[0]["catalog"])
    runtime("tail","MatchedTicks","背包求和的耗时分布","选择统计量",
            [["中位数",3.2,0,"中位数读数为 0，低于计时分辨率。"],["P95",4,2.8,"128 次采样的尾部耗时。"],["最慢",8.1,3.6,"最慢样本分别出现在第 43 与 80 轮。"]],
            "单次操作耗时差","全量扫描|活跃区间","μs","排序后选同一统计量，128 次输出逐次对照。","只计目标操作。总访问量 524288 → 65984。",mode="实测")
    runtime("passes","CombinedShader","合并光核与光环","目标数量",
            [["原始 8 个",16,8,"Metal 实测 836 个重叠像素。"],["翻倍演算",32,16,"16 个命中点只作演算。"]],
            "提交次数变化","分开绘制 · 2 Pass|合并绘制 · 1 Pass","次","每个命中点单独绘制光核和光环需要两次提交，合并后只需一次。","8 个命中点实测最大 R/G 差为 1.788139 × 10⁻⁷，B/A 单独校验。未测 GPU 耗时。")
    runtime("hits","SharedImpact","多个命中特效共用一个宿主","相机状态",
            [["命中时",160,160,"红、绿、蓝命中同时可见。"],["镜头右移",160,240,"镜头右移，原本靠右的蓝点出现在画面左侧。"],["生命周期结束",160,0,"粒子全部回收。"]],
            "蓝点可见性","初始画面|当前画面","px","按颜色统计命中特效覆盖的像素。","镜头移动改变可见面积，像素数变化不代表性能收益。",mode="实测")
    runtime("emit","WorldSpaceEmitter","发射器移动后保留旧爆点","回放进度",
            [["第二次爆发",2,2,"红点在 −1 发射，宿主移到 4，绿点在 +1 发射。"],["全部过期",2,0,"粒子到期后全部消失。"],["再次爆发",2,1,"同一宿主可再次使用。"]],
            "当前存活粒子","最初两次|当前存活","个","存活量 = 累计发射 − 到期数量。","记录验证位置与回收，不表示耗时节省。")
    receipt = json.loads((HERE.parents[1] / PHYSICS_RECEIPT).read_text(encoding="utf-8"))
    fixture = (HERE.parents[1] / PHYSICS_SOURCE).read_bytes().replace(b"\r\n", b"\n")
    if receipt["fixtureSha256"] != hashlib.sha256(fixture).hexdigest():
        raise ValueError("Refresh the Game Physics behavior checks for the current fixture")

    # Gameplay is a single stage. Keep the benchmark visible without changing the replay.
    timings = physics_timings()
    player = physics_timings(web=True)
    costs = drop_timings(receipt)
    template_scene = (HERE / "physics.html").read_text(encoding="utf-8")

    def game(key, method, probe, title, caption, columns, rows, evidence, source, *,
             choices=(), aliases=(), highlight=(), web=()):
        name, case = companion(key, method)
        target = "examples/performance-cases/Verification.json"
        link = dict(replay=name)
        if probe:
            target = PHYSICS_RECEIPT
            test = "GamePhysics." + probe
            observed = receipt["cases"][test]
            assert observed["result"] == "Passed" and observed["observations"]
            link = dict(probe=test, relatedReplay=name)
            if key in {"world", "chunk"}:
                target = PHYSICS_GUIDE + "#measured-costs"
        if key == "grid":
            assert case["observations"] == ["All pairs=1378, candidates=70, confirmed=68."]
        info = comparisons[key]
        controls = ""
        if key == "chunk":
            controls += '<button id="lane" title="换一条球道发射">换球道</button>'
        if choices:
            controls += '<select id="mode" aria-label="场景条件">' + "".join(
                f'<option value="{value}">{html.escape(label)}</option>' for value, label in choices) + '</select>'
        def cells(values, header=False):
            result = []
            for j, value in enumerate(values):
                tag = "th" if header or j == 0 else "td"
                props = ' scope="col"' if header else ' scope="row"' if j == 0 else ""
                if not header and j in highlight:
                    props += ' class="best"'
                result.append(f'<{tag}{props}>{html.escape(str(value))}</{tag}>')
            return "<tr>" + "".join(result) + "</tr>"

        body = []
        for row in rows:
            if key in {"world", "chunk"}:
                highlight = [1 if row[1] < row[2] else 2]
            if key == "pickup":
                highlight = [i for i in (1, 2) if row[i] == min(r[i] for r in rows)]
            body.append(cells(row))
        # A second body holds the same workloads on another target. The page shows one at a time.
        targets = ""
        if web:
            player = []
            for row in web:
                highlight = [1 if row[1] < row[2] else 2]
                player.append(cells(row))
            targets = ('<tbody data-target="WebGL" data-caption="单线程 · 毫秒 / 步" data-opening="多线程 · 毫秒 / 步" hidden>'
                       + "".join(player) + "</tbody>")
        mark = "Unity 记录 · " + ("断言" if key in {"actors", "depth"} else "实测")
        fields = dict(CASE=key, SCENE=info["scene"], METHOD=guides[key], CHECK=info["check"],
                      MARK=evidence, SOURCE=mark + " · " + source, CAPTION=caption, CONTROLS=controls,
                      HEAD=cells(columns, True), ROWS="".join(body), TARGETS=targets)
        page = re.sub(r"__([A-Z]+)__", lambda m: fields[m[1]], template_scene)
        file = BASE / "rules" / key / "index.html"
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_text(page, encoding="utf-8")
        cards.append(dict(id=key, title=title, group=group, mark=mark,
                          path=file.relative_to(BASE).as_posix(), source=target, **link))
        if aliases:
            cards[-1]["aliases"] = list(aliases)

    profile = "Unity 6000.7 · 固定步长 1/60 秒，预热 60 步。另用 64 对物体核对接触。"
    game("chunk", "ChunkJob", "ManyBodies3D", "3D 大量碰撞要用 ECS 吗", "M4 编辑器 · 毫秒 / 步",
         ["球数", "Rigidbody", "ECS"], [(n, a, b) for n, a, b, _, _ in timings],
         "测试条件", profile, choices=[("rigid", "Rigidbody"), ("ecs", "Unity Physics")],
         web=[(n, a, b) for n, a, b, _, _ in player])
    game("world", "ComponentAndLow", "ManyBodies2D", "2D 大量碰撞选哪套求解器", "M4 编辑器 · 毫秒 / 步",
         ["球数", "Rigidbody2D", "PhysicsCore2D"], [(n, a, b) for n, _, _, a, b in timings],
         "测试条件", profile + " PhysicsCore2D 使用独立的 2D 世界，接入时无需 ECS。",
         choices=[("core", "PhysicsCore2D"), ("classic", "Rigidbody2D"), ("mixed", "混用底板")],
         aliases=["Physics 2D", "2D 批量碰撞 · Physics 2D", "Physics Core 2D"],
         web=[(n, a, b) for n, _, _, a, b in player])
    methods = [("禁止休眠", "Awake"), ("允许休眠", "Sleeping"), ("静态", "Fixed"),
               ("停算＋遍历", "Scan"), ("停算＋网格", "Grid")]
    game("pickup", "PickupReservation", "SettledDrops", "道具落稳后，哪种方式省时", "M3 Max 编辑器 · 微秒 / 步",
         ["落稳后", "24 枚", "1,024 枚"], [(label, costs[24, k], costs[1024, k]) for label,k in methods],
         "全部方案与测试条件", "Unity 6000.7 · 动画演示 12 枚。每组 10 轮，每轮 256 步，取每步平均耗时的中位数。",
         choices=[("scan", "遍历拾取"), ("grid", "网格拾取")])
    game("depth", "PlanarDots", None, "平面碰撞与深度偏移", "Unity Physics · 3D 射线",
         ["射线深度", "路径位置", "结果"], [("Z = 0", "25%", "命中"), ("Z = 0.5", "—", "错过")],
         "验证方法", "Unity · SimulationCases.PlanarDotsColliderRequiresMatchingDepth",
         choices=[("center", "对齐靶心"), ("offset", "偏移 0.5")])
    game("actors", "SmallAuthored", "BodyRoles", "刚体该用哪种类型", "场景物体与刚体类型",
         ["物体", "驱动方式", "Body Type"], [("石桥","固定","Static"), ("货箱","受力","Dynamic"),
         ("升降台","脚本","Kinematic")], "验证方法", "Unity 6000.7 · GamePhysics.BodyRoles。单独测试时，推箱只需 1 个动态刚体。", highlight=[2])
    game("grid", "SweptGrid", None, "扫掠网格筛选碰撞对", "Unity · 53 个物体",
         ["碰撞对", "全量", "扫掠网格"], [("送入精查","1,378","70"), ("确认命中","68","68")],
         "验证方法", "Unity · SimulationCases.SweptGridMatchesAllPairsAcrossCellBoundaries",
         choices=[("sweep","扫过路径"), ("end","只查终点")], highlight=[2])
    assert set(recorded) == set(results)
    water = json.loads((owner / "examples/performance-cases/WaterReuse.json").read_text(encoding="utf-8"))["costs"]
    assert water["cold"]["casts"] == water["warm"]["casts"] == 4
    page("water","连续水花复用显存资源","Unity 记录 · 实测","examples/performance-cases/WaterReuse.json",
         "资源类型",[[label,water["cold"][key],water["warm"][key],"4 次施放之间，空闲求解步数均为 0。"] for label,key in
                      [("求解器","solverOwners"),("纹理","filmTextures"),("粒子缓冲","particleBuffers")]],
         "不同资源实例数","每次重建|连用四次","份","按资源身份去重，比较四次施放。","复用后仍须在最后一次使用结束时释放。")

    group = "deploy"
    floor = "examples/webgl-floor/README.md"
    delivery = "examples/webgl-delivery/README.md"
    base = "unity-performance-skill/references/"
    def table(doc, prefix):
        line, = (s for s in (owner / doc).read_text(encoding="utf-8").splitlines() if s.startswith("| " + prefix + " |"))
        return [v.strip() for v in line.strip("|").split("|")[1:]]
    def sizes(label):
        return [int(x.replace(",","")) for x in table(floor,label)]
    def lesson(key, title, source, pick, rows, measure, labels, unit, formula, limit,
               calc="", slider=None, mark="WebGL 实测"):
        page(key,title,mark,source,pick,rows,measure,labels,unit,formula,limit,calc,slider)

    sizesets=[("空场景","Lowest observed clear"),("单网格","Lowest observed single pass"),
              ("Canvas","Canvas, UI/Default, explicit exceptions")]
    lesson("floor","不同管线的首载响应体",floor,"绘制内容",
           [[name,*sizes(key)[2:],"同一场景，比较两条管线的首次下载。"] for name,key in sizesets],
           "首载响应体差值","Built-in|URP","B","同一编辑器、同一画面目标，对比浏览器实际收到的响应体。","三组分别构建。Canvas 使用 UI/Default 并启用显式异常。")
    lesson("versions","单网格首载的版本对照",floor,"渲染管线",
           [[label,sizes("Lowest observed single pass")[i],sizes("Lowest observed single pass")[i+2],
             "两个版本都使用单网格、单通道场景。"] for i,label in enumerate(["Built-in","URP"])],
           "首载响应体差值","Unity 6.3|Unity 6.7","B","按管线对齐相同探针，比较最低观测值。","版本与可用设置同时变化，不能把差额全归功于某一开关。")
    diffs=re.findall(r"^\| "+chr(96)+r"(\w+)"+chr(96)+r" \| ([\d,]+) \| "+chr(96)+r"(\w+)"+chr(96)+r" \| ([\d,]+) \|", (owner/floor).read_text(encoding="utf-8"), re.M)
    assert len(diffs)==5
    lesson("strip","单项构建选项的下载差额",floor,"单项实验",
           [[title,int(a.replace(",","")),int(b.replace(",","")),start+" → "+end] for title,(start,a,end,b) in
            zip(["剔除后处理变体","MaxLTO","单 Pass 材质","过滤变体","显式异常"],diffs)],
           "下载字节变化","原方案|候选方案","B","每次只对比一对已记录的输出。","URP 6.7 单通道探针。显式异常在此样例上增加 349 B。重复构建也可能波动。")
    labels=["Wi-Fi","Wi-Fi · 4×","3G","3G · 4×"]
    runs=[table(delivery,k) for k in ["wifi","wifiSlowCpu","threeGNative","threeG"]]
    def measured(i,col):
        return float(runs[i][col])
    lesson("network","只换网络看首屏",delivery,"CPU 降速",
           [[label,measured(i,3),measured(i+2,3),"20 Mbps · 40 ms → 1.2 Mbps · 400 ms"] for i,label in enumerate(["原速","降速 4×"])],
           "首屏可见时间差","Wi-Fi|3G","ms","固定 CPU 和同一发布包，改变带宽与时延。","来自单轮 1280×720 浏览器回放，不能视为真机保证。")
    lesson("cpu","只降 CPU 看交互",delivery,"固定网络",
           [[label,measured(i,5),measured(i+1,5),"操作帧率 "+runs[i][6]+" → "+runs[i+1][6]+" FPS"] for label,i in [("Wi-Fi",0),("3G",2)]],
           "操作被接受的时差","原速|CPU 降速 4×","ms","固定网络，按下鼠标 180 ms，记录到 game.started 的时间。","每个环境各一次，数值不能作为稳定提速结论。")
    lesson("cache","缓存回访省了多少时间",delivery,"网络与 CPU",
           [[s,measured(i,3),measured(i,4),"三个运行文件均为 0 B。" + ("3G 回访仍取 269 B 配置。" if i>=2 else "配置也已缓存。")] for i,s in enumerate(labels)],
           "可见时间变化","首次访问|缓存回访","ms","同一浏览器上下文返回页面。","时间包含加载与初始化。0 B 只指三个压缩文件。")
    lesson("first-use","首次使用累计下载量",delivery,"下载阶段",
           [["进游戏",4543714,4601287,"HTML 和加载器共 57,573 B。"],
            ["拾取道具",4601287,4605889,"配置 269 B，按需事件包 4,333 B。"],
            ["3G 常驻",4601287,4601287,"两组 3G 冷启动均使用常驻粒子，首次操作未追加下载。"]],
           "新增下载","运行文件|含首屏外壳","B","按实际收到的资源累计响应体字节。",
           "ZIP 包含本地内容。浏览器按需请求，响应体不含传输开销。",
           "formula=['4,543,714 + 57,573 = 4,601,287 B','4,601,287 + 269 + 4,333 = 4,605,889 B','4,601,287 + 0 = 4,601,287 B'][i];")
    lesson("saver","只下载一个兼容档",base+"webgl-tiers.md","下载策略",
           [["精简档",1200,900,"一次只取一个兼容档。"],["两档全下",1200,1950,"同时下载两档，多用 750 B。"],["原档",1200,1200,"原档保留为对照。"]],
           "首载变化","原档|当前策略","B","精简档为 50 + 750 + 100 B。共用 150 B 外壳时，双档比原档多 750 B。",
           "合成样例。只有内容和设备兼容性都通过时才能默认选择精简档。",
           "verdict=['少下载 25%','多下载 '+(b-a)+' B','下载量不变'][i];",mark="合成用例")
    lesson("budget","总量与单文件增量",base+"webgl-size.md","验收方式",
           [["总量预算",1500,1440,""],["严格验收",1500,1440,""]],
           "下载预算","原包|候选包","B","预算余量 = 限额 − 1,440 B。",
           "严格验收同时检查总量和未说明的增长。本例未提供 Wasm 增长说明。",
           """const left=x-b;
verdict=i?(left<0?'总量与增量均拦截':'拦截 · Wasm +10 B'):left<0?'超出 '+(-left)+' B':'剩余 '+left+' B';
note='总量减少 4%，'+(left<0?'仍超预算 '+(-left):'预算还剩 '+left)+' B。'+(i?'Wasm 增长未说明。':'');""",
           ["体积上限",1000,1800,1,1200," B"],"合成用例")
    # Keep the measured crop independent of the user-selected square mip estimate.
    block_title = "按压缩块估算首层大小"
    block_path = BASE / "rules/blocks/index.html"
    block_path.parent.mkdir(exist_ok=True, parents=True)
    block_view = (HERE / "blocks.html").read_text(encoding="utf-8")
    block_path.write_text(block_view.replace("__TITLE__", block_title).replace("__MARK__", "规则演算")
                          .replace("__METHOD__", html.escape(guides["blocks"])), encoding="utf-8")
    cards.append(dict(id="blocks", title=block_title, group=group, mark="规则演算",
                      path="rules/blocks/index.html", source=base+"game-saver.md"))
    lesson("pacing","按帧预算判断连续过载",base+"mobile-frame-pacing.md","目标帧率",
           [["30 FPS",40,25,""],["60 FPS",20,25,""],["120 FPS",10,25,""]],
           "连续三个一秒窗口","预算的 120%|帧耗时","ms",
           "阈值 = 1000 ÷ 目标帧率 × 1.2。慢帧耗时须严格大于阈值。",
           "假设实际帧率与目标一致。三个窗口采用相同比例，其他帧均在预算内。",
           "b=x;verdict=x>a&&share>=50?'触发过载':'未触发';note=x<=a?'耗时须严格超过 '+a+' ms。':share<50?'每秒慢帧少于一半。':'三个窗口均有 '+share+'% 的帧超过 '+a+' ms。';",
           ["帧耗时",5,65,1,25," ms"],"规则演算")
    # The course is generated by this pack. Append cases to preserve the original numbers.
    group = "render"
    course = "demos/batch/course/records.json"
    report = json.loads((BASE / course).read_text(encoding="utf-8"))
    labels = {
        "frustum": ("镜头位置", [
            ("3D 画外", "过大包围盒", "原始包围盒", "路障已完全出屏。"),
            ("3D 正面", "过大包围盒", "原始包围盒", "正面的路障仍需绘制。"),
            ("3D 边缘", "过大包围盒", "原始包围盒", "露出一角也要画。"),
            ("中心误判", "正常绘制", "强制隐藏", "只看中心点会漏画边缘。"),
            ("2D 画外", "过大包围盒", "原始包围盒", "精灵已完全出屏。"),
            ("2D 边缘", "过大包围盒", "原始包围盒", "半个精灵仍可见。"),
            ("2D 正面", "过大包围盒", "原始包围盒", "精灵仍在画面内。")],
            "Unity 按包围盒做视锥剔除。左侧故意放大边界作为对照，中心误判例外。"),
        "occlusion": ("玩家位置", [
            ("墙后", "遮挡关闭", "遮挡开启", "墙挡住了整块路障。"),
            ("绕过墙", "遮挡关闭", "遮挡开启", "绕过墙，路障重新可见。")],
            "本例为旧版烘焙路径，Unity 6.7 已弃用。新项目需在所用管线另验 GPU 遮挡。"),
        "cameras": ("相机条件", [
            ("小地图", "仍在绘制", "停用副相机", "小地图关闭，主画面不受影响。"),
            ("远处 8 m", "默认距离", "限制 8 m", "路障超出 8 米。"),
            ("近处 8 m", "默认距离", "限制 8 m", "靠近后，路障重新可见。"),
            ("近处 1.5 m", "默认距离", "限制 1.5 m", "路障隐形了，仍会挡路。"),
            ("排除图层", "包含路障", "排除路障", "主相机漏画了路障。")],
            "8 m 和 1.5 m 是路障层的裁剪距离。3D 赛道实测，2D 正交相机须另查深度。"),
        "lod": ("检查角度", [
            ("正面", "六块挡板", "单块替身", "六块挡板合成一块。"),
            ("侧面", "六块挡板", "单块替身", "检查侧面接缝。")],
            "ForceLOD 隔离层级差异。真实切换还需验证屏幕占比、过渡和阴影。"),
        "instances": ("路桩数量", [
            (f"{n} 根", "逐根提交", "实例化", f"路桩提交 {n} → 1，场景另有 7 次提交。")
            for n in (24, 6, 1)], "同一 CommandBuffer，单次 DrawMeshInstanced 对比逐次 DrawMesh。未测 GPU 耗时。"),
        "combine": ("合并范围", [
            ("同车道", "逐个绘制", "合成一组", "只合并本车道的 8 块路障。"),
            ("留子网格", "逐个绘制", "留 8 个子网格", "8 个子网格仍要画 8 次。"),
            ("跨车道", "只合本车道", "三车道全合", "画外路障多交了 192 个三角形。")],
            "Mesh.CombineMeshes，场景共 24 块路障。合并会改变剔除粒度，未计构建耗时和网格内存。"),
        "sorting": ("前后关系", [
            ("互不重叠", "交替绘制", "同图连续", "路障和宝石各画一组。"),
            ("错误重排", "路障在前", "宝石在前", "左下角的宝石挡住了路障。"),
            ("保留遮挡", "交替绘制", "单独排一颗", "先画被挡住的那颗宝石。")],
            "仅调整 SpriteRenderer.sortingOrder，贴图和材质不变。运动中会交叠的精灵必须逐段复查。"),
        "masks": ("背包状态", [
            ("矩形", "Mask", "RectMask2D", "省去模板写入和清理。"),
            ("滑动后", "Mask", "RectMask2D", "滑动后，点击范围不变。"),
            ("圆角", "圆角 Mask", "RectMask2D", "圆角漏图，保留原遮罩。")],
            "比较 uGUI Mask 与 RectMask2D。GraphicRaycaster 在两处发射指针射线，未覆盖手指拖动和所有边角。"),
        "casters": ("投影位置", [
            ("场地外", "投影开启", "投影关闭", "影子落在场外，可以关闭。"),
            ("场地内", "投影开启", "投影关闭", "路障脚下的阴影消失了。"),
            ("路障出屏", "投影开启", "投影关闭", "路障出屏，影子仍在跑道上。")],
            "固定正交相机和一盏平行光，仅切换路障 Cast Shadows。全帧计数包含阴影图及关联通道。"),
        "blit": ("受击状态", [
            ("平时", "仍做两遍", "跳过两遍", "没有闪红，跳过拷贝和合成。"),
            ("受击中", "保留闪红", "强行跳过", "受击时必须保留闪红。")],
            "实测 2D 相机。两遍分别是拷贝颜色和全屏合成。其他管线和 3D 相机须另测。"),
        "tiles": ("对照条件", [
            ("共用贴图", "两张贴图", "同一张图", "48 px 地砖共用一页。"),
            ("两张图", "逐格排序", "分块绘制", "只减少了 1 次 SetPass。"),
            ("一张图", "逐格排序", "分块绘制", "换成分块绘制没有收益。"),
            ("每格 50 px", "两张贴图", "同一张图", "放大到 50 px 后细节有差异。")],
            "14 × 4 格，16 像素原图，点采样。仅比较同一尺寸下的 Individual 与 Chunk 或两种贴图排布。")
    }
    for key, (prompt, options, caution) in labels.items():
        items = []
        for option, row in zip(options, report["cases"][key], strict=True):
            button, left, right, note = option
            a, b = (row["samples"][row[k]] for k in ("before", "after"))
            def view(sample):
                return {k: sample[k] for k in ("image", "triangles", "setPass")}
            item = [button, a["draws"], b["draws"], note, left, right, view(a), view(b), row["changed"]]
            if "points" in row:
                item.append(row["points"])
            items.append(item)
        page(key, comparisons[key]["scene"], "Unity 记录 · 实测", course, prompt, items,
             "每帧 Draw Call", "对照|测试", "次",
             "同机位预热 12 帧，再取 24 帧中位数。800 × 450，Unity 6000.7.0f1，Metal。", caution)
        cards[-1]["local"] = True
    # Append to preserve review keys and the historical browser capture URLs.
    next(card for card in cards if card["id"] == "network")["aliases"] = [
        "WebGL 首屏", "First Frame", "WebGL 首屏 · First Frame", "启动瓶颈", "Startup Cost", "WebGL startup"]
    startup = (HERE / "startup.html").read_text(encoding="utf-8")
    path = BASE / "rules/startup/index.html"
    lessons = []
    for key in ("arrival", "distribution", "preload"):
        info = comparisons[key]
        lessons.append(f'<template id="{key}"><h1>{html.escape(info["scene"])}</h1>'
                       f'<p class="method">{html.escape(guides[key])}</p>'
                       f'<p class="check">{html.escape(info["check"])}</p></template>')
        cards.append(dict(id=key, title=info["scene"], group="startup", mark="规则演算",
                          path=path.relative_to(BASE).as_posix(),
                          source="unity-performance-skill/references/local-cases.md#plan-game-startup"))
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(startup.replace("__LESSONS__", "\n".join(lessons)), encoding="utf-8")
    testing = HERE.parents[1] / "unity-testing-skill"
    kit = BASE / "demos/triage"
    kit.mkdir(exist_ok=True)
    with zipfile.ZipFile(kit / "FrameTriage.zip", "w") as bundle:
        for folder, names in (("assets/FpsReduce", ["FpsReduceCapture.cs", "FrameTriagePolicy.cs", "Usage.md"]),
                              ("scripts", ["fps_reduce.py"])):
            for name in names:
                info = zipfile.ZipInfo(name)
                info.create_system = 3
                info.external_attr = 0o100644 << 16
                bundle.writestr(info, (testing / folder / name).read_bytes().replace(b"\r\n", b"\n"),
                                compress_type=zipfile.ZIP_DEFLATED)
    for key in ("triage", "heat"):
        info = comparisons[key]
        path = BASE / f"rules/{key}/index.html"
        path.parent.mkdir(parents=True, exist_ok=True)
        template = (HERE / "triage.html").read_text(encoding="utf-8")
        text = template.replace("__CASE__", key).replace("__SCENE__", html.escape(info["scene"]))
        path.write_text(text.replace("__GUIDE__", html.escape(guides[key])).replace("__CHECK__", html.escape(info["check"])), encoding="utf-8")
        cards.append(dict(id=key, title=info["scene"], group="diagnosis", mark="Unity 记录 · 实测",
                          path=path.relative_to(BASE).as_posix(),
                          source="unity-testing-skill/references/fps-reduce.md#diagnose-frame-drops"))
    # Append new methods without renumbering pinned or bookmarked cases.
    title = next(row[1] for module in modules for row in module["items"] if row[0] == "shape")
    path = BASE / "rules/shape/index.html"
    path.parent.mkdir(parents=True, exist_ok=True)
    template = (HERE / "shape.html").read_text(encoding="utf-8")
    text = template.replace("__TITLE__", html.escape(title)).replace("__METHOD__", html.escape(guides["shape"]))
    path.write_text(text, encoding="utf-8")
    cards.append(dict(id="shape", title=title, group="art", mark="规则演算",
                      path=path.relative_to(BASE).as_posix(), aliases=["Sprite Shape", "SpriteShape", "精灵形状"],
                      source="unity-assets-skill/references/texture-intake.md#fit-a-repeat-to-a-path",
                      sourceOwner="library"))
    return cards, modules, guides


if __name__ == "__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("optimization",type=Path)
    parser.add_argument("--physics-trace", type=Path, help="Fresh PhysicsScenes.Record output")
    args=parser.parse_args()
    projects = json.loads((HERE / "projects.json").read_text(encoding="utf-8"))
    raw = (args.optimization / "site/catalog/data.js").read_text(encoding="utf-8")
    registry = json.loads(raw.removeprefix("const library = ").strip().removesuffix(";"))
    check_project_sources(projects, registry, args.optimization)
    path = BASE / "demos/physics/traces.js"
    stamp = hashlib.sha256((HERE / "PhysicsScenes.cs").read_bytes().replace(b"\r\n", b"\n")).hexdigest()
    prefix = "const physicsTrace = "
    if args.physics_trace:
        capture = json.loads(args.physics_trace.read_text(encoding="utf-8"))
        assert capture["unity"] == "6000.7.0f1" and capture["fps"] == 15
        capture["sourceSha256"] = stamp
        path.write_text(prefix + json.dumps(capture, separators=(",", ":")) + ";\n", encoding="utf-8")
    if json.loads(path.read_text(encoding="utf-8").removeprefix(prefix).strip().removesuffix(";"))["sourceSha256"] != stamp:
        raise ValueError("Replay PhysicsScenes.Record and supply --physics-trace")
    cards, modules, guides = build(args.optimization.resolve(strict=True))
    for row in projects:
        for prop in ("cover", "path"):
            if not (BASE / row[prop]).is_file():
                raise FileNotFoundError(row[prop])
    manifest = projects + cards
    assert len(set(x["id"] for x in manifest)) == len(manifest)
    number_cases(manifest)
    write_navigation(modules, guides, manifest)
    (BASE / "catalog.js").write_text("const catalog = " + json.dumps(manifest, ensure_ascii=False, indent=2) + ";\n", encoding="utf-8")
    references = {key: registry[key] for key in ("owners", "references", "paths")}
    add_lighting_references(references)
    for title, name in (("GPU texture formats", "texture-formats-reference"),
                        ("Web texture compression", "webgl-texture-compression")):
        references["references"].append(dict(title="Unity 6 · " + title,
            url=f"https://docs.unity3d.com/6000.0/Documentation/Manual/{name}.html",
            used=["unity-performance-skill/assets/CaseLibrary/platforms.js"]))
    assert all(r["url"].startswith("https://") for r in references["references"])
    (BASE / "references.js").write_text(
        "const directory = " + json.dumps(references, ensure_ascii=False, indent=2) + ";\n", encoding="utf-8")
    print(len(projects), "projects and", len(cards), "rule pages")
