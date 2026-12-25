"""Run the packaged Common Shader in a disposable Unity 6.7 Renderer 2D project."""

import argparse
import hashlib
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path
from xml.etree import ElementTree
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

TESTS = Path(__file__).resolve().parent
PACK = TESTS.parents[3] / "plugins/qin-unity-skills/skills"
TOOLS = PACK / "unity-code-skill/scripts"
sys.path.insert(0, str(TOOLS))
sys.path.insert(0, str(PACK / "unity-shader-skill/scripts"))
from hidden_process import hidden_process_options
from common_shader import FILES, TEMPLATE, install
from lighting_chapters import encode_playback


def prepare(project, tag, playback=False, controls=False, optimize=False):
    assets = project / "Assets" / tag
    assets.mkdir(parents=True)
    settings = project / "ProjectSettings"
    settings.mkdir()
    (settings / "ProjectVersion.txt").write_text("m_EditorVersion: 6000.7.0f1\n", encoding="utf-8")
    destination = assets.relative_to(project) / "CommonShader"
    runtime = install(project, destination)
    if install(project, destination) != runtime:
        raise RuntimeError("The second install must reuse the game copy.")
    for script in ("CommonShaderCases.cs", "CommonShaderShowcase.cs", "CommonShaderLab.cs"):
        shutil.copyfile(TESTS / "Editor" / script, assets / script)
    for name in ("TeaHouse.png", "Courier.png"):
        shutil.copyfile(PACK / "unity-shader-skill/assets/LightingLab" / name, assets / name)
    if playback or controls or optimize:
        if optimize:
            shutil.copyfile(PACK / "unity-shader-skill/assets/Editor/QinLight2DAudit.cs", assets / "QinLight2DAudit.cs")
            shutil.copyfile(TESTS / "Editor/CommonShaderOptimization.cs", assets / "CommonShaderOptimization.cs")
            # The test receiver owns its sorting layers. Never change a game's TagManager.
            (settings / "TagManager.asset").write_text(
                "%YAML 1.1\n%TAG !u! tag:unity3d.com,2011:\n--- !u!78 &1\nTagManager:\n"
                "  serializedVersion: 3\n  tags: []\n  layers:\n  - Default\n  - TransparentFX\n  - Ignore Raycast\n"
                "  - \n  - Water\n  - UI\n" + "  - \n" * 26 + "  m_SortingLayers:\n"
                "  - {name: Default, uniqueID: 0, locked: 0}\n"
                "  - {name: Background, uniqueID: 201, locked: 0}\n"
                "  - {name: Front, uniqueID: 203, locked: 0}\n  m_RenderingLayers:\n  - Default\n",
                encoding="utf-8")
        if controls:
            shutil.copyfile(TESTS / "Editor/CommonShaderSignals.cs", assets / "CommonShaderSignals.cs")
        shutil.copyfile(TESTS / "Runtime/LanternPlayback.cs", runtime / "LanternPlayback.cs")
        shutil.copyfile(TESTS / "Editor/CommonShaderLantern.cs", assets / "CommonShaderLantern.cs")
        maps = PACK / "unity-shader-skill/assets/LightingLab/preview/maps"
        shutil.copytree(maps, project.parent / "lab/maps")
    runtime_assembly = {"name": "CommonShader.Runtime", "references": ["Unity.RenderPipelines.Universal.Runtime",
                                                                     "Unity.RenderPipelines.Universal.2D.Runtime"]}
    (runtime / "CommonShader.Runtime.asmdef").write_text(json.dumps(runtime_assembly), encoding="utf-8")
    editor = {
        "name": "CommonShader.Editor", "includePlatforms": ["Editor"],
        "references": ["CommonShader.Runtime", "Unity.RenderPipelines.Core.Runtime", "Unity.RenderPipelines.Universal.Runtime"],
    }
    (runtime / "Editor/CommonShader.Editor.asmdef").write_text(json.dumps(editor), encoding="utf-8")
    assembly = {
        "name": "CommonShader.Tests", "includePlatforms": ["Editor"], "optionalUnityReferences": ["TestAssemblies"],
        "references": ["CommonShader.Runtime", "CommonShader.Editor", "Unity.RenderPipelines.Core.Runtime", "Unity.RenderPipelines.Universal.Runtime",
                       "Unity.RenderPipelines.Universal.2D.Runtime"],
    }
    (assets / "CommonShader.Tests.asmdef").write_text(json.dumps(assembly), encoding="utf-8")
    packages = {
        "com.unity.render-pipelines.universal": "17.7.0", "com.unity.test-framework": "1.9.0",
        "com.unity.modules.tilemap": "1.0.0", "com.unity.modules.ui": "1.0.0",
    }
    (project / "Packages").mkdir()
    (project / "Packages/manifest.json").write_text(json.dumps({"dependencies": packages}), encoding="utf-8")
    (settings / "ProjectSettings.asset").write_text(
        "%YAML 1.1\n%TAG !u! tag:unity3d.com,2011:\n--- !u!129 &1\n"
        "PlayerSettings:\n  m_ObjectHideFlags: 0\n  serializedVersion: 30\n  m_ActiveColorSpace: 1\n", encoding="utf-8")


