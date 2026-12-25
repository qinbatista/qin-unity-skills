"""Run Game Physics behavior probes in an isolated, empty Unity receiver."""

import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import sys

SKILL = Path(__file__).resolve().parents[1]
SOURCE = SKILL / "assets/GamePhysics/Editor/GamePhysics.cs"
CASES = {"actors": "BodyRoles", "pickup": "SettledDrops", "chunk": "ManyBodies3D", "world": "ManyBodies2D",
         "drop-cost": "DropStepCosts"}


def run(args):
    # Use the same version, workspace, CLI and evidence checks as the other native cases.
    sys.path.insert(0, str(SKILL.parent / "unity-performance-skill/scripts"))
    import replay_cases as replay

    editor, version = replay.editor_profile(args.editor, None)
    pins = replay.EDITOR_PACKAGES[version]
    dependencies = {"com.unity." + name: pins["com.unity." + name] for name in (
        "test-framework", "entities", "physics", "burst", "modules.physics2d", "modules.physicscore2d")}
    dependencies["com.unity.modules.physics"] = "1.0.0"
    work = replay.make_workspace(args.work)
    project = work / "receiver"
    sources = project / "Assets/GamePhysics/Editor"
    for folder in (sources, project / "Packages", project / "ProjectSettings"):
        folder.mkdir(parents=True)
    fixture = sources / SOURCE.name
    shutil.copyfile(SOURCE, fixture)
    assembly = {"name": "Qin.GamePhysics.Examples", "includePlatforms": ["Editor"],
                "optionalUnityReferences": ["TestAssemblies"],
                "references": ["Unity.Entities", "Unity.Transforms", "Unity.Collections",
                               "Unity.Mathematics", "Unity.Physics", "Unity.Burst"]}
    (sources / "GamePhysics.asmdef").write_text(json.dumps(assembly, indent=2), encoding="utf-8")
    (project / "ProjectSettings/ProjectVersion.txt").write_text(f"m_EditorVersion: {version}\n", encoding="utf-8")
    (project / "Packages/manifest.json").write_text(json.dumps({"dependencies": dependencies}, indent=2), encoding="utf-8")
    selected = ["GamePhysics." + CASES[key] for key in dict.fromkeys(args.case or CASES)]
    pattern = ";".join(f"{replay.NAMESPACE}.{name}" for name in selected)
    temporary = str(replay.native_temp(work))
    environment = dict(os.environ, TMPDIR=temporary, TMP=temporary, TEMP=temporary,
                       UPM_CACHE_ROOT=str(work / "upm"), PYTHONDONTWRITEBYTECODE="1")
    xml = work / "results.xml"
    log = work / "test.log"
    replay.run_unity("test", ["--mode", "EditMode", "--filter", pattern, "--output", str(xml),
                              "--", "-job-worker-count", "4", "-nographics", "-perfTestResults",
                              str(work / "performance.json"), "-logFile", str(log)], project, environment, work, editor)
    actual = replay.verify_receiver(project, log, version, dependencies, setup=False)
    results = replay.verify_results(xml, selected)
    report = {"editor": actual, "scope": "Unity Editor fixed steps and behavior checks", "packageVersions": dependencies,
              "fixtureSha256": hashlib.sha256(fixture.read_bytes().replace(b"\r\n", b"\n")).hexdigest(), "cases": results}
    (work / "case-results.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(f"{len(results)} Game Physics cases passed in Unity {actual}. Results: {xml}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--editor", type=Path, required=True, help="Unity Editor path in its versioned Hub folder")
    parser.add_argument("--work", type=Path, required=True, help="Fresh child of a tagged Cache/temp-* run")
    parser.add_argument("--case", choices=CASES, action="append", help="Repeat to select cases. Defaults to all five.")
    run(parser.parse_args())


if __name__ == "__main__":
    main()
