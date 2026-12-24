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


def prepare(project, tag, playback=False):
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
    if playback:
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


def encode_playback(lab):
    """Keep both point-light states on one clock, without generating lighting in the browser."""
    def pixels(name):
        return subprocess.check_output(["ffmpeg", "-nostdin", "-v", "error", "-i", str(lab / (name + ".png")),
                                        "-pix_fmt", "rgb24", "-f", "rawvideo", "-"], timeout=20,
                                       **hidden_process_options())

    # Measure the recorded game camera before video compression. The distant
    # door must remain dark even when the face and road catch the lamp.
    off, on = pixels("off/000"), pixels("point/000")
    for label, x, y in (("cheek", 588, 620), ("road", 670, 797), ("door", 1481, 538)):
        indices = [3 * (row * 1672 + col) for row in range(y-9, y+9) for col in range(x-9, x+9)]
        delta = sum(on[i] - off[i] for i in indices) / len(indices)
        if (label == "door" and abs(delta) > 1) or (label != "door" and delta < 60):
            raise RuntimeError(f"Unexpected lantern response at {label}, red channel delta {delta:.2f}")
    # A visible bolt alone is not evidence that the masked light reached a sprite.
    # Match the lantern pose and exclude the entire sky from the comparison.
    quiet, peak = pixels("normal/000"), pixels("mask/024")
    for label, x, y, width, height, minimum in (
            ("courier", 416, 530, 279, 298, 1000), ("bell", 185, 377, 92, 85, 50),
            ("shelf", 902, 444, 110, 100, 0)):
        samples = (3 * (row * 1672 + col) for row in range(y, y+height) for col in range(x, x+width))
        changed = sum(peak[i] - quiet[i] > 25 for i in samples)
        if changed < minimum or (minimum == 0 and changed > 0):
            raise RuntimeError(f"Unexpected masked flash response at {label}, {changed} lit pixels")
    for source, target in (("normal/000", "mask/000"), ("mask/024", "emission/048")):
        # Opposite zero crossings of the pendulum can round one RGB code apart.
        a, b = pixels(source), pixels(target)
        if len(a) != 1672 * 941 * 3 or len(b) != len(a) or max(abs(x-y) for x, y in zip(a, b)) > 1:
            raise RuntimeError(f"Mismatched pose or lights at {source} and {target}")
    plates = lab / "plates"
    plates.mkdir()
    for chapter, frames in (("off", 48), ("point", 48), ("normal", 48), ("mask", 96), ("emission", 96), ("final", 144)):
        sequence = lab / chapter
        if sorted(p.name for p in sequence.glob("*.png")) != [f"{n:03}.png" for n in range(frames)]:
            raise RuntimeError(f"Expected {frames} frames in {chapter}")
        sample = "024" if chapter == "mask" else "000"
        subprocess.run(["cwebp", "-quiet", "-m", "5", "-q", "77", "-resize", "1280", "720",
                        str(sequence / (sample + ".png")), "-o", str(plates / (chapter + ".webp"))],
                       check=True, timeout=60, **hidden_process_options())
        if chapter == "off":
            continue
        inputs = ["-framerate", "24", "-i", str(sequence / "%03d.png")]
        size = "1280:720"
        if chapter == "point":
            inputs = ["-framerate", "24", "-i", str(lab / "off/%03d.png"), *inputs]
            size = "2880:810"
        prefix = "hstack=inputs=2," if chapter == "point" else ""
        subprocess.run(["ffmpeg", "-nostdin", "-loglevel", "error", *inputs, "-filter_complex",
                        f"{prefix}scale={size}:flags=lanczos:out_color_matrix=bt709,setsar=1,format=yuv420p",
                        "-c:v", "libx264", "-preset", "slow", "-crf", "26" if chapter in ("mask", "emission") else "24",
                        "-x264-params",
                        "aq-mode=3:aq-strength=0.8", "-color_primaries", "bt709", "-color_trc", "bt709",
                        "-colorspace", "bt709", "-an", "-movflags", "+faststart", str(lab / (chapter + ".mp4"))],
                       check=True, timeout=120, **hidden_process_options())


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
    args = parser.parse_args()
    run = Path(os.environ["UNITY_TASK_RUN"]).resolve()
    tag = os.environ["UNITY_TEST_ASSET_TAG"]
    if Path.cwd().resolve() != run or tag != json.loads((run / "unity-task.json").read_text(encoding="utf-8"))["asset_tag"]:
        raise ValueError("Use unity_task_workspace.py exec from a newly tagged run.")
    project = run / "receiver"
    prepare(project, tag, args.encode_playback)
    output = run / "common.xml"
    command = [sys.executable, "-B", str(TOOLS / "unity_cli_daily.py"), "test", str(project), "--mode", "EditMode",
               "--no-accelerator", "--timeout", "1200", "--non-interactive", "--no-pager", "--filter", "CommonShaderCases",
               "--output", str(output), "--", "-logFile", str(run / "common.log"), "-job-worker-count", "2"]
    environment = os.environ.copy()
    if args.encode_playback and not args.encode_preview:
        command[command.index("CommonShaderCases")] = "CommonShaderCases.RecordLantern"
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
    if {case.get("methodname") for case in cases} != expected or any(case.get("result") != "Passed" for case in cases):
        raise RuntimeError(f"Expected passing Common Shader cases in {output}")
    lab = run / "lab"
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