def package_sources(lab):
    # The file URL must offer the entire template without a server or browser file access.
    with ZipFile(lab / "CommonShader.zip", "x") as package:
        for name in FILES:
            package.writestr(ZipInfo("CommonShader/" + name), (TEMPLATE / name).read_bytes(), ZIP_DEFLATED)


def encode_preview(lab):
    encoder = shutil.which("cwebp")
    if not encoder:
        raise RuntimeError("Install cwebp for preview encoding or omit --encode-preview for the native replay.")
    for frame in sorted(lab.glob("*.png")):
        # Keep faint highlights on black. The raw captures and map textures stay at source resolution.
        quality = 91 if "-0-" in frame.name else 76
        size = ["800", "450"] if frame.name.startswith("material-") else ["1280", "720"]
        subprocess.run([encoder, "-quiet", "-m", "5", "-q", str(quality), "-resize", *size,
                        str(frame), "-o", str(frame.with_suffix(".webp"))], check=True, timeout=60,
                       **hidden_process_options())


def export_lantern(project, tag, output):
    """Keep the saved URP scene and its dependencies, excluding all test assemblies."""
    folder = project / "Assets" / tag
    names = ("Bloom.asset", "Bolt.mat", "BrassLantern.asset", "Contact.asset", "Contact.mat",
             "Courier.mat", "Courier.png", "CourierMask.png", "CourierNormal.png", "Fox.asset",
             "Lantern.unity", "Pipeline.asset", "Renderer.asset", "TeaHouse.mat", "TeaHouse.png",
             "TeaHouseBolt.png", "TeaHouseEmission.png", "TeaHouseMask.png", "TeaHouseNormal.png")
    files = [folder / (name + suffix) for name in names for suffix in ("", ".meta")]
    files += [folder.with_suffix(".meta"), folder / "CommonShader.meta"]
    files += [p for p in (folder / "CommonShader").rglob("*") if p.is_file()]
    for name in ("DefaultVolumeProfile.asset", "UniversalRenderPipelineGlobalSettings.asset"):
        files += [project / "Assets" / (name + suffix) for suffix in ("", ".meta")]
    files += [project / "Packages" / name for name in ("manifest.json", "packages-lock.json")]
    files += [project / "ProjectSettings" / name for name in (
        "ProjectSettings.asset", "GraphicsSettings.asset", "QualitySettings.asset", "EditorBuildSettings.asset",
        "TimeManager.asset", "TagManager.asset", "ProjectVersion.txt")]
    with ZipFile(output, "x", compression=ZIP_DEFLATED) as archive:
        for source in sorted(files):
            name = source.relative_to(project).as_posix().replace(tag, "TeaHouse")
            data = source.read_bytes()
            if source.name == "EditorBuildSettings.asset":
                data = data.replace(tag.encode(), b"TeaHouse")
            if source.name == "ProjectSettings.asset":
                data = data.replace(b"productName: receiver", b"productName: Fox Lantern")
            archive.writestr("FoxLantern/" + name, data)
        archive.writestr("FoxLantern/README.md", """# Fox Lantern

Open FoxLantern with Unity 6000.7.0f1, then open Assets/TeaHouse/Lantern.unity and press Play at 16:9.
Select Lantern lesson and toggle Lamp On while the lantern swings. Change Chapter to Normal, Mask, Emission or Final.
Inspect Courier → Grip → Lantern → Point Light 2D. Its outer radius is 0.34 world units and its intensity is 4.6.
The first chapter has fixed moonlight and one moving point light. Final adds three stationary point lights and Bloom.
""")
    with ZipFile(output) as archive:
        if archive.testzip() or any(tag in name or ".Tests." in name for name in archive.namelist()):
            raise RuntimeError("Invalid lantern project export")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--encode-preview", action="store_true")
    parser.add_argument("--encode-playback", action="store_true", help="Record the carried point light in Play Mode")
    parser.add_argument("--encode-controls", action="store_true", help="Sample the manual lighting controls in Play Mode")
    parser.add_argument("--optimize-lighting", action="store_true", help="Audit and verify two lit layers in the fox scene")
    args = parser.parse_args()
    if args.optimize_lighting and (args.encode_preview or args.encode_playback or args.encode_controls):
        parser.error("Use a separate two-layer receiver for the lighting review.")
    if args.encode_controls and (args.encode_preview or args.encode_playback):
        parser.error("Use a separate run for the manual controls.")
    run = Path(os.environ["UNITY_TASK_RUN"]).resolve()
    tag = os.environ["UNITY_TEST_ASSET_TAG"]
    if Path.cwd().resolve() != run or tag != json.loads((run / "unity-task.json").read_text(encoding="utf-8"))["asset_tag"]:
        raise ValueError("Use unity_task_workspace.py exec from a newly tagged run.")
    project = run / "receiver"
    prepare(project, tag, args.encode_playback, args.encode_controls, args.optimize_lighting)
    output = run / "common.xml"
    command = [sys.executable, "-B", str(TOOLS / "unity_cli_daily.py"), "test", str(project), "--mode", "EditMode",
               "--no-accelerator", "--timeout", "1200", "--non-interactive", "--no-pager", "--filter", "CommonShaderCases",
               "--output", str(output), "--", "-logFile", str(run / "common.log"), "-job-worker-count", "2"]
    environment = os.environ.copy()
    if args.encode_playback and not args.encode_preview:
        command[command.index("CommonShaderCases")] = "CommonShaderCases.RecordLantern"
    if args.encode_controls:
        command[command.index("CommonShaderCases")] = "CommonShaderCases.MeasureLantern"
    if args.optimize_lighting:
        command[command.index("CommonShaderCases")] = "CommonShaderCases.OptimizeLantern"
    if sys.platform == "darwin":
        profile = run / "profile"
        (profile / "Library/Preferences").mkdir(parents=True)
        (profile / "Library/Caches").mkdir()
        environment["CFFIXED_USER_HOME"] = str(profile)
    subprocess.run(command, env=environment, check=True, timeout=1260, **hidden_process_options())
    cases = list(ElementTree.parse(output).iter("test-case"))
    expected = {"LightAndMapControls", "MigrateAndReopen", "LightTheTeaHouse", "StormPlayback"}
    if args.encode_playback:
        if not args.encode_preview:
            expected.clear()
        expected.add("RecordLantern")
    if args.encode_controls:
        expected = {"MeasureLantern"}
    if args.optimize_lighting:
        expected = {"OptimizeLantern"}
    if {case.get("methodname") for case in cases} != expected or any(case.get("result") != "Passed" for case in cases):
        raise RuntimeError(f"Expected passing Common Shader cases in {output}")
    lab = run / "lab"
    if args.optimize_lighting:
        for name in ("Before", "After", "Strike", "Near", "Far", "Final"):
            if not (run / (name + ".jpg")).stat().st_size:
                raise RuntimeError(f"Missing 2D acceptance frame {name}")
        audit = json.loads((run / "lighting.json").read_text(encoding="utf-8"))
        print([case.get("fullname") for case in cases], len(audit["receivers"]), "draws")
        return
    if args.encode_controls:
        from lighting_controls import encode_controls
        encode_controls(lab)
        print([case.get("fullname") for case in cases])
        return
    if args.encode_playback:
        encode_playback(lab)
        export_lantern(project, tag, run / "FoxLantern.zip")
        if not args.encode_preview:
            print([case.get("fullname") for case in cases])
            return
    for sprite in ("TeaHouse", "Courier"):
        channels = ["Normal", "Mask"]
        if sprite == "TeaHouse":
            channels.extend(("Emission", "Ground", "Bolt"))
        for channel in channels:
            name = sprite + channel + ".png"
            if (lab / "maps" / name).read_bytes() != (project / "Assets" / tag / name).read_bytes():
                raise RuntimeError(f"Published and imported bytes differ for {name}")
    for key, count in (("normal", 9), ("mask", 5), ("hdr", 5)):
        images = {(lab / f"{key}-{state}-{step}.png").read_bytes()
                  for state in (0, 1) for step in range(count)}
        if b"" in images or len(images) != count * 2:
            raise RuntimeError(f"Missing or duplicate effect-only or full-scene frame in {key}")
    # A zero-strength effect with no visible artwork must yield the same black frame in both tabs.
    if (lab / "mask-0-0.png").read_bytes() != (lab / "hdr-0-0.png").read_bytes():
        raise RuntimeError("A scene layer leaked into a zero-strength effect")
    for view in ("mask", "full"):
        sequence = [(run / "storm" / f"{view}-{i:02}.png").read_bytes() for i in range(32)]
        if sequence[0] != sequence[-1] or sequence[0] == sequence[1] or sequence[16] in sequence[:2]:
            raise RuntimeError(f"Expected a flash, visible decay and exact return to idle in {view}")
    for key, rest, peak in (("mask", 59, 63), ("hdr", 57, 59)):
        for step, state in ((0, rest), (4, peak)):
            if (lab / f"{key}-1-{step}.png").read_bytes() != (lab / f"all-{state}.png").read_bytes():
                raise RuntimeError(f"Full scene for {key} at {step} differs from All state {state}")
    material = {(lab / f"material-{normal}{mask}{hdr}.png").read_bytes()
                for normal in range(3) for mask in range(3) for hdr in range(3)}
    if b"" in material or len(material) != 27:
        raise RuntimeError("Expected distinct Unity captures for all off, automatic and supplied map combinations")
    frames = set()
    for state in range(64):
        data = (lab / f"all-{state}.png").read_bytes()
        if not data:
            raise RuntimeError(f"Empty combined frame {state}")
        frames.add(hashlib.sha256(data).digest())
    if len(frames) != 64:
        raise RuntimeError(f"Expected 64 distinct combined frames, got {len(frames)}")
    if args.encode_preview:
        encode_preview(lab)
        package_sources(lab)
    print([case.get("fullname") for case in cases])


if __name__ == "__main__":
    main()
