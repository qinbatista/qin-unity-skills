"""Exercise task routing through the same files a grouped installation receives."""

import csv
import json
import os
import re
import shlex
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from zipfile import ZipFile

PROJECT = Path(__file__).resolve().parents[4]
RELEASE = PROJECT / "plugins/qin-unity-skills"
PACK = RELEASE / "skills"
SCRIPTS = PACK / "unity-code-skill/scripts"
sys.path.insert(0, str(SCRIPTS))

from hidden_process import hidden_process_options
from read_topic import markdown_headings, read_topic, task_sections
import optimization_link

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import operation_checks


def run_reader(*args, env=None):
    command = [sys.executable, "-B", str(SCRIPTS / "read_topic.py"), *args]
    return subprocess.run(command, cwd=PROJECT, capture_output=True, encoding="utf-8", timeout=15,
                          env=env, **hidden_process_options())


class InstalledRoutingTests(unittest.TestCase):
    def test_all_host_topic_addresses(self):
        # Verify the live companion once. Reuse that same revision for every spelling.
        companion = optimization_link.resolve()
        with patch.object(optimization_link, "resolve", return_value=companion):
            for name in json.loads((RELEASE / "skills.json").read_bytes()):
                domain = name.removeprefix("unity-").removesuffix("-skill")
                calls = ("$" + name, "$qin-unity-skills:" + name, "/qin-unity-skills:" + name, name)
                sources = [(PACK / name, "SKILL.md")]
                if name in optimization_link.DOMAINS:
                    sources.append((companion / name, "GUIDE.md"))
                menu = read_topic(domain, "#choose-an-operation", local_only=True)
                operation_checks.bind(name, menu, operation_checks.catalog())
                self.assertIn("unity-game-code-structure-design.md#use-unity-settings-first", menu, name)
                addresses = {"#choose-an-operation"}
                for owner, entry in sources:
                    for page in [owner / entry, *(owner / "references").rglob("*.md")]:
                        link = "SKILL.md" if page == owner / entry else page.relative_to(owner).as_posix()
                        addresses.add(link)
                        for heading in markdown_headings(page.read_text(encoding="utf-8").splitlines()):
                            addresses.add(link + "#" + heading.anchor)
                for link in sorted(addresses):
                    with self.subTest(skill=name, link=link):
                        expected = read_topic(domain, link, local_only=True)
                        self.assertTrue(expected.strip())
                        for call in calls:
                            self.assertEqual(read_topic(call, link, local_only=True), expected, call)

    def test_packaged_shortcuts_keep_the_full_procedures(self):
        release = read_topic("performance", "#webgl-release-and-verification")
        self.assertIn("web_content.py", release)
        for domain, page, alias, canonical in (
                ("performance", "performance-cases", "performance-cases", "unity-performance-casebook"),
                ("game-assets-list", "asset-audit", "asset-audit", "audit-individual-unity-assets")):
            link = f"references/{page}.md#"
            self.assertEqual(read_topic(domain, link + alias), read_topic(domain, link + canonical))
            with self.assertRaisesRegex(ValueError, "Unknown heading"):
                read_topic(domain, link + "nonexistent-section")

    def test_performance_routes(self):
        prompts = {
            "texture": ("降低背景图的 Max Size", "Reduce texture resolution"),
            "slice": ("按钮用九宫格固定四角", "Stretch a nine-slice panel with fixed corners"),
            "ripple": ("用 Shader 替代水波序列图", "Replace a ripple sheet with a shader"),
            "atlas": ("倒序复用旋转帧", "Play animation frames backwards"),
            "gradient": ("单列渐变重复采样", "Tile a single column gradient"),
            "caps": ("拉伸中段固定两端", "Stretch the middle strip with fixed ends"),
            "blocks": ("按压缩块估算贴图大小", "Estimate BC7 texture memory"),
            "draws": ("同材质静态网格合批", "Reduce draw calls on static meshes"),
            "canvas": ("画布纹理切换太多", "Profile Canvas rebuilds"),
            "combine": ("合并网格后子网格的绘制调用没少", "Mesh combining still leaves many submeshes"),
            "sorting": ("精灵交替绘制打断合批", "Sprite sorting order breaks batching"),
            "masks": ("优化背包滚动区域的矩形裁剪", "Reduce UI stencil mask draw calls"),
            "casters": ("关掉画面外的实时阴影能省多少绘制调用", "Check offscreen shadow casters"),
            "blit": ("受击特效结束后还在做全屏拷贝", "Skip a redundant fullscreen blit"),
            "tiles": ("瓦片地图用分块绘制能减少提交吗", "Compare Tilemap chunk and individual draw calls"),
            "frustum": ("3D 障碍物看到了它才渲染", "Cull offscreen SpriteRenderers"),
            "occlusion": ("墙后的路障还是有绘制调用", "Cull obstacles behind the wall"),
            "cameras": ("小地图关了还在渲染", "Check the minimap camera culling mask"),
            "lod": ("比较 LOD 的网格提交", "Reduce renderer count in LOD groups"),
            "instances": ("多个路桩用 GPU 实例化合批", "Compare GPU instancing for repeated poles"),
            "sprites": ("徽章图标怎么打图集", "Batch icons in a Sprite Atlas"),
            "tint": ("共享材质的精灵串色", "Avoid material clones for sprite tints"),
            "passes": ("把光环 Shader 双 Pass 合并", "Merge additive shader passes"),
            "hud": ("弹药没变还每帧刷新", "Stop polling the HUD every frame"),
            "pool": ("子弹大量实例化销毁", "Prewarm a projectile pool"),
            "alloc": ("每帧临时列表导致 GC 分配", "Avoid GC.Alloc in a filter"),
            "active": ("每帧扫描全部敌人", "Skip inactive actors in the update loop"),
            "logs": ("日志关掉后还在拼接字符串", "Avoid formatting disabled diagnostics"),
            "load": ("重复加载 Addressables 很慢", "Compare cold and warm Addressable loads"),
            "leases": ("Addressables 多实例怎样释放句柄", "Release independent Addressables handles"),
            "late": ("异步加载窗口关闭后回调才到", "Release a stale async request"),
            "bundle": ("资源包可选依赖被带进主包", "Avoid optional AssetBundle dependencies"),
            "chunk": ("3D 大量碰撞换成 ECS Physics", "Profile many 3D Rigidbody collisions"),
            "world": ("2D 大量碰撞选哪套物理", "Compare Physics 2D and PhysicsCore2D"),
            "pickup": ("2D 道具掉到地上就关掉物理", "Disable simulation when loot settles"),
            "depth": ("平面射线检测不到碰撞体，检查 Z 轴", "Raycast misses due to collider depth"),
            "actors": ("静态物体和动态刚体", "Choose Static, Dynamic or Kinematic bodies"),
            "grid": ("高速弹幕跨网格穿透", "Replace all pairs collision with a swept grid"),
            "floor": ("WebGL 空包对比 URP 和内置管线", "Compare WebGL baseline build size"),
            "versions": ("比较 Unity 版本的 WebGL 体积", "Measure WebGL size after an editor upgrade"),
            "strip": ("WebGL 裁剪多余的 shader 变体", "Test WebGL code stripping"),
            "budget": ("Wasm 压缩包超预算了", "Check per-file WebGL growth against a budget"),
            "arrival": ("进游戏联网并行登录", "Parallel login on mobile"),
            "distribution": ("进游戏时的内容分发", "Startup content delivery"),
            "preload": ("淘金热选河后场景预加载", "Preload the next scene"),
            "network": ("弱网首屏加载慢", "Compare WebGL first load on 3G"),
            "cpu": ("WebGL 弱 CPU 点击延迟", "WebGL input latency under CPU throttling"),
            "cache": ("网页第二次打开仍重复下载", "Measure a warm browser revisit"),
            "first-use": ("WebGL 外部资源延迟下载", "Trace WebGL transfers on first use"),
            "saver": ("省流模式下载了两份资源", "Data Saver downloads both tiers"),
            "heat": ("淘金热沙粒升温案例", "Gold Panner thermal check"),
            "tail": ("查偶发卡顿的 p95", "Investigate slow frame spikes at p99"),
            "pacing": ("手机发热后自适应降帧", "Check mobile frame pacing under thermal pressure"),
        }
        env = dict(os.environ, QIN_SKILLS_OFFLINE="1")
        replay = PACK / "unity-performance-skill/scripts/replay_cases.py"
        cases = subprocess.check_output([sys.executable, "-B", str(replay), "--list"], env=env,
                                        encoding="utf-8", timeout=20, **hidden_process_options())
        methods = {line.split()[0] for line in cases.splitlines() if line.strip()}
        selected = set()
        probes = set()
        for key, requests in prompts.items():
            link = optimization_link.local_view(key)
            for brief in requests:
                with self.subTest(brief=brief):
                    run = run_reader("--task", brief, env=env)
                    self.assertEqual(run.returncode, 0, run.stderr)
                    self.assertEqual(re.findall(r" site ([\w-]+) --no-open", run.stdout), [key])
                    self.assertIn(f"]({link})", run.stdout)
                    self.assertIn("Revert regressions", run.stdout)
                    lines = run.stdout.partition("```sh\n")[2].partition("\n```")[0].splitlines()
                    commands = [shlex.split(line)[2:] for line in lines]
                    self.assertEqual(len(commands), 3)
                    for args in commands:
                        self.assertTrue(Path(args[0]).is_file(), args)
                    self.assertTrue(read_topic(*commands[1][1:], local_only=True))
                    if key in {"combine", "sorting", "masks", "casters", "blit", "tiles"}:
                        self.assertEqual(commands[2], [str(replay.with_name("replay_visibility.py")), "--run", "<tagged-run>"])
                    if "--case" in commands[2] and commands[2][0] == str(replay):
                        name = commands[2][commands[2].index("--case") + 1]
                        self.assertIn(name, methods)
                        selected.add(name)
                    if commands[2][0] == str(SCRIPTS / "replay_game_physics.py"):
                        self.assertEqual(commands[2][1:3], ["--case", key])
                        self.assertEqual(commands[1][1], "code")
                        if key == "pickup":
                            self.assertEqual(commands[2][3:5], ["--case", "drop-cost"])
                        probes.add(key)
        self.assertEqual(probes, {"chunk", "world", "pickup", "actors"})
        # Effect fixtures keep their guide and replay. They have no gallery page.
        effects = {
            "Shared impacts": ("replay_cases.py", "并发受击特效复用宿主", "Share VFX Graph across multiple impacts"),
            "World-space bursts": ("replay_cases.py", "粒子跟着发射器移动", "Keep world space bursts when the emitter moves"),
            "Water resources": ("replay_fluids.py", "复用水花求解器", "Reuse water solvers without changing motion"),
        }
        for title, (script, *requests) in effects.items():
            for brief in (title, *requests):
                with self.subTest(brief=brief):
                    run = run_reader("--task", brief, env=env)
                    self.assertEqual(run.returncode, 0, run.stderr)
                    self.assertNotIn(" site ", run.stdout)
                    self.assertIn("### " + title, run.stdout)
                    guide, trial = [shlex.split(line)[2:] for line in run.stdout.splitlines() if line.startswith("python3 ")]
                    self.assertTrue(read_topic(*guide[1:], local_only=True))
                    self.assertEqual(Path(trial[0]).name, script)
                    self.assertTrue(Path(trial[0]).is_file())
                    if script == "replay_cases.py":
                        self.assertIn(trial[2], methods)
                        selected.add(trial[2])
        # Existing simulations keep their own commands without a misleading link to a solver comparison.
        older = {
            "ChunkJob": ("上千单位分块移动", "Schedule ECS jobs for swarm movement", "Move 1,200 actors in chunks"),
            "ComponentAndLow": ("隔离不同的物理世界", "Resolve contacts in the correct physics world"),
            "PickupReservation": ("两个角色同时抢拾取物", "Reserve a pickup and cancel on target loss",
                                  "一个角色移动 600 个子步，反复检查拾取状态"),
            "SmallAuthored": ("同伴角色要保持独立状态", "Keep two authored characters independent"),
        }
        for prefix, requests in older.items():
            for brief in requests:
                with self.subTest(brief=brief):
                    run = run_reader("--task", brief, env=env)
                    self.assertEqual(run.returncode, 0, run.stderr)
                    self.assertNotIn(" site ", run.stdout)
                    commands = [shlex.split(line)[2:] for line in run.stdout.splitlines() if line.startswith("python3 ")]
                    self.assertEqual(len(commands), 2)
                    self.assertTrue(read_topic(*commands[0][1:], local_only=True))
                    self.assertEqual(commands[1][:2], [str(replay), "--case"])
                    self.assertTrue(commands[1][2].startswith("SimulationCases." + prefix))
                    selected.add(commands[1][2])
        self.assertEqual(selected, methods)

    def test_transfer_checks_do_not_open_gallery_cases(self):
        checks = {
            "web_content.py": ("网页减包后检查内容一致", "Verify content parity after WebGL compression", "内容校验"),
            "webgl_checks.py": ("网页下载断线后校验重试", "Reject truncated downloads on retry",
                                "失败重试", "校验与重试", "Validation & Retry"),
        }
        for tool, requests in checks.items():
            for brief in requests:
                with self.subTest(brief=brief):
                    run = run_reader("--task", brief, env=dict(os.environ, QIN_SKILLS_OFFLINE="1"))
                    self.assertEqual(run.returncode, 0, run.stderr)
                    self.assertNotIn(" site ", run.stdout)
                    self.assertNotIn("#case=", run.stdout)
                    commands = [shlex.split(line)[2:] for line in run.stdout.splitlines() if line.startswith("python3 ")]
                    guide, check = commands
                    self.assertTrue(read_topic(*guide[1:], local_only=True))
                    self.assertEqual(Path(check[0]), PACK / "unity-performance-skill/scripts" / tool)
                    self.assertIn("--before" if tool == "web_content.py" else "--stress", check)

    def test_performance_game_signals(self):
        # Distinguish the caller and unit of work even when a nearby keyword matches another method.
        prompts = (
            ("WebGL 只下载所选画质档", ["saver"]),
            ("首次触发技能会额外下载吗", ["first-use"]),
            ("WebGL 用户第一次看到游戏需要多久", ["network"]),
            ("WebGL 首次进入游戏太慢", ["network"]),
            ("WebGL 回访流量", ["cache"]),
            ("WebGL 游戏按键延迟", ["cpu"]),
            ("WebGL 按键输入卡顿或首屏慢", ["cpu", "network"]),
            ("Investigate WebGL keyboard input lag", ["cpu"]),
            ("首次切换贴图，降低纹理导入上限并按压缩块估算", ["texture", "blocks"]),
            ("精灵已使用同一材质，减少渲染提交", ["tint"]),
            ("不同纹理的精灵优化绘制批次", ["sprites"]),
            ("Merge redundant normal passes on unlit sprites", ["passes"]),
            ("复用拾取火花，减少频繁创建和销毁", ["pool"]),
            ("拾取火花已预建精灵但反复写入和重设", ["hits"]),
            ("声呐特效重复写入", ["hits"]),
            ("声呐脉冲已使用对象池，减少空闲灯光更新", ["hits"]),
            ("减少子弹对象池和声呐脉冲的重复写入", ["pool", "hits"]),
            ("Avoid rebuilding AudioClips on every restart", ["load"]),
            ("减少启动时音效采样数组的临时分配", ["alloc"]),
            ("Hidden collectibles still update every frame", ["active"]),
            ("优化游戏的物理引擎", ["physics"]),
            ("Optimize game physics engine", ["physics"]),
            ("游戏物理引擎优化", ["physics"]),
            ("physics", ["physics"]),
            ("静态的物体设置 Static", ["actors"]),
            ("固定不动的墙需要挂刚体吗", ["actors"]),
            ("很多物体大面积碰撞", ["chunk", "world"]),
            ("Rigidbody2D.simulated = false", ["pickup"]),
            ("2D拾取物要保留触发器", ["pickup"]),
            ("脚本驱动升降平台用哪种刚体", ["actors"]),
            ("掉落物落地后还需要物理吗", ["pickup"]),
            ("Should a Rigidbody2D pickup sleep on landing?", ["pickup"]),
            ("Keep pickups simulated on moving platforms", ["pickup"]),
            ("3D ECS Physics", ["chunk"]),
            ("2D 大量圆盘碰撞", ["world"]),
            ("Compare 3D physics and Physics 2D", ["chunk", "world"]),
            ("不要优化物理引擎", []),
            ("Do not optimize 3D physics", []),
            ("画面外的精灵还在产生 Draw Call", ["frustum"]),
            ("优化网格合并和实时阴影的绘制调用", ["combine", "casters"]),
            ("Tilemap 共用图集优化合批", ["tiles"]),
            ("翻译 UI Mask 和 RectMask2D 说明", []),
            ("ScrollRect 用了 Mask，想省两次绘制", ["masks"]),
            ("Do not optimize tilemap batching", []), ("整理背包物品排序", []),
            ("不要优化遮挡剔除", []), ("翻译 GPU Instancing 的按钮标题", []),
            ("Do not change the camera culling mask", []),
            ("小地图的图标太小", []), ("隐藏角色的 AI 不更新", []),
            ("Check frustum culling and GPU instancing", ["frustum", "instances"]),
            ("WebGL 最小包和编辑器版本、代码裁剪、文件预算", ["floor", "versions", "strip", "budget"]),
            ("Track unexplained WebGL Wasm growth", ["budget"]),
            ("Check WebGL DiskSizeMaxLTO", ["strip"]),
            ("Profile the median and worst frame", ["tail"]),
            ("查帧率策略归属和节电模式", ["pacing"]),
            ("统计慢帧和移动帧预算", ["pacing", "tail"]),
            ("不要优化声呐特效，检查移动发射器的粒子", ["emit"]),
            ("WebGL 按键说明", []), ("WebGL 第一次点击", []), ("WebGL 回访用户问卷", []),
            ("不要优化，WebGL 按键延迟", []), ("声呐特效重复写入，不需要优化", []),
            ("只改九宫格按钮文字", []), ("重开后音效重复播放", []),
            ("The player moves 600 substeps", []), ("Review FPS frame capture metadata", []),
            ("Check API latency distribution", []), ("Translate audio clip creation on restart", []),
        )
        env = dict(os.environ, QIN_SKILLS_OFFLINE="1")
        for brief, keys in prompts:
            with self.subTest(brief=brief):
                run = run_reader("--task", brief, env=env)
                self.assertEqual(run.returncode, 0, run.stderr)
                internal = {"hits": "### Shared impacts", "emit": "### World-space bursts"}
                for key in internal.keys() & set(keys):
                    self.assertIn(internal[key], run.stdout)
                public = [key for key in keys if key not in internal]
                self.assertCountEqual(re.findall(r" site ([\w-]+) --no-open", run.stdout), public)
                for key in public:
                    self.assertIn(f"]({optimization_link.local_view(key)})", run.stdout)
                if not keys:
                    self.assertEqual(run.stdout, "")

    def test_draw_call_routes_preserve_art_guides(self):
        env = dict(os.environ, QIN_SKILLS_OFFLINE="1")
        for brief, heading in (("调整精灵的前后顺序", "World Sprite scale"),
                               ("把灯光阴影改成紫色", "Inspect the scene before changing lighting")):
            with self.subTest(brief=brief):
                run = run_reader("--task", brief, env=env)
                self.assertEqual(run.returncode, 0, run.stderr)
                self.assertIn(heading, run.stdout)
                self.assertNotIn("replay_visibility.py", run.stdout)
                self.assertNotIn("--no-open", run.stdout)

    def test_addressables_lifecycle(self):
        for brief in ("资源加载用的是 Addressable。帮我整理游戏应该如何优化，用真机测试。",
                      "Addressable 如何优化游戏资源加载，真机测一下",
                      "Optimize Addressables loading on a physical device",
                      "Addressables 冷加载与缓存命中，共用实例释放，关闭后回调乱序，按需加载依赖包",
                      "Addressables cold load and cache hit, release handles, stale callbacks, optional dependencies"):
            result = run_reader("--task", brief)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertEqual(re.findall(r" site ([\w-]+) --no-open", result.stdout), ["load", "leases", "late", "bundle"])
            self.assertIn("local-cases.md#check-addressables-in-a-player", result.stdout)
        for brief, key in (("真机测试 Addressables 冷加载优化", "load"),
                           ("帮我优化 Addressables 实例释放", "leases"),
                           ("优化 Addressables 下载时分包", "bundle")):
            result = run_reader("--task", brief)
            self.assertEqual(re.findall(r" site ([\w-]+) --no-open", result.stdout), [key])
        for alias in ("Addressable", "Addressables", "Asset Loading", "资源加载", "资源加载优化", "内容分发", "Content Delivery"):
            self.assertIn(" site assets --no-open", run_reader("--task", alias).stdout)

    def test_performance_module_names(self):
        path = PACK / "unity-performance-skill/assets/CaseLibrary/modules.js"
        topics = json.loads(path.read_text(encoding="utf-8").partition("=")[2].strip().removesuffix(";"))
        keys = {"texture", "batch", "runtime", "assets", "physics", "build", "web", "frames"}
        modules = {m["id"]: (m["title"], m["names"]["module"]) for m in topics if m["id"] in keys}
        self.assertEqual(modules.keys(), keys)
        for phrase in ("打开特效复用的优化案例", "Shader & VFX", "特效代码", "打开 VFX 代码"):
            result = run_reader("--task", phrase)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertNotIn(" site ", result.stdout, phrase)
        with tempfile.TemporaryDirectory() as home:
            env = dict(os.environ, HOME=home, USERPROFILE=home, QIN_SKILLS_OFFLINE="1")
            for key, (name, english) in modules.items():
                title = name + " · " + english
                for brief in (name, f"请优化{name}", f"打开{name}的优化案例", english, title):
                    with self.subTest(brief=brief):
                        run = run_reader("--task", brief, env=env)
                        self.assertEqual(run.returncode, 0, run.stderr)
                        self.assertIn(title, run.stdout)
                        self.assertIn(optimization_link.local_view(key), run.stdout)
                        self.assertEqual(re.findall(r" site ([\w-]+) --no-open", run.stdout), [key])
                        self.assertNotIn("--work", run.stdout)
                        self.assertNotIn("### [", run.stdout)
                        focus = run.stdout.split("\n\n")[1]
                        self.assertGreater(len(focus), 40)
                        self.assertNotIn("|", focus)
            self.assertIn(" site runtime --no-open", run_reader("--task", "Show scripts and memory examples", env=env).stdout)
            for brief in ("代码风格", "Code Style", "代码风格 · Code Style"):
                run = run_reader("--task", brief, env=env)
                self.assertEqual(run.returncode, 0, run.stderr)
                self.assertIn(optimization_link.local_view("style"), run.stdout, brief)
            for brief, key in (("Asset Optimization", "texture"), ("3D Lighting", "car"), ("2D 光照 · 2D Lighting", "lighting"),
                               ("Static Batching", "draws"), ("合并 Shader Pass", "passes"), ("切片优化 · Sliced", "slice"),
                               ("Fixed Ends", "caps"), ("Repeat", "gradient"), ("连续过载判定 · Sustained Overload", "pacing")):
                run = run_reader("--task", brief, env=env)
                self.assertEqual(run.returncode, 0, run.stderr)
                self.assertIn(optimization_link.local_view(key), run.stdout, brief)
            self.assertFalse((Path(home) / ".agents").exists())
        for brief, key in (("优化渲染合批，Canvas 频繁重建", "canvas"), ("帧率控制，手机发热降帧", "pacing"),
                           ("优化 WebGL 首屏，弱网下启动慢", "network"), ("脚本与内存里每帧 GC.Alloc", "alloc")):
            self.assertIn(f" site {key} --no-open", run_reader("--task", brief).stdout)
        for brief in ("无需优化资源加载", "新建游戏，优化脚本与内存", "翻译渲染合批的优化案例"):
            self.assertEqual(run_reader("--task", brief).stdout, "")

    def test_costly_frame_code_opens_the_csharp_cost_rules(self):
        heading = "## Runtime cost rules"
        for brief in ("Update 里不要用 try catch", "避免 Update 里面再用 for 循环，字符串拼接之类的", "每帧打印日志", "avoid try/catch in Update",
                      "for loop in Update every frame", "Unity 代码别用 try catch", "GetComponent inside FixedUpdate", "Remove LINQ from LateUpdate()"):
            with self.subTest(brief=brief):
                run = run_reader("--task", brief)
                self.assertEqual(run.returncode, 0, run.stderr)
                self.assertIn(heading, run.stdout)
        for brief in ("Update the login text in a loop", "翻译 Update 里的日志说明", "修改循环播放的背景音乐", "Update icons and log the result", "写一段日志说明"):
            with self.subTest(brief=brief):
                self.assertNotIn(heading, run_reader("--task", brief).stdout)

    def test_native_settings_before_scripts(self):
        shared = "references/unity-game-code-structure-design.md#use-unity-settings-first"
        animator = "references/playback-and-animator.md#choose-animator-settings"
        self.assertIn("unity-game-code-structure-design.md#use-unity-settings-first", run_reader().stdout)
        self.assertIn(shared, read_topic("code", "#choose-an-operation"))
        menu = read_topic("animation", "#choose-an-operation")
        self.assertIn(animator, menu)
        self.assertIn("../unity-code-skill/" + shared, menu)
        rule = read_topic("code", shared)
        motion = read_topic("animation", animator)
        for item in ("Play On Awake", "Before adding code", "Controller", "Manager", "ScriptableObject", "reopen"):
            self.assertIn(item, rule)
        for item in ("Speed to 0.5", "Blend Tree", "Trigger condition", "Has Exit Time", "SetTrigger", "SetFloat"):
            self.assertIn(item, motion)

        for brief in ("Configure the AudioSource component to loop on start", "用 Unity 内置组件配置刚体约束",
                      "Prefer Unity settings before scripts", "优先使用Unity的原生设置",
                      "Configure a trigger collider", "Don't change Animator, set AudioSource to loop"):
            with self.subTest(brief=brief):
                result = run_reader("--task", brief)
                self.assertEqual((result.returncode, result.stdout), (0, rule), result.stderr)
        for brief in ("Animator 的混合、速度和触发器怎么配置", "Set the Animator speed for just the hit state",
                      "不用脚本，调动画过渡和倍速", "Blend Tree thresholds and attack trigger"):
            with self.subTest(brief=brief):
                result = run_reader("--task", brief)
                self.assertEqual((result.returncode, result.stdout), (0, rule + "\n" + motion), result.stderr)
        for brief in ("翻译 Animator 的触发器", "Set animation speed in Blender", "Change network speed", "不要改动画速度"):
            with self.subTest(brief=brief):
                result = run_reader("--task", brief)
                self.assertEqual(result.returncode, 0, result.stderr)
                self.assertNotIn(rule, result.stdout)
        mixed = run_reader("--task", "Set Animator speed using GetComponent in Update").stdout
        self.assertTrue(mixed.startswith(rule + "\n" + motion))
        self.assertIn("## Runtime cost rules", mixed)

    def test_component_actions_before_scripts(self):
        rule = read_topic("code", "references/unity-game-code-structure-design.md#use-unity-settings-first")
        canvas = read_topic("ugui", "references/canvas.md#bind-an-existing-action")
        toolkit = read_topic("ui", "references/layout-and-input.md#check-buttons-and-destination-pages")
        motion = read_topic("animation", "references/playback-and-animator.md#choose-animator-settings")
        for cue in ("existing project scripts", "GameObject.SetActive(false)", "debug MonoBehaviour", "UI Toolkit"):
            self.assertIn(cue, rule)
        for cue in ("On Click", "unchecked", "Toggle.onValueChanged", "dynamic", "unbind", "other instances"):
            self.assertIn(cue, canvas)
        self.assertIn("Button.clicked", toolkit)
        for brief, sections in (
            ("给按钮加个点击事件，关掉面板", [rule]),
            ("让这个按钮不可交互", [rule]),
            ("Configure Camera", [rule]),
            ("把 Light 亮度调低", [rule]),
            ("Set the slider minimum to zero", [rule]),
            ("调整 Volume 的权重", [rule]),
            ("Configure LocalizeStringEvent", [rule]),
            ("Configure UnityEngine.UI.ScrollRect", [rule]),
            ("调整MyGame.InventoryRow", [rule]),
            ("Translate LocalizeStringEvent", []),
            ("Do not change Camera", []),
            ("不要调整 Light", []),
            ("Don't adjust the Light", []),
            ("不要调整 Light，配置 Camera", [rule]),
            ("Don't enable Camera", []),
            ("修改 Player.cs", []),
            ("Set Blender animation speed", []),
            ("Set LootView.rewardCount to 3", [rule]),
            ("直接调已挂组件的值", [rule]),
            ("Change this compent", [rule]),
            ("Set Camera.fieldOfView to 60", [rule]),
            ("设置Camera.fieldOfView为60", [rule]),
            ("Use the existing UnityEvent", [rule]),
            ("Bind Button.onClick to hide the panel", [rule, canvas]),
            ("让 uGUI 按钮关闭弹窗，不要写脚本", [rule, canvas]),
            ("Toggle.onValueChanged 控制提示框的显示", [rule, canvas]),
            ("Bind a UI Toolkit button click", [rule, toolkit]),
            ("绑定 Button.clicked", [rule, toolkit]),
            ("Wire a Canvas button to trigger the Animator", [rule, motion, canvas]),
            ("检查 uGUI 和 UI Toolkit 的按钮事件", [rule, canvas, toolkit]),
            ("不要改按钮事件", []),
            ("Translate Button.onClick", []),
            ("修改 player.cs", []),
        ):
            with self.subTest(brief=brief):
                run = run_reader("--task", brief)
                self.assertEqual((run.returncode, run.stdout), (0, "\n".join(sections)), run.stderr)
        physics = run_reader("--task", "Freeze rotation on Rigidbody2D")
        self.assertEqual(physics.returncode, 0, physics.stderr)
        self.assertTrue(physics.stdout.startswith(rule))
        self.assertIn(" site world --no-open", physics.stdout)

    def test_component_inventory_precedes_code(self):
        table = Path(__file__).parent / "fixtures/component-settings/cases.tsv"
        with table.open(encoding="utf-8", newline="") as stream:
            rows = list(csv.DictReader(stream, delimiter="\t"))
        self.assertEqual(len(rows), 836)
        self.assertEqual(len({row["type"] for row in rows}), len(rows))
        rule = read_topic("code", "references/unity-game-code-structure-design.md#use-unity-settings-first")
        self.assertEqual(sum(row["status"] == "pass" for row in rows), 700)
        self.assertEqual(sum(row["status"] == "not serialized" for row in rows), 9)
        for row in rows:
            if row["status"] not in {"pass", "not serialized"}:
                continue
            name = row["type"].rsplit(".", 1)[-1]
            with self.subTest(component=row["type"]):
                for brief in ("Configure " + name, "调整" + name):
                    self.assertEqual(next(task_sections(brief), None), rule, brief)
                if row["status"] == "pass":
                    options = row["options"].split(" | ")
                    self.assertIn(row["pick"], ("1", "2", "3", "4"))
                    self.assertEqual(options[int(row["pick"]) - 1], row["property"])
                    self.assertNotEqual(row["before"], row["actual"])
                    self.assertEqual(row["expected"], row["actual"])
                    self.assertEqual(row["files"], "P.prefab")
                else:
                    self.assertEqual(row["files"], "unscored")

    def test_a_whole_game_request_opens_the_complete_game_owners(self):
        owners, cost = "## A complete small game", "## Runtime cost rules"
        for brief in ("给老子写一个完整的小游戏", "做个接金币小游戏", "实现一个完整的玩法系统", "Write a small Unity game where a basket catches stars",
                      "build a complete game", "Implement a new gameplay system for crafting", "make a minigame"):
            with self.subTest(brief=brief):
                run = run_reader("--task", brief)
                self.assertEqual(run.returncode, 0, run.stderr)
                self.assertIn(owners, run.stdout)
                self.assertLess(run.stdout.index("## Use Unity settings first"), run.stdout.index(owners))
                self.assertIn("SOStarCatchRunData", run.stdout)
                self.assertIn(cost, run.stdout)
        for brief in ("翻译小游戏说明", "给小游戏换个图标", "解释这个小游戏的代码", "Translate the minigame title", "小游戏包体多大"):
            with self.subTest(brief=brief):
                self.assertNotIn(owners, run_reader("--task", brief).stdout)

    def test_performance_scope_and_offline_tools(self):
        for brief in ("Translate the frame pacing tooltip", "不要改子弹池", "不做合批优化",
                      "不要优化 HUD 每帧刷新", "解释 WebGL 首屏加载", "修改 UI 选项卡文案",
                      "Create a new game with a projectile pool", "Show a score label", "Skip shader passes",
                      "翻译给商店增加图标", "Translate 'optimize a 3D scene'", "做个新游戏，使用子弹池",
                      "给血条加一个 DrawCall 显示标签", "分配 UI 测试任务"):
            with self.subTest(brief=brief):
                run = run_reader("--task", brief)
                self.assertEqual((run.returncode, run.stdout), (0, ""), run.stderr)
        for brief in ("请优化这个游戏性能", "帮我排查这款 Unity 游戏的性能瓶颈", "Profile and optimize our Unity game"):
            run = run_reader("--task", brief)
            self.assertEqual(run.returncode, 0, run.stderr)
            self.assertIn("Measure a baseline", run.stdout)
            self.assertIn(optimization_link.local_view(), run.stdout)
            self.assertNotIn("#case=", run.stdout)
            self.assertEqual(len(run.stdout.splitlines()), 1)
        together = (
            ("减少日志格式化，别动子弹池", {"logs"}),
            ("复用子弹池并拒绝旧命中回调", {"pool"}),
            ("多个命中复用 VFX 宿主并检查移动发射器的粒子", {"hits", "emit"}),
            ("Profile WebGL first load and revisit", {"network", "cache"}),
            ("WebGL 弱网首屏慢，下载断网重试", {"network", "retry"}),
            ("Compare p95 frame times and thermal pacing", {"tail", "pacing"}),
            ("连续慢帧过多时判断是否降帧", {"tail", "pacing"}),
            ("Optimize broadphase collisions and reserve pickups", {"grid"}),
            ("Optimize broadphase collisions and put pickups to sleep", {"grid", "pickup"}),
            ("WebGL 内容一致性与包体预算", {"budget", "parity"}),
            ("各角色染色各用了独立的材质实例，能否共享", {"tint"}),
            ("网页版第一次点击才下载特效", {"first-use"}),
            ("Why does a WebGL effect download on the first tap", {"first-use"}),
        )
        for brief, expected in together:
            with self.subTest(brief=brief):
                run = run_reader("--task", brief)
                self.assertEqual(run.returncode, 0, run.stderr)
                internal = {"parity": "web_content.py", "retry": "webgl_checks.py",
                            "hits": "SharedImpactKeeps", "emit": "WorldSpaceEmitter"}
                self.assertCountEqual(re.findall(r" site ([\w-]+) --no-open", run.stdout), expected - internal.keys())
                for key in expected & internal.keys():
                    self.assertIn(internal[key], run.stdout)
        with tempfile.TemporaryDirectory() as home:
            env = dict(os.environ, HOME=home, USERPROFILE=home, QIN_SKILLS_OFFLINE="1")
            brief = "优化3D光照，增加界面图标，WebGL 首屏慢"
            run = run_reader("--task", brief, env=env)
            self.assertEqual(run.returncode, 0, run.stderr)
            for expected in ("Inspect the scene before changing lighting", "Pack sprites that load together",
                             "checkout unavailable", "release.json", "existing stress receipts", "--stress"):
                self.assertIn(expected, run.stdout)
            command = next(line for line in run.stdout.splitlines() if " site network --no-open" in line)
            url = subprocess.check_output([sys.executable, *shlex.split(command)[1:]], env=env, encoding="utf-8",
                                          timeout=10, **hidden_process_options()).strip()
            self.assertIn(f"]({url})", run.stdout)
            self.assertFalse((Path(home) / ".agents").exists())

    def test_icon_halo_downloads_match_the_packaged_preview_and_adapters(self):
        for archive, folders in (("ElementFrames.zip", ("ElementFrames", "WorldSpace")),
                                 ("CanvasAdapter.zip", ("CanvasFrames",))):
            expected = {}
            for folder in folders:
                owner = "unity-effects-skill" if folder == "WorldSpace" else "unity-ui-skill"
                source = PACK / owner / "assets" / folder
                for path in source.rglob("*"):
                    if path.is_file():
                        expected["Assets/" + path.relative_to(source.parent).as_posix()] = path.read_bytes()
            with ZipFile(PROJECT / "examples/element-frames" / archive) as bundle:
                self.assertCountEqual(bundle.namelist(), expected.keys())
                for path, content in expected.items():
                    self.assertEqual(bundle.read(path), content, path)

    def test_physics_only_excludes_sizing_and_lighting(self):
        for brief, case in (("只优化2D物理", "world"), ("Optimize physics in a 3D level", "chunk")):
            with self.subTest(brief=brief):
                result = run_reader("--task", brief)
                self.assertEqual(result.returncode, 0, result.stderr)
                self.assertEqual(re.findall(r" site ([a-z-]+) --no-open", result.stdout), [case])
                self.assertIn("replay_game_physics.py", result.stdout)
                for cue in ("SpriteDrawSample", "QinLight2DAudit", "Optimize a 3D scene"):
                    self.assertNotIn(cue, result.stdout)

    def test_scene_texture_size(self):
        probe = Path("unity-testing-skill/assets/SpriteDrawSample.cs")
        self.assertEqual((PACK / probe).read_bytes(), (PROJECT / probe).read_bytes())
        for brief in ("审查所有场景素材大小，哪些太清晰，哪些放大发糊", "优化素材的尺寸", "贴图太大",
                      "Check oversized sprites and blurry textures in all maps", "Review sprite sharpness"):
            with self.subTest(brief=brief):
                run = run_reader("--task", brief)
                self.assertEqual(run.returncode, 0, run.stderr)
                self.assertEqual(re.findall(r" site ([\w-]+) --no-open", run.stdout), ["texture"])
                for cue in ("Addressables", "SpriteDrawSample.Capture", "Too soft", "Too large", "both maxima",
                            "imported sprite rect", "frozen frame", "Keep unproven cases unchanged"):
                    self.assertIn(cue, run.stdout)
        for brief in ("不要调整素材大小", "给贴图增加高斯模糊", "Fix the blurry camera in a cutscene",
                      "Create a game with oversized sprites", "Skip blurry textures", "Translate sprite sharpness"):
            with self.subTest(brief=brief):
                run = run_reader("--task", brief)
                self.assertEqual(run.returncode, 0, run.stderr)
                self.assertNotIn("SpriteDrawSample.Capture", run.stdout)

    def test_path_reuse_before_sprite_size(self):
        probe = Path("unity-testing-skill/assets/SpriteShapeTrial.cs")
        self.assertEqual((PACK / probe).read_bytes(), (PROJECT / probe).read_bytes())
        for brief in ("优化山坡，弯曲后重复铺图", "用 spreadsheet 随便弯曲拉伸，还可以重复",
                      "Use SpriteShapeController", "Bend a tiled rope along a spline",
                      "Tile straight ground", "优化所有场景的素材大小", "把游戏的素材优化一下",
                      "Optimize 2D game assets"):
            with self.subTest(brief=brief):
                result = run_reader("--task", brief)
                self.assertEqual(result.returncode, 0, result.stderr)
                self.assertEqual(result.stdout.count("### Fit a repeat to a path"), 1)
                for cue in ("SpriteShapeTrial.Create", "Adaptive UV", "Tiled / Continuous",
                            "EstimatePeriods", "8.5 periods", "dependency graph"):
                    self.assertIn(cue, result.stdout)
                if "素材大小" in brief:
                    self.assertLess(result.stdout.index("EstimatePeriods"), result.stdout.index("SpriteDrawSample.Capture"))
        for brief in ("Excel spreadsheet with repeating rows", "Create a sprite sheet",
                      "不要优化地面平铺", "Skip Sprite Shape", "Translate SpriteShape",
                      "fixed corners with nine slice", "Create a new game with a tiled road",
                      "Reuse file paths", "优化素材加载速度", "Reuse paths in pathfinding"):
            result = run_reader("--task", brief)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertNotIn("SpriteShapeTrial.Create", result.stdout, brief)

    def test_sheet_margins_before_scaling(self):
        for brief in ("HUD 图集有大块透明空白", "trim transparent padding from a sprite sheet",
                      "Check transparent margins in a sprite atlas"):
            with self.subTest(brief=brief):
                run = run_reader("--task", brief)
                self.assertEqual(run.returncode, 0, run.stderr)
                for cue in ("Inspect transparent atlas margins", "rect, pivot", "edge sampling", "same gameplay camera"):
                    self.assertIn(cue, run.stdout)
                self.assertNotIn(" --no-open", run.stdout)
        for brief in ("不要优化 HUD 图集透明空白", "Trim transparent padding from a portrait", "只改图标的点击逻辑"):
            run = run_reader("--task", brief)
            self.assertEqual(run.returncode, 0, run.stderr)
            self.assertNotIn("Inspect transparent atlas margins", run.stdout)
            self.assertNotIn(" --no-open", run.stdout)

    def test_reuse_art_for_color_variants(self):
        address = "references/texture-intake.md#reuse-art-for-color-variants"
        rule = read_topic("assets", address).strip()
        for cue in ("Graphic.color", "SpriteRenderer.color", "unity-background-image-tint-color",
                    "VFX Graph", "shared shader", "unaffected", "zero new"):
            self.assertIn(cue, rule)
        for brief in ("只改血条颜色", "给按钮换个变色效果", "只改按钮右下角的颜色，其余不动",
                      "这些特效只有颜色不同，不要新增素材", "素材大部分颜色都一样，仅边框不同",
                      "UI，素材，效果什么的，如果只是颜色不同，大部分颜色都一样", "给图标换色",
                      "给图标换个颜色", "只改图标颜色，不要新增素材", "同一张图只换色", "不要新增素材只把特效换色",
                      "Recolor just the rim of this UI badge", "Same particles in different colours",
                      "Give me red and blue versions of the same skill icon",
                      "Change the icon from red to green", "Swap the palette of a spell"):
            with self.subTest(brief=brief):
                run = run_reader("--task", brief)
                self.assertEqual(run.returncode, 0, run.stderr)
                self.assertEqual(run.stdout.count(rule), 1)
                self.assertNotIn(" --no-open", run.stdout)
                self.assertNotIn("### Pack sprites that load together", run.stdout)
        for brief in ("翻译按钮换色说明", "不要修改图标颜色", "修改按钮点击逻辑", "Do not recolor the sprites",
                      "Change the console log color", "Explain sprite tinting", "Fix color space on import"):
            with self.subTest(brief=brief):
                run = run_reader("--task", brief)
                self.assertEqual(run.returncode, 0, run.stderr)
                self.assertNotIn(rule, run.stdout)
        for brief in ("Create three color variants of the same sprite", "Add two icons"):
            run = run_reader("--task", brief)
            self.assertEqual(run.returncode, 0, run.stderr)
            self.assertLess(run.stdout.index(rule), run.stdout.index("### Pack sprites that load together"))
        self.assertIn(address, run_reader().stdout)
        for domain in ("code", "assets", "ui", "ugui", "ui-art-optimization", "procedural-art",
                       "game-assets-list", "shader", "effects", "vfx", "performance"):
            with self.subTest(domain=domain):
                self.assertIn(address, read_topic(domain, "#choose-an-operation"))
        self.assertIn(address, read_topic("performance", "#review-every-unity-task"))
        self.assertIn(address, read_topic("game-assets-list", "#review-and-optimize-textures"))

    def test_implicit_sprite_atlas_work(self):
        for brief in ("给这个界面加几张图标", "打个 WebGL 包", "替换按钮图", "Add two icons", "更新 HUD.png",
                      "Build the Addressables bundles", "不改图片，打包 WebGL", "图集", "把 12 张散图合成图集",
                      "帮我合图", "把这些图标合并成一张图", "图集有没有生效", "SpriteAtlas", "make a sprite atlas"):
            with self.subTest(brief=brief):
                run = run_reader("--task", brief)
                self.assertEqual(run.returncode, 0, run.stderr)
                for cue in ("### Pack sprites that load together", "## Optimize sprite atlases",
                            "SpriteAtlasBatch.cs", "-atlasApply", "SRP Batcher", "80%", "不需要改"):
                    self.assertIn(cue, run.stdout)
        for brief in ("修改结算代码", "只改代码，调整图标的点击逻辑", "重构 WebGL 打包脚本",
                      "修改图标的点击逻辑", "修改打包脚本", "Update the sprite loader",
                      "Fix a null check in the player controller", "Code-only update to icons", "不要动图集",
                      "字体图集模糊", "修改图集加载代码", "Update the atlas loader"):
            with self.subTest(brief=brief):
                run = run_reader("--task", brief)
                self.assertEqual((run.returncode, run.stdout), (0, ""), run.stderr)
        for domain in ("assets", "ui", "ugui", "code"):
            self.assertIn("texture-intake.md#pack-sprites-that-load-together",
                          read_topic(domain, "#choose-an-operation"))
        self.assertIn("optimize-sprite-atlases", read_topic("performance", "#choose-an-operation"))
        self.assertIn("pack-sprites-that-load-together", read_topic("testing", "#test-packaging"))
        self.assertIn("pack-sprites-that-load-together", run_reader().stdout)

    def test_draw_calls_reach_the_native_replay(self):
        self.assertIn("unity-performance-skill/SKILL.md#compare-draw-calls", run_reader().stdout)
        self.assertIn("Canvas, UI Toolkit, fonts, particles", run_reader().stdout)
        menu = read_topic("performance", "#choose-an-operation")
        for section, cues in (("compare-draw-calls", ("Frame Debugger", "Shadow Casters Count", "SetPass")),
                              ("audit-the-whole-frame", ("--assets", "FrameInventory", "isolate", "VFX Graph")),
                              ("compare-a-canvas", ("canvas.json", "CanvasReplay", "portrait", "raycast")),
                              ("run-the-urp-replay", ("DrawCallReplay.Measure", "draw_calls.py", "comparison.json"))):
            address = "references/draw-calls.md#" + section
            self.assertIn(address, menu)
            procedure = read_topic("performance", address)
            self.assertEqual(procedure, read_topic("qin-unity-skills:unity-performance-skill", address))
            for cue in cues:
                self.assertIn(cue, procedure)
        self.assertTrue((PACK / "unity-performance-skill/scripts/draw_calls.py").is_file())

    def test_3d_lighting_routes(self):
        task = run_reader().stdout
        lighting, = [row for row in task.splitlines() if "unity-lighting-skill/SKILL.md" in row]
        self.assertIn("3D lighting", lighting)
        self.assertIn("Global Volume", lighting)
        self.assertIn("UnityCar", lighting)
        self.assertIn("recording procedure", lighting)
        sprites, = [row for row in task.splitlines() if "Create a 2D Unity game" in row]
        self.assertIn("unity-shader-skill/", sprites)
        self.assertNotIn("unity-lighting-skill/", sprites)
        menu = read_topic("lighting", "#choose-an-operation")
        for address, controls in {
            "recording.md#record-a-lighting-comparison": ("Run Lighting.command", "FPS", "RSS", "FrameTiming"),
            "recording.md#choose-controlled-pairs": ("Distance Shadowmask", "Volume.UpdateColliders()", "Forward+"),
            "recording.md#check-the-current-inputs": ("lighting_results.py", "stale", "LightingBench/Results"),
            "rendering.md#choose-a-rendering-path": ("Forward+", "Deferred+", "MSAA"),
            "illumination.md#choose-light-modes": ("Baked Indirect", "Distance Shadowmask", "Subtractive"),
            "reflections.md#find-the-control": ("Box Size", "Blend Distance", "Max Ray Length", "Linear"),
            "reflections.md#configure-the-camera-volumes": ("Volume Mask", "Priority", "Weight", "GTAO", "Falloff Distance"),
            "reflections.md#set-up-urp-screen-space-reflections": ("orthographic", "After Opaque", "WebGL"),
        }.items():
            link = "references/" + address
            with self.subTest(link=link):
                self.assertIn(f"]({link})", menu)
                section = read_topic("lighting", link)
                self.assertEqual(section, read_topic("qin-unity-skills:unity-lighting-skill", link))
                for control in controls:
                    self.assertIn(control, section)
        source = PROJECT / "unity-lighting-skill"
        for path in source.rglob("*"):
            if path.is_file() and not path.name.startswith("."):
                self.assertEqual(path.read_bytes(), (PACK / source.name / path.relative_to(source)).read_bytes())

    def test_game_lighting_2d(self):
        section = "references/common-shader-2d.md#add-2d-lighting"
        guide = read_topic("shader", section)
        for cue in ("QinLight2DAudit", "Front", "Background", "independent", "proximity", "disableLightAtRest",
                    "QinLight2DMapBuilder", "--with-lighting-tools", "Universal Render Pipeline/2D/Sprite-Lit-Default",
                    "_NormalMap", "_MaskTex", "sonar pulse", "idle, onset, peak, fade and retrigger"):
            self.assertIn(cue, guide)
        for domain in ("shader", "effects", "performance"):
            self.assertIn(section, read_topic(domain, "#choose-an-operation"))
        for brief in ("新建2D场景，优化灯光", "2D Normal Mask 灯光优化", "Optimize 2D lighting",
                      "对比 2D 声呐触发前后灯光", "Compare 2D lighting during a sonar pulse",
                      "给我优化这个二D光照", "找到游戏里面的点光源，检查２Ｄ光照",
                      "检查二维场景的前景和背景法线", "Review the Light2D targets",
                      "Inspect sprite lighting", "优化2D场景", "完善 2D light 的 Mask", "2D光照",
                      "2D Light", "优化2D的闪电", "Check 2D shadows", "Find existing 2D point lights"):
            with self.subTest(brief=brief):
                run = run_reader("--task", brief)
                self.assertEqual((run.returncode, run.stdout), (0, guide), run.stderr)
        for brief in ("生成2D Normal Map 和 Mask Map", "给精灵生成法线贴图和遮罩贴图", "补齐瓦片法线",
                      "Generate normal maps for my 2D game", "Bake a sprite mask map", "Generate 2D Mask Maps"):
            with self.subTest(brief=brief):
                self.assertIn(guide, run_reader("--task", brief).stdout)
        for brief in ("打开2D光照优化案例", "不要生成2D法线", "Generate a 3D normal map", "新建2D场景", "优化2D场景，不要动灯光",
                      "调整2D UI按钮阴影", "解释精灵灯", "Create a 2D game", "Explain 2D lighting", "测试 2D 声呐音效",
                      "Optimize a 2D level without lighting", "Review 2D inventory scripts",
                      "优化场景，不要改 2D 光照", "Optimize a 2D level, don’t modify lighting"):
            with self.subTest(brief=brief):
                run = run_reader("--task", brief)
                self.assertEqual((run.returncode, run.stdout), (0, ""), run.stderr)
        both = run_reader("--task", "优化2D光照，检查3D阴影")
        self.assertEqual(both.stdout.count(guide), 1)
        self.assertIn("## Inspect the scene before changing lighting", both.stdout)

    def test_implicit_3d_lighting_tasks(self):
        guide = read_topic("lighting", "references/scene-optimization.md#optimize-a-3d-scene")
        self.assertIn("## Inspect the scene before changing lighting", guide)
        self.assertIn("## Verify the choice", guide)
        for brief in ("新建一个3D场景", "搭建一个 Unity ３Ｄ 仓库关卡", "创建一个三维游戏",
                      "用户新创建一个场景要做3D场景的灯光优化", "给我把这个场景的光照优化到极致",
                      "3D 场景性能优化", "场景加实时光", "GI优化", "调整光照贴图",
                      "Create a 3D warehouse level", "New Unity scene", "Optimise my 3D scene",
                      "Bake indirect light", "Audit the reflection probes", "Reduce shadow GPU cost"):
            with self.subTest(brief=brief):
                run = run_reader("--task", brief)
                self.assertEqual(run.returncode, 0, run.stderr)
                self.assertEqual(run.stdout, guide)
        for brief in ("修改3D角色的动画",
                      "优化 3D 场景的UI", "只改代码，调整光照逻辑", "新建一个3D场景，不要动灯光",
                      "给按钮加阴影", "打开3D光照优化案例", "解释 Baked GI 和 Realtime GI 的区别",
                      "Add a text shadow",
                      "Create a 3D scene without lighting", "Show the 3D lighting demo",
                      "优化3D场景，灯光保持不变", "Optimize a 3D level, don't change the lights",
                      "Create a light theme for the settings menu"):
            with self.subTest(brief=brief):
                run = run_reader("--task", brief)
                self.assertEqual((run.returncode, run.stdout), (0, ""), run.stderr)
        for brief in ("新建3D场景，同时给游戏加三个 UI 图标", "Create a 3D level with UI icons"):
            with self.subTest(brief=brief):
                run = run_reader("--task", brief)
                self.assertEqual(run.returncode, 0, run.stderr)
                self.assertEqual(run.stdout.count(guide), 1)
                self.assertIn("### Pack sprites that load together", run.stdout)
                self.assertIn("## Optimize sprite atlases", run.stdout)

    def test_scene_first_lighting_optimization(self):
        router = run_reader().stdout
        row, = [line for line in router.splitlines() if "unity-lighting-skill/SKILL.md" in line]
        self.assertIn("new 3D scene", row)
        self.assertIn("static and moving objects first", row)
        menu = read_topic("lighting", "#choose-an-operation")
        guide = "references/scene-optimization.md#"
        first = guide + "inspect-the-scene-before-changing-lighting"
        self.assertLess(menu.index(first), menu.index("site car"))
        for domain in ("performance", "qin-unity-skills:unity-performance-skill"):
            for entry in ("", "#choose-an-operation"):
                self.assertEqual(read_topic(domain, entry).count(first), 1)
            for entry in ("", "#review-every-unity-task"):
                self.assertEqual(read_topic(domain, entry).count(guide + "verify-the-choice"), 1)
            self.assertEqual(read_topic(domain, "../unity-lighting-skill/" + first), read_topic("lighting", first))
        self.assertIn('read_topic.py --task', router)
        self.assertIn(guide + "verify-the-choice", read_topic("code", "../unity-performance-skill/SKILL.md#review-every-unity-task"))
        self.assertNotIn(first, read_topic("game-assets-list", "#choose-an-operation"))
        for link, required in {
            first: ("-qinInventory", "Unknown", "empty", "parent transforms", "Changing light"),
            guide + "choose-the-cheapest-acceptable-combination": ("Direct Light", "Indirect Light", "Cubemap", "moving receiver"),
            guide + "verify-the-choice": ("p50/p95", "Reject", "baseline", "missing evidence"),
            "references/rendering.md#read-a-scene-in-unity": ("qualityBlocksRealtime", "reviewBake=True", "MotionCandidate"),
        }.items():
            with self.subTest(link=link):
                text = read_topic("lighting", link)
                self.assertEqual(text, read_topic("qin-unity-skills:unity-lighting-skill", link))
                for concept in required:
                    self.assertIn(concept, text)
        commands = read_topic("lighting", guide + "choose-the-cheapest-acceptable-combination")
        self.assertLess(commands.index("Direct Light"), commands.index("Indirect Light"))
        self.assertLess(commands.index("Indirect Light"), commands.index("Cubemap"))

    def test_many_objects_and_physics_reach_one_ownership_decision(self):
        guide = "many-object-physics.md"
        choice = guide + "#choose-the-object-model"
        task = run_reader()
        self.assertEqual(task.returncode, 0, task.stderr)
        for request in ("a world full of rocks, I throw one in and the others are knocked away",
                        "many objects", "3D physics", "2D physics", "大量物体", "3D物理", "2D物理", "石头弹开"):
            with self.subTest(request=request):
                rows = [row for row in task.stdout.splitlines() if row.startswith("|") and
                        request.casefold() in row.partition(" | ")[0].casefold()]
                self.assertEqual(len(rows), 1, rows)
                self.assertIn(f"]({choice})", rows[0])

        decision = read_topic("code", "references/" + choice)
        for cue in ("ask once before writing code", "GameObject or ECS?", "five crates", "established model",
                    "few hundred", "PhysicsCore2D", "either owner", "not measured", "#jobs-and-burst"):
            self.assertIn(cue, decision)
        creation = read_topic("code", "references/entity-creation.md#choose-how-to-create-objects")
        self.assertIn(choice, creation)
        self.assertNotIn("Up to a few thousand", creation)
        self.assertIn("references/" + choice, read_topic("code", "#choose-an-operation"))
        link = "../unity-code-skill/references/" + choice
        for menu in (read_topic("performance", ""), read_topic("performance", "#choose-an-operation"),
                     read_topic("qin-unity-skills:unity-performance-skill", "#choose-an-operation")):
            self.assertEqual(menu.count(f"]({link})"), 1)
        self.assertEqual(read_topic("performance", link), decision)

    def test_physics_examples_and_evidence_are_available_in_both_installs(self):
        for anchor, cues in (
            ("3d-unity-physics", ("com.unity.physics", "Baker<RockThrow>", "LocalTransform", "PhysicsVelocity",
                                  "ICollisionEventsJob", "ITriggerEventsJob", "PhysicsWorldSingleton")),
            ("2d-physicscore2d", ("Unity.U2D.Physics", "PhysicsBody.CreateBatch", "transformObject",
                                  "transformWriteMode", "GetBatchTransform", "contactHitEvents", "OnDestroy")),
            ("jobs-and-burst", ("GameObjects", "ECS", "main thread", "IJobParallelForTransform", "IJobEntity")),
            ("measured-costs", ("Editor", "Mac", "Player", "Physical iPhone", "Physical Android", "p95")),
        ):
            with self.subTest(anchor=anchor):
                link = "references/many-object-physics.md#" + anchor
                section = read_topic("code", link)
                self.assertEqual(section, read_topic("qin-unity-skills:unity-code-skill", link))
                for cue in cues:
                    self.assertIn(cue, section)
                if anchor.startswith(("2d-", "3d-")):
                    self.assertEqual(section.count("~~~csharp"), 1)

    def test_mass_spawning_reaches_one_creation_decision(self):
        address = "references/entity-creation.md#choose-how-to-create-objects"
        decision = read_topic("code", address)
        for cue in ("CreateEntity(archetype, count)", "Instantiate(prefab, count)", "SceneSystem.LoadSceneAsync",
                    "EntityCommandBuffer", "GameObjects"):
            self.assertIn(cue, decision)
        menu = read_topic("code", "#choose-an-operation")
        self.assertIn(address, menu)
        rows = [line for line in run_reader().stdout.splitlines() if "entity-creation.md" in line]
        self.assertEqual(len(rows), 1)
        for request in ("弹幕", "ECS", "baking"):
            self.assertIn(request, rows[0])
        batch = read_topic("code", "references/entity-creation.md#create-a-batch-in-code")
        self.assertIn("manager.CreateEntity(archetype, count, Allocator.Temp)", batch)

    def test_package_size_lookup_reaches_one_table(self):
        address = "references/package-size.md#look-up-a-package-size"
        self.assertIn("WebGL, all files with Brotli", read_topic("code", address))
        self.assertIn(address, read_topic("code", "#choose-an-operation"))
        rows = [line for line in run_reader().stdout.splitlines() if "package-size.md" in line]
        self.assertEqual(len(rows), 1)
        for request in ("包体大小", "空包大小", "how much does a package add"):
            self.assertIn(request, rows[0])
        performance = (PACK / "unity-performance-skill/SKILL.md").read_text(encoding="utf-8")
        self.assertIn("../unity-code-skill/" + address, performance)
        added = read_topic("code", "references/package-size.md#size-added-by-each-package")
        packages = [line for line in added.splitlines() if line.startswith("| ")][2:]
        self.assertEqual(len(packages), 41)

    def test_flowing_icon_halo_reaches_both_hosts_from_each_effect_menu(self):
        address = "references/frame-effects.md#orbit-symbols-around-an-icon"
        self.assertIn("../../unity-ui-skill/" + address, run_reader().stdout)
        recipe = read_topic("ui", address)
        for cue in ("FrameStyle.Halo", "HaloGlyph.Note", "HaloMotion.Both", "CanvasFrame", "Preview icon halos"):
            self.assertIn(cue, recipe)
        for domain in ("ui", "ugui", "vfx", "shader", "effects"):
            with self.subTest(domain=domain):
                menu = read_topic(domain, "#choose-an-operation")
                links = [s for s in re.findall(r"\]\(([^)]+)\)", menu) if s.endswith(address)]
                self.assertEqual(len(links), 1)
                self.assertEqual(read_topic(domain, links[0]), recipe)
        choices = read_topic("effects", "references/effect-space.md#classify-an-effect-by-motion")
        rows = [line for line in choices.splitlines() if line.startswith("| ")][2:]
        self.assertEqual(len(rows), 8)
        for subject in ("Persistent symbols", "filament", "Sparks", "pressure"):
            self.assertIn(subject, choices)
        simple = read_topic("ui", "references/frame-effects.md#choose-a-ui-response")
        for cue in ("Gleam", "Cooldown"):
            self.assertIn(cue, simple)

    def test_whole_game_optimization_opens_the_same_per_image_review(self):
        owner = "unity-procedural-art-skill"
        address = "references/image-review.md#work-through-the-whole-game"
        menu = owner + "/SKILL.md#choose-an-operation"
        self.assertIn("../../" + menu, run_reader().stdout)
        procedure = read_topic(owner, "#choose-an-operation")
        self.assertIn(address, procedure)
        section = read_topic(owner, address)
        for cue in ["image_review.py", "--check", "--before", "--asset", "--changed", "decisions.json", "every numbered sheet"]:
            self.assertIn(cue, section)
        for domain, entry in [("game-assets-list", "#review-and-optimize-textures"),
                              ("ui-art-optimization", "#choose-an-operation")]:
            link = "../" + menu
            self.assertIn(link, read_topic(domain, entry))
            self.assertEqual(procedure, read_topic(domain, link))
        direct = "../" + owner + "/" + address
        for domain in ("performance", "ui-art-optimization", "game-assets-list"):
            self.assertIn(direct, read_topic(domain, "#choose-an-operation"))
        methods = read_topic(owner, "references/image-review.md#record-each-method")
        for name in ("repeat", "compression", "nineSlice", "reuse", "split", "shader", "animation", "delivery"):
            self.assertIn(f"`{name}`", methods)
        self.assertEqual(section, read_topic("performance", direct))
        self.assertNotIn("image_review.py", read_topic("game-assets-list", "#open-asset-review-mode"))

    def test_procedural_art_routes_begin_with_the_draw_and_reach_replay(self):
        owner = "unity-procedural-art-skill"
        self.assertIn(owner + "/SKILL.md", run_reader().stdout)
        menu = read_topic(owner, "#choose-an-operation")
        route = "../" + owner + "/SKILL.md#choose-an-operation"
        for domain in ("game-assets-list", "assets", "ui-art-optimization", "animation", "effects", "vfx", "shader", "performance"):
            self.assertIn(route, read_topic(domain, "#choose-an-operation"))
            self.assertEqual(menu, read_topic(domain, route))
        self.assertIn(route, read_topic("game-assets-list", "#review-and-optimize-textures"))
        for section, token in (("trace-the-actual-draw", "--all-effects"), ("generate-a-surface-family", "--recipe"),
                               ("verify-appearance-and-motion", "Freeze")):
            address = "references/procedural-art.md#" + section
            self.assertIn(address, menu)
            self.assertIn(token, read_topic(owner, address))
        for section, token in (("trace-frame-players", "--all-frames"), ("choose-a-replacement", "VFX Graph"),
                               ("replay-the-frame-cases", "FlipbookReplay.RunCrystal")):
            address = "references/frame-animation.md#" + section
            self.assertIn(address, menu)
            self.assertIn(token, read_topic(owner, address))
        self.assertIn("ProceduralArtReplay.CompareAurora", read_topic(owner, "references/aurora.md#replay-the-aurora"))
        self.assertIn("unity-ugui-skill/SKILL.md#choose-an-operation", menu)

    def test_shared_ui_art_routes_keep_the_existing_canvas_owner(self):
        owner = "unity-ui-art-optimization-skill"
        self.assertIn(owner + "/SKILL.md", run_reader().stdout)
        menu = read_topic(owner, "#choose-an-operation")
        for domain in ("ugui", "ui", "assets", "performance", "game-assets-list"):
            route = f"../{owner}/SKILL.md#choose-an-operation"
            self.assertIn(route, read_topic(domain, "#choose-an-operation"))
            self.assertEqual(menu, read_topic(domain, route))
        self.assertIn("unity-ugui-skill/SKILL.md#choose-an-operation", menu)
        self.assertIn("similar buttons", run_reader().stdout)
        self.assertIn("unity-game-assets-list-skill/SKILL.md#review-and-optimize-textures", menu)
        for section in ("audit-a-whole-game", "evaluate-each-family", "replay-the-public-audit"):
            address = "references/game-audit.md#" + section
            self.assertIn(address, menu)
            self.assertIn("Unity", read_topic(owner, address))
        for section in ("design-the-reusable-pieces", "extract-exact-candidates", "compare-compressed-frames-in-unity",
                        "bind-to-the-existing-renderer",
                        "measure-the-tradeoff", "replay-the-unity-example"):
            address = "references/reuse.md#" + section
            self.assertIn(address, menu)
            self.assertIn("hierarchy", read_topic(owner, address))
        for path in (PROJECT / owner).rglob("*"):
            if path.is_file() and "__pycache__" not in path.parts:
                self.assertEqual(path.read_bytes(), (PACK / owner / path.relative_to(PROJECT / owner)).read_bytes())

    def test_webgl_size_comparison(self):
        self.assertIn("WebGL size](../../unity-performance-skill/SKILL.md#choose-an-operation)", run_reader().stdout)
        route = "references/webgl-size.md#measure-each-change"
        self.assertIn(route, read_topic("performance", "#choose-an-operation"))
        self.assertIn("webgl_size.py", read_topic("performance", route))
        self.assertEqual((PACK / "unity-performance-skill/scripts/webgl_size.py").read_bytes(),
                         (PROJECT / "unity-performance-skill/scripts/webgl_size.py").read_bytes())

    def test_image_questions_start_from_actual_use_without_a_build(self):
        heading = "#review-and-optimize-textures"
        target = "../unity-game-assets-list-skill/SKILL.md" + heading
        entry = read_topic("game-assets-list", heading)
        self.assertIn(target, run_reader().stdout)
        for domain in ("assets", "performance", "ui-art-optimization"):
            self.assertIn(target, read_topic(domain, "#choose-an-operation"))
            self.assertEqual(entry, read_topic(domain, target))
        self.assertIn(heading, run_reader("game-assets-list").stdout)
        self.assertIn("review_usage.py", entry)
        self.assertIn("read-only", entry)
        for command in ("--packed", "--live", "--with-player", "review_project.py", "review_package.py"):
            self.assertNotIn(command, entry)
        for anchor in ("trace-an-image-through-the-game", "choose-the-smallest-set-that-still-works",
                       "verify-the-net-effect"):
            address = "references/image-use.md#" + anchor
            self.assertIn(address, entry)
            self.assertIn("Unity", read_topic("game-assets-list", address))
        topic = "references/game-audit.md#"
        self.assertNotIn("--with-player", read_topic("ui-art-optimization", topic + "audit-a-whole-game"))
        self.assertIn("--with-player", read_topic("ui-art-optimization", topic + "run-native-comparisons"))
        self.assertIn("--live", read_topic("game-assets-list", "#open-asset-review-mode"))
        for name in ("unity-game-assets-list-skill/scripts/review_usage.py",
                     "unity-ugui-skill/scripts/saved_controls.py"):
            self.assertEqual((PACK / name).read_bytes(), (PROJECT / name).read_bytes())

    def test_project_asset_library_opens_the_verified_private_review_by_default(self):
        owner = "unity-game-assets-list-skill"
        address = "#open-asset-review-mode"
        entry = (PACK / owner / "SKILL.md").read_text(encoding="utf-8")
        description = next(line for line in entry.splitlines() if line.startswith("description:"))
        menu = run_reader().stdout.splitlines()
        for phrase in ("素材资源库", "素材库", "asset library", "UI 集群"):
            self.assertIn(phrase, description)
            self.assertTrue(any(phrase in line and owner + "/SKILL.md" + address in line for line in menu), phrase)
        self.assertIn(owner + "/SKILL.md" + address, read_topic("assets", "#choose-an-operation"))
        case, = (p for p in entry.split("\n\n") if "](" + address + ")" in p)
        for evidence in ("--live", "playerStatus", "current", "built-in browser", "Resources", "Addressables",
                         "custom gallery", "one page with two tabs", "Default to Assets (素材预览)",
                         "Suggestions (优化建议)", "visual UI clusters", "#clusters", "#plan", "separate project audit",
                         "only the final package in both tabs", "omit the scope selector",
                         "folder", "right arrow", "local plus remote",
                         "#library", "Shader", "VFX", "no permission to edit assets",
                         "Priority (优先建议)", "Reference (仅参考)", "project and packed bytes",
                         "Resolution (尺寸优化)", "in-game peak draws", "complete reverse dependency scan",
                         "Removal checks (删除候选)"):
            self.assertIn(evidence, case)
        self.assertNotIn("#images", entry)
        self.assertNotIn("all source images", entry)
        self.assertNotIn("#ui", entry)
        self.assertNotIn("optimization checklist first", entry)
        for name in (owner, "$qin-unity-skills:" + owner):
            for link in ("SKILL.md", "#choose-an-operation", address, "references/asset-audit.md" + address):
                with self.subTest(name=name, link=link):
                    self.assertEqual(read_topic(name, link).count(case), 1)
        for link in ("#review-and-optimize-textures", "references/asset-audit.md#check-sizes-without-launching-unity"):
            self.assertNotIn(case, read_topic(owner, link))

    def test_each_asset_size_and_cleanup_routes(self):
        self.assertIn("trace skill IDs", run_reader().stdout)
        menu = run_reader("game-assets-list").stdout
        guide = "references/asset-audit.md#"
        self.assertIn("unity-game-assets-list-skill/SKILL.md#open-asset-review-mode", run_reader().stdout)
        self.assertIn(guide + "open-asset-review-mode", read_topic("game-assets-list", "#open-asset-review-mode"))
        for anchor, token in (("open-asset-review-mode", "review_project.py"),
                              ("check-sizes-without-launching-unity", "--quick"),
                              ("open-selected-assets-in-unity", "--play-scene"),
                              ("resolve-game-ids", "savesAndRemote"),
                              ("remove-or-disconnect-one-asset", "--apply")):
            self.assertIn(guide + anchor, menu)
            self.assertIn(token, read_topic("game-assets-list", guide + anchor))
        workflow = "references/texture-optimization.md"
        self.assertIn(workflow, menu)
        optimization = read_topic("game-assets-list", "#review-and-optimize-textures")
        self.assertIn(workflow, optimization)
        self.assertIn("optimize_textures.py", read_topic("game-assets-list", workflow + "#replace-verified-art"))
        self.assertIn(guide, run_reader("assets").stdout)
        self.assertIn("--local", read_topic("game-assets-list", guide + "open-asset-review-mode"))
        for name in ("review_project.py", "live_gallery.py", "webgl_delivery.py", "audit_assets.py", "optimize_textures.py",
                     "texture_review.py", "texture_budget.py", "asset_routes.py", "probe_asset_use.py"):
            path = Path("unity-game-assets-list-skill/scripts") / name
            self.assertEqual((PACK / path).read_bytes(), (PROJECT / path).read_bytes())

        probe = Path("unity-game-assets-list-skill/scripts/UnityAssetUseProbe.cs")
        self.assertFalse((PACK / probe).exists())
        self.assertIn("UnityAssetUseProbe", (optimization_link.resolve() / probe).read_text(encoding="utf-8"))

    def test_task_and_domain_menus(self):
        entry = run_reader()
        self.assertEqual(entry.returncode, 0, entry.stderr)
        self.assertIn("## Choose by task", entry.stdout)
        self.assertIn("release distribution", entry.stdout)
        self.assertNotIn("## Require routing across projects", entry.stdout)
        optimize = run_reader("#optimize-by-cost")
        self.assertEqual(optimize.returncode, 0, optimize.stderr)
        self.assertIn("unknown cause", optimize.stdout)
        self.assertIn("Calibrate an allocation claim", optimize.stdout)
        self.assertNotIn("store submission", optimize.stdout)
        settings = run_reader("#project-settings-and-release")
        self.assertEqual(settings.returncode, 0, settings.stderr)
        self.assertIn("3D light baking", settings.stdout)
        self.assertIn("signing", settings.stdout)
        for owner in json.loads((RELEASE / "skills.json").read_text(encoding="utf-8")):
            domain = owner[len("unity-"):-len("-skill")]
            with self.subTest(domain=domain):
                result = run_reader(domain)
                self.assertEqual(result.returncode, 0, result.stderr)
                self.assertIn("**Project rules come first.**", result.stdout)
                self.assertIn("## Choose an operation", result.stdout)
                self.assertNotIn("description:", result.stdout)

    def test_codex_names_resolve_the_same_domain_menu(self):
        plugin = json.loads((RELEASE / "plugin.json").read_text(encoding="utf-8"))["name"]
        for owner in json.loads((RELEASE / "skills.json").read_text(encoding="utf-8")):
            domain = owner.removeprefix("unity-").removesuffix("-skill")
            expected = read_topic(domain, "#choose-an-operation")
            for name in (owner, f"{plugin}:{owner}", f"${owner}", f"${plugin}:{owner}"):
                with self.subTest(name=name):
                    self.assertEqual(read_topic(name, "#choose-an-operation"), expected)

    def test_installed_menus_preserve_domain_review_cases(self):
        fragment = "#scope-and-review-a-change"
        review = run_reader(fragment)
        self.assertEqual(review.returncode, 0, review.stderr)
        self.assertIn(f"]({fragment})", run_reader().stdout)
        self.assertNotIn("## Optimize by cost", review.stdout)
        for owner in json.loads((RELEASE / "skills.json").read_text(encoding="utf-8")):
            with self.subTest(owner=owner):
                entry = (PACK / owner / "SKILL.md").read_text(encoding="utf-8")
                case, = (p for p in entry.split("\n\n") if fragment in p)
                link, = re.findall(r"\]\(([^)]+#scope-and-review-a-change)\)", case)
                self.assertEqual(read_topic(owner, link), review.stdout)
                for address in ("SKILL.md", "#choose-an-operation"):
                    self.assertEqual(read_topic(owner, address).count(case), 1)
        self.assertNotIn(fragment, read_topic("performance", "#review-every-unity-task"))
        self.assertNotIn(fragment, read_topic("game-assets-list", "#open-asset-review-mode"))

    def test_project_folders_follow_one_guide_from_code_and_assets(self):
        guide = "references/project-folders.md"
        path = Path("unity-assets-skill") / guide
        self.assertEqual((PACK / path).read_bytes(), (PROJECT / path).read_bytes())
        expected = read_topic("assets", guide + "#choose-project-folders")
        for domain, address in (("code", "references/global-skill-routing.md#choose-by-task"),
                                ("code", "references/unity-cli.md#existing-game-architecture"),
                                ("code", "#choose-an-operation"), ("assets", "#choose-an-operation"),
                                ("assets", "#place-by-owner")):
            with self.subTest(domain=domain, address=address):
                links = re.findall(r"\]\(([^)]+#choose-project-folders)\)", read_topic(domain, address))
                self.assertTrue(links)
                parent = Path(address.partition("#")[0]).parent
                for link in links:
                    self.assertEqual(expected, read_topic(domain, (parent / link).as_posix()))

        layout = read_topic("unity-assets-skill", guide + "#default-assets-layout")
        self.assertEqual(set(re.findall(r"^\| `([A-Za-z]+)/", layout, re.MULTILINE)), {
            "Scripts", "Prefabs", "SOFiles", "Scenes", "Editor", "Settings", "Plugins", "AddressableAssetsData"
        })
        for anchor in ("default-assets-layout", "place-a-new-feature", "review-or-move-folders"):
            section = read_topic("qin-unity-skills:unity-assets-skill", guide + "#" + anchor)
            self.assertIn("decisions the project leaves open", section)
            self.assertIn("shared engines", section)
            self.assertIn("`FolderName`", section)
            self.assertIn("off by default", section)

    def test_server_data_entry_points_resolve_the_same_ownership_decision(self):
        decision = "references/so-data-controller.md#choose-the-owner-for-server-data"
        expected = read_topic("code", decision)
        entry_points = (
            ("code", "references/global-skill-routing.md#choose-by-task"),
            ("code", "#choose-an-operation"),
            ("code", "references/unity-service-integration.md#stable-boundary"),
            ("code", "references/local-first-cloud-saves.md#implement-a-local-first-save"),
            ("tech-explain", "#brief-explanation"),
            ("tech-explain", "references/scriptableobject-storage.md#brief-explanation"),
        )
        for domain, address in entry_points:
            with self.subTest(domain=domain, address=address):
                section = read_topic(domain, address)
                links = re.findall(r"\]\(([^)]+#choose-the-owner-for-server-data)\)", section)
                self.assertTrue(links, "Missing server data decision in " + address)
                parent = Path(address.partition("#")[0]).parent
                for link in links:
                    self.assertEqual(expected, read_topic(domain, (parent / link).as_posix()))

    def test_existing_canvas_is_routed_before_toolkit_construction(self):
        task = run_reader().stdout
        route = "unity-ugui-skill/SKILL.md"
        self.assertIn(f"../../{route})", task)
        for request in ("charge gauge", "warning borders"):
            row, = (line for line in task.splitlines() if line.startswith("|") and request in line)
            for domain in ("ugui", "ui"):
                target = f"unity-{domain}-skill/SKILL.md#choose-an-operation"
                self.assertIn(f"(../../{target})", row)
                self.assertEqual(read_topic("code", "../" + target), read_topic(domain, "#choose-an-operation"))
        menu = read_topic("ugui", "#choose-an-operation")
        self.assertIn("Do not convert", menu)
        self.assertIn("mixed scene", menu)
        for domain, address in (
            ("ui", "#choose-an-operation"), ("ui", "#adapt-an-existing-screen"), ("ui", "#build-a-screen"),
            ("testing", "#choose-an-operation"), ("performance", "#choose-an-operation"),
            ("iphone-duo", "#repair-layout-and-touch-together"),
            ("ui", "references/layout-and-input.md#run-whole-game-ui-verification"),
            ("ui", "references/screen-adaptation.md#scale-and-geometry-ownership"),
            ("ui", "references/screen-profiles.md#choose-a-composition"),
            ("ui", "references/ui-motion.md#bind-a-motion-tile"),
        ):
            with self.subTest(domain=domain, address=address):
                source = read_topic(domain, address)
                links = re.findall(r"\]\(([^)]+/" + re.escape(route) + r"#choose-an-operation)\)", source)
                self.assertTrue(links)
                parent = Path(address.partition("#")[0]).parent
                self.assertEqual(read_topic(domain, (parent / links[0]).as_posix()), menu)
                for marker in ("[adaptation guide]", "[UI Toolkit screen record]", "[shared configuration]", "Copy the UIMotion"):
                    if marker in source:
                        self.assertLess(source.index(links[0]), source.index(marker))
        toolkit = read_topic("ui", "#adapt-an-existing-screen")
        self.assertIn("mounted UXML/USS", toolkit)
        self.assertNotIn("Use Unity UI Toolkit for screen adaptation.", toolkit)

    def test_generation_guide_is_separate_from_art_style_and_input(self):
        address = "references/art-target.md#bind-art-to-a-mounted-canvas"
        self.assertIn("Generate artwork to match an existing Canvas layout | [Unity uGUI](../../unity-ugui-skill/SKILL.md#choose-an-operation)", run_reader().stdout)
        self.assertIn(address, read_topic("ugui", "#choose-an-operation"))
        section = read_topic("ugui", address)
        for token in ("guide.svg", "overlay.svg", "artstation.md", "canvas.md#work-within"):
            self.assertIn(token, section)

    def test_focused_ugui_operations_retain_preservation_and_native_checks(self):
        menu = read_topic("qin-unity-skills:unity-ugui-skill", "#choose-an-operation")
        for anchor, token in (
            ("work-within-the-existing-canvas", "Graphic.raycastTarget"),
            ("bind-an-existing-action", "GameObject.SetActive(bool)"),
            ("verify-the-mounted-control", "EventSystem.RaycastAll"),
            ("check-existing-artwork-and-effects", "Image.Type.Sliced"),
            ("replay-the-canvas-test", "DecorationKeepsTheButtonAndModalRoute"),
        ):
            with self.subTest(anchor=anchor):
                address = "references/canvas.md#" + anchor
                self.assertIn(address, menu)
                section = read_topic("ugui", address)
                for requirement in ("Do not convert to UI Toolkit", "sibling order", "Prefab", "serialized references", "UnityEvents", token):
                    self.assertIn(requirement, section)

        for address in ("references/frame-effects.md#existing-ugui-canvas", "references/artwork-intake.md#resize-buttons-and-panels"):
            section = read_topic("ui", address)
            self.assertIn("unity-ugui-skill/references/canvas.md#check-existing-artwork-and-effects", section)
            self.assertNotIn("Add a dedicated RawImage", section)

    def test_duo_menus_resolve_the_same_device_workflow_and_lesson_record(self):
        path = "unity-iphone-duo-skill/SKILL.md"
        entry = (PACK / path).read_text(encoding="utf-8")
        for domain, address in (("code", "references/global-skill-routing.md#choose-by-task"),
                                ("ui", "#choose-an-operation"), ("testing", "#choose-an-operation")):
            with self.subTest(domain=domain):
                menu = read_topic(domain, address)
                link, = re.findall(r"\]\(([^)]+/" + re.escape(path) + r")\)", menu)
                parent = Path(address.partition("#")[0]).parent
                self.assertEqual(read_topic(domain, (parent / link).as_posix()), entry)

        sequence = read_topic("iphone-duo", "#run-the-device-sequence")
        link, = re.findall(r"\]\(([^)]+#record-the-regression-and-the-lesson)\)", sequence)
        self.assertIn("## Record the regression and the lesson", read_topic("iphone-duo", link))

    def test_rounded_window_routes_share_one_published_procedure(self):
        anchor = "clear-rounded-window-corners"
        owner = PACK / "unity-ui-skill/references/screen-adaptation.md"
        domains = ("ui", "iphone-duo")
        owners = set()
        for domain in domains:
            for page in (PACK / f"unity-{domain}-skill").rglob("*.md"):
                headings = markdown_headings(page.read_text(encoding="utf-8").splitlines())
                if any(h.anchor == anchor for h in headings):
                    owners.add(page)
        self.assertEqual(owners, {owner})

        expected = read_topic("ui", f"references/screen-adaptation.md#{anchor}")
        routes = (("ui", "#choose-an-operation"), ("iphone-duo", "#choose-an-operation"),
                  ("ui", "references/screen-profiles.md#capture-each-iphone-duo-display-separately"))
        for domain, address in routes:
            with self.subTest(domain=domain, address=address):
                links = re.findall(r"\]\(([^)]+#" + anchor + r")\)", read_topic(domain, address))
                self.assertTrue(links)
                parent = Path(address.partition("#")[0]).parent
                for link in links:
                    self.assertEqual(read_topic(domain, (parent / link).as_posix()), expected)

    def test_storage_cost_review_is_reachable_from_code_and_performance(self):
        anchor = "#audit-storage-cost-by-mode"
        audit = read_topic("code", "references/so-data-controller.md" + anchor)
        for mode in ("None", "LocalFile", "DirectAccess", "DirectAccessOnline", "RealtimeOnline"):
            self.assertIn("| " + mode + " |", audit)
        for domain, entry in (("code", "#choose-an-operation"), ("performance", "#choose-an-operation"),
                              ("code", "references/global-skill-routing.md#optimize-by-cost")):
            with self.subTest(domain=domain, entry=entry):
                links = re.findall(r"\]\(([^)]+)\)", read_topic(domain, entry))
                route, = [link for link in links if link.endswith(anchor)]
                parent = Path(entry.partition("#")[0]).parent
                self.assertEqual(audit, read_topic(domain, (parent / route).as_posix()))

    def test_image_cases_reach_the_installed_runner_from_their_owning_routes(self):
        anchor = "#replay-the-image-optimization-examples"
        section = read_topic("performance", "references/performance-cases.md" + anchor)
        self.assertIn("scripts/replay_image_optimization.py", section)
        self.assertIn("scripts/compare_image_replays.py", section)
        for domain, entry in [
            ("code", "references/global-skill-routing.md#choose-by-task"),
            ("assets", "references/texture-intake.md#build-resizable-world-sprites"),
            ("ui", "references/artwork-intake.md#resize-buttons-and-panels"),
            ("performance", "#choose-an-operation"),
        ]:
            with self.subTest(domain=domain):
                menu = read_topic(domain, entry)
                route = next(link for link in re.findall(r"\]\(([^)]+)\)", menu) if link.endswith(anchor))
                self.assertEqual(read_topic(domain, str(Path(entry.split("#")[0]).parent / route)), section)

    def test_water_flow_and_spells_reach_the_solver_from_both_installed_menus(self):
        task_menu = run_reader()
        self.assertEqual(task_menu.returncode, 0, task_menu.stderr)
        water = next(row for row in task_menu.stdout.splitlines() if "2D water flow, a water spell" in row)
        material = next(row for row in task_menu.stdout.splitlines() if "explicitly requested animated material study" in row)
        for row in (water, material):
            target = re.search(r"unity-effects-skill/SKILL\.md(#[^)]+)", row).group(1)
            self.assertEqual(read_topic("effects", target), read_topic("effects", "#choose-an-operation"))
        effect_menu = read_topic("effects", "#choose-an-operation")
        water = next(row for row in effect_menu.splitlines() if "2D water flow, a water spell" in row)
        section = read_topic("effects", re.search(r"\]\(([^)]+)\)", water).group(1))
        self.assertIn("#choose-and-combine", section)
        self.assertIn("channel-water.md#reproduce-the-variants", section)
        self.assertIn("#author-a-water-effect-from-parameters", section)
        self.assertIn("#2d-application-replays", section)
        self.assertIn("solver state", section)
        material = next(row for row in effect_menu.splitlines() if "explicitly requested animated material study" in row)
        self.assertIn("flow-sky-2d.md#pick-a-subject", material)

        review_link = re.search(r"\]\(([^)]+#review-every-unity-task)\)", effect_menu).group(1)
        review = read_topic("effects", review_link)
        casebook_link = re.search(r"\]\(([^)]+#select-cases-from-the-change)\)", review).group(1)
        casebook = read_topic("performance", casebook_link)
        water_proof = re.search(r"\]\(([^)]+#verify-resource-reuse-across-casts)\)", casebook).group(1)
        section = read_topic("performance", str(Path(casebook_link).parent / water_proof))
        self.assertIn("--case reuse", section)
        self.assertIn("FluidVerification.json", section)

    def test_pack_changes_route_to_the_contribution_workflow(self):
        code_menu = read_topic("code", "#choose-an-operation")
        pack_menu = run_reader()
        self.assertEqual(pack_menu.returncode, 0, pack_menu.stderr)
        link = re.search(r"\((references/contributing\.md#[^)]+)\)", code_menu)
        self.assertIsNotNone(link)
        self.assertIn(f"({link.group(1).removeprefix('references/')})", pack_menu.stdout)
        contribution = run_reader("code", link.group(1))
        self.assertEqual(contribution.returncode, 0, contribution.stderr)
        self.assertIn("shared library of Unity methods", contribution.stdout)
        self.assertIn("problem its current guidance leaves unresolved", contribution.stdout)
        self.assertIn("local debugging or testing", contribution.stdout)
        self.assertIn("Use the contributor route whenever ownership is unverified", contribution.stdout)
        reference_path = link.group(1).split("#", 1)[0]
        owner_route = read_topic("code", reference_path + "#deliver-as-the-repository-owner")
        self.assertIn("matches the upstream repository owner", owner_route)
        self.assertIn("push it directly", owner_route)
        self.assertIn("remote branch, and tracking ref", owner_route)
        contributor_route = read_topic("code", reference_path + "#submit-as-a-contributor")
        self.assertIn("fresh topic branch", contributor_route)
        self.assertIn("your fork", contributor_route)
        self.assertIn("open one PR", contributor_route)
        for owner in json.loads((RELEASE / "skills.json").read_text(encoding="utf-8")):
            domain = owner[len("unity-"):-len("-skill")]
            with self.subTest(domain=domain):
                menu = read_topic(domain, "#choose-an-operation")
                reference = re.search(r"\(((?:\.\./unity-code-skill/)?references/contributing\.md#[^)]+)\)", menu)
                self.assertIsNotNone(reference)
                self.assertEqual(read_topic(domain, reference.group(1)), contribution.stdout)

    def test_each_domain_reaches_the_same_performance_review(self):
        review = read_topic("performance", "#review-every-unity-task")
        for owner in json.loads((RELEASE / "skills.json").read_text(encoding="utf-8")):
            domain = owner.removeprefix("unity-").removesuffix("-skill")
            if domain == "performance":
                continue
            with self.subTest(domain=domain):
                menu = read_topic(domain, "#choose-an-operation")
                link = re.search(r"\]\(([^)]+#review-every-unity-task)\)", menu)
                self.assertIsNotNone(link, "The direct domain menu must reach the performance review")
                self.assertEqual(read_topic(domain, link.group(1)), review)

    def test_direct_domains_reach_the_installed_explanation_format(self):
        explanation = PACK / "unity-tech-explain-skill/SKILL.md"
        expected = explanation.read_text(encoding="utf-8")
        link = "../unity-tech-explain-skill/SKILL.md"
        for entry in sorted(PACK.glob("unity-*-skill/SKILL.md")):
            if entry == explanation:
                continue
            domain = entry.parent.name.removeprefix("unity-").removesuffix("-skill")
            with self.subTest(domain=domain):
                menu = read_topic(domain, "#choose-an-operation")
                self.assertIn(f"]({link})", menu)
                self.assertEqual(read_topic(domain, link), expected)

    def test_wallet_walkthrough_starts_with_the_currency_sos_own_api(self):
        section = read_topic("tech-explain", "references/scriptableobject-storage.md#concrete-code")
        blocks = re.findall(r"^```csharp\n(.*?)\n```$", section, re.MULTILINE | re.DOTALL)
        path = PACK / "unity-code-skill/assets/script/SODataController/Examples/SOCurrencyData.cs"
        source = path.read_text(encoding="utf-8")
        self.assertTrue(blocks)
        filename, body = blocks[0].split("\n", 1)
        self.assertEqual(filename, f"// {path.name}")
        self.assertTrue(body.startswith("public sealed class SOCurrencyData : SODataController\n{"))
        self.assertTrue(body.endswith("\n}"))
        self.assertIn(body, source)
        for member in ('[SerializeField, FormerlySerializedAs("coins")] private int _coins;',
                       "public override SODataMode? RequiredMode => SODataMode.DirectAccessOnline;",
                       "public int Coins { get => Read(ref _coins); set => Write(ref _coins, value); }"):
            self.assertIn(member, body)
        for usage in ("wallet.Coins += 3", "wallet.Coins", "DataChanged"):
            self.assertIn(usage, section)

    def test_property_walkthrough_shows_the_shipping_setter_and_pickup_caller(self):
        guide = read_topic("tech-explain", "references/direct-field-assignment.md#concrete-code")
        blocks = re.findall(r"^```csharp\n(.*?)\n```$", guide, re.MULTILINE | re.DOTALL)
        self.assertEqual(len(blocks), 2)
        for block, name in zip(blocks, ("SOPickupData.cs", "PickupController.cs")):
            filename, body = block.split("\n", 1)
            self.assertEqual(filename, f"// {name}")
            source = (PACK / "unity-code-skill/assets/script/SODataController/Examples/Pickups" / name).read_text(encoding="utf-8")
            self.assertEqual(body, source[source.index("public sealed class"):].strip())
        self.assertIn("public int value { get => Read(ref _value); set => Write(ref _value, value); }", blocks[0])
        self.assertIn("public void OnPickup() => _pickupData.value = 5;", blocks[1])
        self.assertNotRegex(blocks[1], r"OpenAsync|FlushAsync|EnterAsync|CloudSave|\bawait\b")

    def test_performance_menu_opens_implementation_and_measurement_sections(self):
        menu = run_reader("performance")
        self.assertEqual(menu.returncode, 0, menu.stderr)
        scenarios = (
            ("addressables", "runtime-code.md", ("LoadAssetAsync", "ReleaseInstance")),
            ("followers", "simulation-and-effects.md", ("GameObject", "Entities", "Burst", "VFX Graph")),
            ("frame spike", "measure-and-verify.md", ("CPU", "GPU", "p95")),
        )
        for symptom, guide, decisions in scenarios:
            with self.subTest(symptom=symptom):
                rows = [line for line in menu.stdout.splitlines() if line.startswith("|") and symptom in line.lower()]
                self.assertEqual(len(rows), 1)
                link = re.search(r"\]\((references/[^)]+#[^)]+)\)", rows[0])
                self.assertIsNotNone(link)
                self.assertEqual(link.group(1).partition("#")[0], "references/" + guide)
                section = read_topic("performance", link.group(1))
                for decision in decisions:
                    self.assertIn(decision, section)

    def test_published_files_match_their_sources(self):
        for owner in json.loads((RELEASE / "skills.json").read_text(encoding="utf-8")):
            source = PROJECT / owner
            published = PACK / owner
            with self.subTest(owner=owner):
                files = {
                    file.relative_to(source) for file in source.rglob("*") if file.is_file()
                    and file.relative_to(source).parts[0] in {"SKILL.md", "references", "scripts", "assets", "agents"}
                    and "__pycache__" not in file.parts
                }
                self.assertEqual(files, {p.relative_to(published) for p in published.rglob("*") if p.is_file() and "__pycache__" not in p.parts})
                for file in files:
                    self.assertEqual((source / file).read_bytes(), (published / file).read_bytes(), str(file))

    def test_every_published_markdown_fragment_resolves(self):
        for doc in PACK.glob("unity-*-skill/**/*.md"):
            for link in re.findall(r"\[[^\]]+\]\(([^)]+)\)", doc.read_text(encoding="utf-8")):
                target, separator, anchor = link.partition("#")
                if not separator or "://" in target:
                    continue
                destination = (doc.parent / target).resolve() if target else doc
                relative = destination.relative_to(PACK)
                domain = relative.parts[0][len("unity-"):-len("-skill")]
                with self.subTest(document=doc.relative_to(PACK), link=link):
                    if relative == Path("unity-performance-skill/assets/CaseLibrary/index.html"):
                        # Resolve case fragments with the packaged offline launcher.
                        self.assertRegex(anchor, r"^case=[0-9]+$")
                        url = optimization_link.local_view(anchor.removeprefix("case="))
                        self.assertEqual(url, destination.as_uri() + "#" + anchor)
                        continue
                    section = read_topic(domain, relative.relative_to(relative.parts[0]).as_posix() + "#" + anchor)
                    self.assertTrue(section.strip())

    def test_sprite_size_and_crunch_keep_their_own_rules(self):
        address = "references/texture-intake.md"
        size = run_reader("assets", address + "#size-new-world-art")
        self.assertEqual(size.returncode, 0, size.stderr)
        self.assertIn("project's stated PPU", size.stdout)
        self.assertIn("350 visible pixels", size.stdout)
        self.assertNotIn("migrate PPU", size.stdout)
        self.assertNotIn("Crunch", size.stdout)
        crunch = read_topic("assets", address + "#target-formats-and-crunch")
        self.assertIn("strictest verified requirement", crunch)
        self.assertIn("base GPU format", crunch)
        self.assertNotIn("### Settings by texture role", crunch)
        apply = read_topic("assets", address + "#execute-and-verify-the-import")
        self.assertIn("SaveAndReimport", apply)
        self.assertIn("Restore the prior", apply)
        self.assertIn("local fileIDs", apply)

    def test_ui_profiling_and_build_sections_keep_acceptance(self):
        locale = read_topic("ui", "references/layout-and-input.md#verify-each-locale")
        self.assertIn("## Localized content", locale)
        self.assertIn("### Verify each locale", locale)
        self.assertNotIn("### Bind player-facing text by key", locale)
        self.assertNotIn("## Check buttons and destination pages", locale)
        path = "references/runtime-and-artifact-evidence.md"
        frame = read_topic("testing", path + "#frame-pacing-and-memory")
        self.assertIn("Compare cold startup", frame)
        self.assertNotIn("## Isolated test packaging", frame)
        existing = read_topic("testing", "#existing-test-package")
        self.assertIn("installed application", existing)
        self.assertNotIn("fresh copy", existing)
        build = read_topic("testing", path + "#isolated-test-packaging")
        self.assertIn("YoFaPublisher", build)
        self.assertIn("Read back and verify the exact produced package", build)
        self.assertNotIn("## macOS batch startup", build)

    def test_outline_and_bad_requests(self):
        outline = run_reader("assets", "references/texture-intake.md")
        self.assertEqual(outline.returncode, 0, outline.stderr)
        self.assertIn("(#world-sprite-scale)", outline.stdout)
        self.assertNotIn("350 visible pixels", outline.stdout)
        for arguments in (("unknown",), ("other:unity-ui-skill",), ("qin-unity-skills:../unity-ui-skill",),
                          ("ui", "../../../README.md"), ("code", "scripts/read_topic.py"),
                          ("code", "assets/script/ServiceReadiness/ServiceReadiness.cs"),
                          ("code", "assets/claude/agents/unity-runtime-reviewer.md"),
                          ("assets", "references/texture-intake.md#missing")):
            with self.subTest(arguments=arguments):
                failed = run_reader(*arguments)
                self.assertEqual(failed.returncode, 2)
                self.assertTrue(failed.stderr.strip())
                self.assertEqual(failed.stdout, "")

    def test_packaged_source_opens_its_own_guide(self):
        demo = run_reader("code", "assets/script/ServiceReadiness/Integration.md#build-the-demo")
        self.assertEqual(demo.returncode, 0, demo.stderr)
        self.assertIn("READINESS_DEMO_PASS", demo.stdout)
        self.assertNotIn("## Hand off sign-in", demo.stdout)
        usage = run_reader("code", "assets/script/SODataController/Usage.md")
        self.assertIn("(#call-it-from-gameplay)", usage.stdout)

    def test_gait_lookup_keeps_speed_step_count_and_contact_together(self):
        menu = read_topic("animation", "#choose-an-operation")
        link = re.search(r"\(([^)]+#ground-travel-and-step-cadence)\)", menu)
        self.assertIsNotNone(link)
        result = run_reader("animation", link.group(1))
        self.assertEqual(result.returncode, 0, result.stderr)
        rows = re.findall(r"^\| ([\d.]+) m/s \| ([\d.]+) s \| (\d+) \| (\d+) \|$", result.stdout, re.MULTILINE)
        self.assertEqual(len(rows), 2)
        full, half = [list(map(float, row)) for row in rows]
        self.assertGreater(full[0], 0)
        self.assertEqual(half[0], full[0] / 2)
        self.assertEqual(half[1], full[1] * 2)
        self.assertEqual(half[2], full[2] / 2)
        self.assertEqual(half[3], full[3])
        self.assertIn("support's local space", result.stdout)
        self.assertIn("even if the step counts pass", result.stdout)
        self.assertNotIn("## Fit the actual source", result.stdout)

    def test_gameplay_animation_and_effect_routes_preserve_native_contracts(self):
        jobs = read_topic("code", "references/unity-game-code-structure-design.md#completed-job-batches")
        self.assertIn("TransformAccess.position", jobs)
        self.assertIn("presentation subscription disabled", jobs)
        inventory = read_topic("animation", "references/spine-to-unity-contract.md#source-inventory-schema")
        self.assertIn("compatible reader for binary input", inventory)
        self.assertNotIn("## Conversion and rig signature", inventory)
        rendering = read_topic("effects", "references/rendering-and-verification.md#observe-the-actual-render-path-and-lifetime")
        self.assertIn("rendered pixels", rendering)
        self.assertIn("actual workload and platform", rendering)
        edge_review = read_topic("effects", "references/rendering-and-verification.md#trace-an-unexplained-straight-edge")
        self.assertIn("longest contiguous arc", edge_review)
        repair = re.search(r"\(staged-effects\.md(#[^)]+)\)", edge_review)
        self.assertIsNotNone(repair)
        self.assertIn("premultiplied color", read_topic("effects", "references/staged-effects.md" + repair.group(1)))

    def test_heading_fragments_ignore_fenced_examples_and_disambiguate_repeats(self):
        lines = ["# Guide", "## C# checks", "````text", "## Example", "```", "## Still fenced", "````", "### C# checks", "~~~", "## Other example", "~~~"]
        self.assertEqual([heading.anchor for heading in markdown_headings(lines)], ["guide", "c-checks", "c-checks-1"])

    def test_2d_games_and_lighting_reach_the_packaged_common_shader(self):
        hub = run_reader().stdout
        route = next(line for line in hub.splitlines() if "Create a 2D Unity game" in line)
        self.assertIn("unity-shader-skill/SKILL.md#choose-an-operation", route)
        self.assertIn("Common Shader", read_topic("code", "SKILL.md"))
        section = "references/common-shader-2d.md#set-up-a-2d-game"
        guide = read_topic("shader", section)
        for domain in ("shader", "effects"):
            self.assertIn(section, read_topic(domain, "#choose-an-operation"))
        for cue in ("Base Map only", "CommonShaderSetup.Install", "QIN_COMMON_2D_ROOTS", "_UseNormalMap",
                    "_UseMaskMap", "_UseHDR", "CommonShader2D.BindNew", "Shadow Caster 2D", "half-alpha",
                    "one Global Light 2D", "Point Lights", "Tune Bloom by default", "Post Process Data",
                    "lit with Bloom off", "Show the final Unity image first", "woodland tea house"):
            self.assertIn(cue, guide)
        lighting = "references/common-shader-2d.md#add-2d-lighting"
        for domain in ("shader", "effects"):
            self.assertIn(lighting, read_topic(domain, "#choose-an-operation"))
        lab = "references/lighting-lab.md#2d-lighting-lab"
        demo = next(line for line in hub.splitlines() if "2D Lighting Lab" in line)
        self.assertIn("unity-shader-skill/SKILL.md#choose-an-operation", demo)
        for domain in ("shader", "effects"):
            self.assertIn(lab, read_topic(domain, "#choose-an-operation"))
        usage = read_topic("shader", "references/lighting-lab.md#use-the-skill-in-codex")
        for cue in ("$unity-shader-skill", "$qin-unity-skills:unity-shader-skill", "receiving Unity project", "ground emission"):
            self.assertIn(cue, usage)
        preview = PACK / "unity-shader-skill/assets/LightingLab/preview"
        page = (preview / "index.html").read_text(encoding="utf-8")
        source = (preview / "lab.js").read_text(encoding="utf-8")
        for cue in ("--demo", "--serve", "--export-kit"):
            self.assertIn(cue, usage)
        for cue in ("Generate Common 2D Maps", "SetMask", "SetNormal", "SetHDR", "Restore()"):
            self.assertIn(cue, guide)
        for key in ("base", "point", "normal", "mask", "emission", "final"):
            self.assertIn(f'id="tab-{key}"', page)
            self.assertTrue((preview / (key + ".mp4")).is_file())
        self.assertEqual(page.count("data-scene="), 6)
        self.assertEqual(page.count("<video "), 1)
        for key in ("manual", "wipe", "result", "prior", "divider", "finalMotion"):
            self.assertIn(f'id="{key}"', page)
        for key in ("strip", "infoButton", "power", "mapCard", "time", "strike", "solo", "tab-material",
                    "film", "lesson", "sliders", "tools", "reset", "videoButton", "pair", "before", "after"):
            self.assertNotIn(f'id="{key}"', page)
        for cue in ("wipe.oninput", "wipe.onpointermove", "lightMixer.draw", "parameter(x, y)"):
            self.assertIn(cue, source)
        for name in ("TeaHouseNormal", "CourierNormal", "TeaHouseMask", "CourierMask",
                     "TeaHouseGround", "TeaHouseEmission", "TeaHouseBolt"):
            self.assertTrue((preview / "maps" / (name + ".png")).is_file())
        self.assertTrue((preview / "storm-compare.gif").is_file())
        self.assertNotIn("CourierEmission", page + source)
        self.assertNotIn("prompt", page.lower())
        self.assertNotIn("Install", page)
        lesson = read_topic("shader", lab)
        for cue in ("_NormalMap", "_MaskTex", "_EmissionMap", "Additive with Mask", "storm.Trigger()",
                    "Normal map and point light", "HDR emission and night glow", "LanternLab.zip", "Verify the result",
                    "Isolate one effect", "Off", "On", "SurfaceMaps.Bake", "Cool fill", "Warm sweep",
                    "MaskFromNormals", "smoothstep(0.30, 0.70, normalY)", "left to right", "TeaHouseBolt.png", "TeaHouseEmission.png"):
            self.assertIn(cue, lesson)
        self.assertIn("Base Map only until lighting is requested", read_topic("shader", lighting))
        self.assertNotIn("only when requested", read_topic("shader", lighting))
        self.assertIn("3D light baking", run_reader("#project-settings-and-release").stdout)
        self.assertIn("custom 2D world shader", guide)
        self.assertIn("Canvas, UI Toolkit", guide)
        self.assertIn("3D mesh", read_topic("shader", "references/materials.md#author-a-3d-mesh-material"))
        for filename in ("scripts/common_shader.py", "assets/CommonShader/CommonShader.shader",
                         "assets/CommonShader/CommonShader2D.cs", "assets/CommonShader/CommonSpriteMaps.cs",
                         "assets/CommonShader/Editor/CommonShaderSetup.cs", "assets/CommonShader/Editor/CommonShaderGUI.cs",
                         "assets/CommonShader/Editor/SurfaceMaps.cs", "assets/CommonShader/Editor/CommonMapGenerator.cs",
                         "assets/CommonShader/CommonShaderControls.cs", "assets/CommonShader/StormLight.cs"):
            relative = Path("unity-shader-skill") / filename
            self.assertEqual((PACK / relative).read_bytes(), (PROJECT / relative).read_bytes())

    def test_specialist_menus_reach_one_case_decision_and_their_own_native_work(self):
        hub = read_topic("code", "references/global-skill-routing.md#choose-by-task")
        selection = read_topic("effects", "references/effect-cases.md#select-a-case-for-each-job")
        self.assertIn("game-effect --cases --query", selection)
        self.assertIn("acceptedEffectId", selection)
        self.assertIn("yofa-remote-assets", selection)
        self.assertIn("UUID", selection)
        for domain in ("shader", "vfx"):
            self.assertIn(f"--assets {domain} --search", selection)
        self.assertIn("With no match", selection)
        self.assertIn("coverage unknown", selection)
        for domain, procedure, expected, example, native in (
            ("shader", "materials.md#build-from-the-renderer", "UV ramp",
             "sprite-lit-graphs.md#generate-the-same-shader-three-times", "create_sprite_lit_tint.py"),
            ("vfx", "particles.md#build-from-a-gameplay-event", "tApex",
             "particle-graph-replay.md#create-one-particle-graph", "QinParticleGraphAuthor.Create"),
        ):
            with self.subTest(domain=domain):
                path = f"unity-{domain}-skill/SKILL.md"
                self.assertIn(f"../../{path})", hub)
                menu = read_topic(domain, "#choose-an-operation")
                for suffix, needle in (("effect-cases.md#select-a-case-for-each-job", selection),
                                       (procedure, expected), (example, native)):
                    links = [link for link in re.findall(r"\]\(([^)]+)\)", menu) if link.endswith(suffix)]
                    self.assertTrue(links, suffix)
                    self.assertIn(needle, read_topic(domain, links[0]))
                self.assertIn("standalone project", menu)
                self.assertIn("effect-cases.md#extend-the-right-casebook", menu)

    def test_spell_generation_and_recovery_are_available_after_install(self):
        self.assertIn("Generate playable spells",
                      read_topic("code", "references/global-skill-routing.md#choose-by-task"))
        self.assertIn("isolate playback stutter",
                      read_topic("code", "references/global-skill-routing.md#choose-by-task"))
        for owner in ("effects", "shader", "vfx"):
            menu = read_topic(owner, "#choose-an-operation")
            self.assertIn("spell-lab.md#verify-timing-and-repeatability", menu)
            self.assertIn("spell-lab.md#compare-player-load-and-shader-alternatives", menu)
        stress = read_topic("effects", "references/spell-lab.md#compare-player-load-and-shader-alternatives")
        for phrase in ("profile_spell_player.py", "SpellMeter.mm", "30 visible", "--mixed", "--startup"):
            self.assertIn(phrase, stress)
        self.assertIn("--baseline", read_topic("effects", "references/spell-lab.md#verify-timing-and-repeatability"))
        for domain in ("effects", "vfx"):
            menu = read_topic(domain, "#choose-an-operation")
            for slug, evidence in (("generate-three-playable-spells", "replay_spells.py"),
                                   ("verify-independent-creation-and-recovery", "29 held-out")):
                link, = [s for s in re.findall(r"\]\(([^)]+)\)", menu)
                         if s.endswith("spell-lab.md#" + slug)]
                self.assertIn(evidence, read_topic(domain, link))
        folder = PACK / "unity-effects-skill"
        for filename in ("SpellCapture.cs", "SpellPacing.cs", "SpellDriver.cs", "spell_pacing.py",
                         "SpellExport.cs", "replay_spells.py", "spell_graph.py",
                         "fit_tide.py", "spell_study.py", "verify_spells.py", "profile_spell_player.py",
                         "spell-load/SpellLoad.cs", "spell-load/SpellLoadBuild.cs", "spell-load/SpellSweep.cs",
                         "spell-load/SpellMeter.mm", "spell-load/SpellLattice.cs", "spell-load/variants.py",
                         "spell-load/results.py"):
            self.assertTrue((folder / "scripts" / filename).is_file())
        self.assertIn("IEnumerator EntryPoint()", (folder / "scripts/SpellCapture.cs").read_text(encoding="utf-8"))
        self.assertIn('unity(work,"entry")', (folder / "scripts/replay_spells.py").read_text(encoding="utf-8"))
        for filename in ("Tide.cs", "Ward.cs", "Gate.cs", "SpellGallery.cs", "SpellLab.tss",
                         "SpellCast.cs", "SpellMesh.cs", "SpellStage.cs", "SpellSurface.hlsl"):
            self.assertTrue((folder / "assets" / "SpellLab" / filename).is_file())

    def test_ui_motion_gallery_in_installed_pack(self):
        hub = read_topic("code", "references/global-skill-routing.md#choose-by-task")
        self.assertIn("mana orb or charge gauge", hub)
        menu = read_topic("ui", "#choose-an-operation")
        for slug, keyword in (("choose-a-control-effect", "Mana"), ("bind-a-motion-tile", "MotionTile"),
                              ("replay-the-ui-motion-gallery", "MotionExport.cs")):
            path = "references/ui-motion.md#" + slug
            self.assertIn(path, menu)
            self.assertIn(keyword, read_topic("ui", path))
        folder = PACK / "unity-ui-skill"
        for src in ("MotionExport.cs", "MotionTest.cs", "replay_ui_motion.py"):
            self.assertTrue((folder / "scripts" / src).is_file())
        effects = folder / "assets/UIMotion/Resources/MotionLab"
        self.assertEqual((effects / "Motion.shader").read_text(encoding="utf-8").count("#pragma fragment"), 9)
        for group in ("Touch", "Rewards", "Meters"):
            self.assertTrue((effects / (group + ".cginc")).is_file())

    def test_space_and_ui_effects_are_reachable_in_the_installed_pack(self):
        hub = read_topic("code", "references/global-skill-routing.md#choose-by-task")
        self.assertIn("2D layer order", hub)
        self.assertIn("cooldown or warning borders", hub)
        for domain in ("effects", "shader", "vfx", "ui"):
            menu = read_topic(domain, "#choose-an-operation")
            links = re.findall(r"\]\(([^)]+)\)", menu)
            route = next(s for s in links if s.endswith("effect-space.md#choose-the-effect-space"))
            guide = read_topic(domain, route)
            for host in ("2D world", "3D world", "UI"):
                self.assertIn(host, guide)
        for domain, suffix, landmark in (
            ("ui", "frame-effects.md#attach-a-frame-to-a-control", "RawImage"),
            ("ui", "frame-effects.md#choose-a-ui-response", "Cooldown"),
            ("vfx", "natural-motion.md#drive-a-ui-border", "Frozen"),
            ("shader", "materials.md#shade-a-ui-frame", "perimeter"),
            ("effects", "effect-space.md#compare-one-orbit-in-both-spaces", "Hide Orbits"),
        ):
            menu = read_topic(domain, "#choose-an-operation")
            target = next(s for s in re.findall(r"\]\(([^)]+)\)", menu) if s.endswith(suffix))
            self.assertIn(landmark, read_topic(domain, target))
        guide = read_topic("ui", "references/frame-effects.md#replay-the-frame-gallery")
        for name in ("replay_frames.py", "CanvasFrameTest.cs", "WorldTest.cs", "verify_frames.py"):
            self.assertIn(name, guide)
            self.assertTrue((PACK / "unity-ui-skill" / "scripts" / name).is_file())

    def test_motion_routes_reach_physics_layer_controls_and_native_replay(self):
        for domain in ("vfx", "effects"):
            menu = read_topic(domain, "#choose-an-operation")
            for anchor, terms in (
                ("choose-the-driver-before-building", ("Fluid", "Gravity-free", "Feather", "Lightning")),
                ("build-and-merge-in-stages", ("Distribution", "Secondary motion", "Surface and light")),
                ("recover-motion-from-video", ("presentation timestamps", "compare_fountain.py")),
                ("replay-five-motion-examples", ("replay_motion.py", "Control", "Seed")),
            ):
                links = {s for s in re.findall(r"\]\(([^)]+)\)", menu) if s.endswith("natural-motion.md#" + anchor)}
                self.assertEqual(len(links), 1, (domain, anchor, links))
                target, = links
                section = read_topic(domain, target)
                for term in terms:
                    self.assertIn(term, section)
        for domain, page in (("vfx", "particles.md#build-from-a-gameplay-event"),
                             ("effects", "staged-effects.md#decompose-every-visible-object")):
            page = read_topic(domain, "references/" + page)
            self.assertIn("natural-motion.md#enforce-nonlinear-motion-throughout", page)
        motion = read_topic("vfx", "references/natural-motion.md#enforce-nonlinear-motion-throughout")
        self.assertIn("scale on each axis", motion)
        self.assertIn("equal-time samples", motion)

    def test_legacy_effect_headings_lead_to_the_specialist_procedures(self):
        for page, heading, domain, needle in (
            ("graph-and-shader", "design-one-vfx-graph", "vfx", "rate × lifetime"),
            ("graph-and-shader", "translate-the-executing-source", "vfx", "subemission"),
            ("graph-and-shader", "author-a-3d-mesh-material", "shader", "tangent-space"),
            ("rendering-and-verification", "share-rendering-calculations", "shader", "Custom Function"),
        ):
            with self.subTest(heading=heading):
                section = read_topic("effects", f"references/{page}.md#{heading}")
                link, = re.findall(r"\]\(([^)]+)\)", section)
                self.assertIn(f"/unity-{domain}-skill/references/", link)
                self.assertIn(needle, read_topic("effects", "references/" + link))

    def test_effect_motion_menu_reaches_design_graph_and_native_control(self):
        menu = read_topic("effects", "#choose-an-operation")
        row = next(line for line in menu.splitlines() if "appears frozen" in line)
        design, graph, replay = [read_topic("effects", link) for link in re.findall(r"\]\(([^)]+)\)", row)]
        self.assertIn("thorax", design)
        self.assertIn("Custom Function", graph)
        self.assertIn("Master Stack", graph)
        self.assertIn("frozen-object control", replay)
        self.assertIn("trackable motion in the wrong direction", replay)
        self.assertIn("coverage over the full cast before encoding", replay)
        self.assertIn("stationary fading shape", replay)

    def test_effect_case_reproduction_routes_to_rebuild_and_native_replay(self):
        menu = read_topic("effects", "#choose-an-operation")
        row = next(line for line in menu.splitlines() if "audit a set of examples" in line)
        rebuild, replay = [read_topic("effects", link) for link in re.findall(r"\]\(([^)]+)\)", row)]
        self.assertIn("generator inputs", rebuild)
        self.assertIn("prior outputs and their import caches absent", rebuild)
        self.assertIn("repetition count in the brief", rebuild)
        self.assertIn("per effect and creation", rebuild)
        examples = next(line for line in menu.splitlines() if "three-creation replay" in line)
        reference = re.search(r"\]\(([^)]+)\)", examples).group(1)
        creation = read_topic("effects", reference)
        self.assertIn("replay_particle_graphs.py", creation)
        self.assertIn("particle_graph_checks.py", creation)
        self.assertIn("escaped newlines before `#include`", rebuild)
        self.assertIn("controller types stored inline", rebuild)
        self.assertIn("reimport Shader Graphs before their VFX Graph consumers", rebuild)
        self.assertIn("seed", replay.lower())
