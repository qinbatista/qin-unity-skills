"""Rebuild and play an original game against the packaged lighting tools in a tagged run."""
import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
from xml.etree import ElementTree

TESTS = Path(__file__).resolve().parent
PACK = TESTS.parents[3] / "plugins/qin-unity-skills/skills"
sys.path.insert(0, str(PACK / "unity-code-skill/scripts"))
sys.path.insert(0, str(PACK / "unity-shader-skill/scripts"))
from hidden_process import hidden_process_options
from common_shader import install


def prepare(root, tag):
    game = root / "Assets/Tideglass"
    (game / "Art").mkdir(parents=True)
    settings = root / "ProjectSettings"
    settings.mkdir()
    (settings / "ProjectVersion.txt").write_text("m_EditorVersion: 6000.7.0f1\n", encoding="utf-8")
    (settings / "ProjectSettings.asset").write_text(
        "%YAML 1.1\n%TAG !u! tag:unity3d.com,2011:\n--- !u!129 &1\nPlayerSettings:\n"
        "  serializedVersion: 30\n  productName: Tideglass\n  m_ActiveColorSpace: 1\n  activeInputHandler: 0\n", encoding="utf-8")
    (settings / "TagManager.asset").write_text(
        "%YAML 1.1\n%TAG !u! tag:unity3d.com,2011:\n--- !u!78 &1\nTagManager:\n  serializedVersion: 3\n"
        "  tags: []\n  layers:\n  - Default\n  - TransparentFX\n  - Ignore Raycast\n  - \n  - Water\n  - UI\n"
        + "  - \n" * 26 + "  m_SortingLayers:\n  - {name: Default, uniqueID: 0, locked: 0}\n"
        "  - {name: Background, uniqueID: 201, locked: 0}\n  - {name: Front, uniqueID: 203, locked: 0}\n"
        "  m_RenderingLayers:\n  - Default\n", encoding="utf-8")
    (root / "Packages").mkdir()
    packages = {"com.unity.render-pipelines.universal": "17.7.0", "com.unity.test-framework": "1.9.0"}
    packages.update({"com.unity.modules." + n: "1.0.0" for n in
                     ("tilemap", "physics2d", "ui", "imgui", "imageconversion")})
    (root / "Packages/manifest.json").write_text(json.dumps({"dependencies": packages}, indent=2), encoding="utf-8")
    tools = install(root, with_lighting_tools=True)
    scripts = [game / "TideglassPilot.cs", game / "TideglassDevice.cs"]
    for script in scripts:
        shutil.copyfile(TESTS / "Runtime" / script.name, script)
    editor = root / "Assets" / tag
    editor.mkdir()
    for name in ["TideglassCase.cs", "TideArt.cs"]:
        shutil.copyfile(TESTS / "Editor" / name, editor / name)
    urp = ["Unity.RenderPipelines.Core.Runtime", "Unity.RenderPipelines.Universal.Runtime",
           "Unity.RenderPipelines.Universal.2D.Runtime"]
    for folder, name, refs in [(tools, "Common.Runtime", []), (tools / "Editor", "Common.Editor", ["Common.Runtime"]),
                               (game, "Tideglass", ["Common.Runtime"]),
                               (editor, "Tideglass.Tests", ["Common.Runtime", "Common.Editor", "Tideglass"])]:
        asm = {"name": name, "references": urp + refs}
        if folder in [tools / "Editor", editor]:
            asm["includePlatforms"] = ["Editor"]
        if folder == editor:
            asm["optionalUnityReferences"] = ["TestAssemblies"]
        (folder / (name + ".asmdef")).write_text(json.dumps(asm), encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--record", action="store_true")
    args = parser.parse_args()
    run = Path(os.environ["UNITY_TASK_RUN"]).resolve()
    tag = os.environ["UNITY_TEST_ASSET_TAG"]
    if Path.cwd().resolve() != run or tag != json.loads((run / "unity-task.json").read_text(encoding="utf-8"))["asset_tag"]:
        raise ValueError("Use a fresh tagged workspace")
    game = run / "game"
    prepare(game, tag)
    env = os.environ.copy()
    env["TIDEGLASS_RECORD"] = str(int(args.record))
    if sys.platform == "darwin":
        for item in ("Caches", "Preferences"):
            (run / "profile/Library" / item).mkdir(parents=True)
        env["CFFIXED_USER_HOME"] = str(run / "profile")
    cmd = [sys.executable, "-B", str(PACK / "unity-code-skill/scripts/unity_cli_daily.py"),
           "test", str(game), "--mode", "EditMode", "--no-accelerator", "--timeout", "900",
           "--non-interactive", "--no-pager", "--filter", "TideglassCase", "--output", str(run / "test.xml"),
           "--", "-logFile", str(run / "tide.log"), "-job-worker-count", "4"]
    subprocess.run(cmd, check=True, env=env, timeout=960, **hidden_process_options())
    cases = list(ElementTree.parse(run / "test.xml").iter("test-case"))
    if len(cases) != 1 or cases[0].get("result") != "Passed":
        raise RuntimeError("Tideglass did not pass")
    print(cases[0].get("fullname"))


if __name__ == "__main__":
    main()
