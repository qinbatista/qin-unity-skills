"""Capture the current Unity Player asset inputs without producing a release package."""

import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys


INPUT_DIRS = ("Assets", "Packages", "ProjectSettings")
PROFILE_INPUTS = ("EditorUserBuildSettings.asset", "BuildProfileContext.asset", "BuildProfiles")
EDITOR_SOURCES = ("UnityPlayerAssetReport.cs", "AddressablesPlayerAssetReport.cs")


def source_fingerprint(project):
    """Bind the capture to the current input file identities and active profile."""
    digest = hashlib.sha256(os.fsencode(project))
    for directory in INPUT_DIRS:
        parent = project / directory
        if not parent.is_dir() or parent.is_symlink():
            raise ValueError(f"Missing Unity input directory: {directory}")
        for root, dirs, files in os.walk(parent):
            dirs[:] = sorted(name for name in dirs if name != ".git")
            for name in (*dirs, *sorted(files)):
                update_fingerprint(digest, project, Path(root) / name)
    for name in PROFILE_INPUTS:
        path = project / "Library" / name
        if path.exists():
            update_fingerprint(digest, project, path)
            if path.is_dir():
                for file in sorted(path.rglob("*")):
                    update_fingerprint(digest, project, file)
    return digest.hexdigest()


def update_fingerprint(digest, project, path):
    if path.is_symlink() or getattr(path, "is_junction", lambda: False)():
        raise ValueError(f"Linked Unity input is unsupported: {path.relative_to(project)}")
    info = path.stat()
    digest.update(os.fsencode(path.relative_to(project).as_posix()))
    digest.update(f"\0{info.st_size}:{info.st_mtime_ns}:{info.st_ctime_ns}\n".encode())


def copy_project_inputs(project, receiver):
    receiver.mkdir()
    for name in INPUT_DIRS:
        shutil.copytree(project / name, receiver / name, ignore=shutil.ignore_patterns(".git"), symlinks=True)
    library = receiver / "Library"
    library.mkdir()
    for name in PROFILE_INPUTS:
        source = project / "Library" / name
        if source.is_dir():
            shutil.copytree(source, library / name, symlinks=True)
        elif source.is_file():
            shutil.copy2(source, library / name)


def stage(project, receiver, editor_sources):
    copy_project_inputs(project, receiver)
    embed_resolved_packages(project, receiver / "Packages")
    editor = receiver / "Assets" / "QinPlayerAssetReport" / "Editor"
    editor.mkdir(parents=True)
    for name in EDITOR_SOURCES:
        (editor / name).write_bytes(editor_sources[name])


def embed_resolved_packages(project, destination):
    """Use matching registry package contents as offline inputs in the disposable project."""
    locked = project / "Packages" / "packages-lock.json"
    installed = project / "Library" / "PackageCache"
    if not locked.is_file() or not installed.is_dir():
        return
    packages = json.loads(locked.read_bytes())["dependencies"]
    for candidate in sorted(installed.iterdir()):
        name, sep, _ = candidate.name.partition("@")
        package = packages.get(name, {})
        if not sep or package.get("source") != "registry" or (destination / name).exists() or not (candidate / "package.json").is_file():
            continue
        metadata = json.loads((candidate / "package.json").read_bytes())
        if metadata.get("name") == name and metadata.get("version") == package.get("version"):
            shutil.copytree(candidate, destination / name, symlinks=True)


def capture(project, work, launcher, *, editor_sources=None):
    fingerprint = source_fingerprint(project)
    receiver = work / "Project"
    if editor_sources is None:
        editor_sources = {name: Path(__file__).resolve().with_name(name).read_bytes() for name in EDITOR_SOURCES}
    stage(project, receiver, editor_sources)
    if source_fingerprint(project) != fingerprint:
        raise ValueError("Unity source changed while preparing the inventory. Retry the capture.")

    tmp = work / "tmp"
    tmp.mkdir(exist_ok=True)
    temporary = tmp
    process_options = {}
    needs_short_ipc_path = sys.platform == "darwin" and len(os.fsencode(tmp)) > 60
    if sys.platform == "win32" or needs_short_ipc_path:
        helper_root = Path(__file__).resolve().parents[2] / "unity-code-skill" / "scripts"
        sys.path.insert(0, str(helper_root))
        try:
            if sys.platform == "win32":
                from hidden_process import hidden_process_options
                process_options = hidden_process_options()
            else:
                from unity_task_workspace import temporary_path
                temporary = temporary_path(tmp)
        finally:
            sys.path.pop(0)

    output = work / "player-assets.json"
    environment = dict(os.environ, TMP=str(temporary), TEMP=str(temporary), TMPDIR=str(temporary),
                       UPM_CACHE_ROOT=str(work / "upm"), DOTNET_EnableDiagnostics="0",
                       QIN_PLAYER_ASSETS_OUTPUT=str(output), PYTHONDONTWRITEBYTECODE="1")
    command = [*launcher, "run", str(receiver), "--timeout", "1800", "--no-tail", "--non-interactive",
               "--log-file", str(work / "unity.log"), "--", "-nographics",
               "-executeMethod", "Qin.UnityAssets.UnityPlayerAssetReport.Run"]
    subprocess.run(command, cwd=work, env=environment, check=True,
                   stdout=subprocess.DEVNULL, stderr=subprocess.STDOUT, **process_options)
    report = json.loads(output.read_bytes())
    if report.get("schema") != "unity-player-assets/1":
        raise ValueError("The Unity batch run did not return a Player asset inventory.")
    report["sourceFingerprint"] = fingerprint
    report["sourceChangedDuringCapture"] = source_fingerprint(project) != fingerprint
    return report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--project", required=True, type=Path)
    parser.add_argument("--work", required=True, type=Path, help="New child of the allocated task Cache run")
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--unity-policy", type=Path, help="Registered project's Unity CLI launcher")
    args = parser.parse_args()
    project = args.project.resolve(strict=True)
    work = args.work.resolve()
    work.mkdir()
    launcher = [sys.executable, "-B", str(args.unity_policy.resolve(strict=True))] if args.unity_policy else ["unity"]
    try:
        report = capture(project, work, launcher)
    except (OSError, ValueError, subprocess.CalledProcessError) as error:
        parser.exit(1, f"{error}\n")
    args.out.write_text(json.dumps(report, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
