#!/usr/bin/env python3
"""Add the embedded mobile frame pacing package when one project needs it."""

import argparse
import errno
import json
import os
import re
import shutil
import tempfile
from pathlib import Path
from urllib.parse import unquote


PACKAGE_NAME = "com.qin.mobile-frame-pacing"
TEMPLATE = Path(__file__).resolve().parents[1] / "assets" / "mobile-frame-pacing"
SKIP_DIRECTORIES = {"Editor", "Tests", "Tests~", "Samples~", "Documentation~"}
SOURCE_EXTENSIONS = {".cs", ".java", ".kt", ".m", ".mm"}
NON_CODE = re.compile(r'//[^\r\n]*|/\*.*?\*/|@"(?:[^"]|"")*"|"(?:\\.|[^"\\])*"|\'(?:\\.|[^\'\\])*\'', re.DOTALL)
PACING_OWNER = re.compile(
    r"\b(?:targetFrameRate|renderFrameInterval|preferredFramesPerSecond|preferredFrameRateRange)\s*=(?!=|>)"
    r"|\b(?:setFrameRate|setFrameRateWithChangeStrategy)\s*\("
    r"|\b(?:class|struct)\s+(?:DevicePerformanceMonitor|FrameRatePolicy|GoldRushFrameRateController)\b"
)


def read_json(path):
    value = json.loads(path.read_text(encoding="utf-8-sig"))
    if not isinstance(value, dict):
        raise ValueError(f"Expected a JSON object in {path}.")
    return value


def check_project(project):
    version_file = project / "ProjectSettings" / "ProjectVersion.txt"
    manifest = project / "Packages" / "manifest.json"
    if not (project / "Assets").is_dir() or not version_file.is_file() or not manifest.is_file():
        raise ValueError("Select a Unity project containing Assets, ProjectSettings/ProjectVersion.txt and Packages/manifest.json.")
    version = re.search(r"^m_EditorVersion:\s*(\d+)\.(\d+)", version_file.read_text(encoding="utf-8-sig"), re.MULTILINE)
    if version is None or tuple(map(int, version.groups())) < (2022, 3):
        raise ValueError("The mobile frame pacing package requires Unity 2022.3 or later.")
    if manifest.parent.is_symlink():
        raise ValueError("The selected project's Packages directory is a symlink.")
    dependencies = read_json(manifest).get("dependencies", {})
    if not isinstance(dependencies, dict):
        raise ValueError("The project package manifest has invalid dependencies.")
    return dependencies


def existing_pacing_owner(project, dependencies, inactive_adaptive_framerate):
    for name in sorted(dependencies):
        if name == PACKAGE_NAME or (not inactive_adaptive_framerate and name.startswith("com.unity.adaptiveperformance")):
            return f"Packages/manifest.json ({name})"

    roots = [project / "Assets", project / "Packages"]
    for dependency in dependencies.values():
        if isinstance(dependency, str) and dependency.startswith("file:"):
            source = (project / "Packages" / unquote(dependency[5:])).resolve()
            if source.is_dir() and source not in roots:
                roots.append(source)

    visited = set()
    for root in roots:
        for directory, children, files in os.walk(root):
            folder = Path(directory)
            identity = folder.resolve()
            if identity in visited:
                children[:] = []
                continue
            visited.add(identity)
            children[:] = sorted(name for name in children if not name.startswith(".") and name not in SKIP_DIRECTORIES)
            for name in sorted(files):
                source = folder / name
                if source.suffix.lower() in SOURCE_EXTENSIONS:
                    code = NON_CODE.sub(" ", source.read_text(encoding="utf-8-sig"))
                    if PACING_OWNER.search(code):
                        return str(source.relative_to(project)) if source.is_relative_to(project) else str(source)
                elif not inactive_adaptive_framerate and name == "package.json" and folder != project / "Packages":
                    declared = read_json(source).get("name", "")
                    if isinstance(declared, str) and declared.startswith("com.unity.adaptiveperformance"):
                        return str(source.relative_to(project)) if source.is_relative_to(project) else str(source)
    return None


def inspect_embedded_package(destination, files):
    if not destination.exists() and not destination.is_symlink():
        return None
    if destination.is_symlink() or not destination.is_dir():
        raise ValueError(f"The embedded package destination already has a different owner: {destination}")
    missing = [path.as_posix() for path in files if not (destination / path).is_file()]
    if missing:
        raise ValueError(f"An existing frame pacing installation is incomplete: {', '.join(missing)}")
    if read_json(destination / "package.json").get("name") != PACKAGE_NAME:
        raise ValueError(f"The embedded package declares a different identity: {destination}")
    same_bytes = all((destination / path).read_bytes() == (TEMPLATE / path).read_bytes() for path in files)
    return "already-installed" if same_bytes else "existing-package"


def ensure(project, check, work_directory, inactive_adaptive_framerate=False):
    dependencies = check_project(project)
    destination = project / "Packages" / PACKAGE_NAME
    files = sorted(path.relative_to(TEMPLATE) for path in TEMPLATE.rglob("*") if path.is_file())
    runtime = Path("Runtime")
    bridge = runtime / "Plugins/iOS/QinDevicePerformance.mm"
    required = {Path("package.json"), runtime / "MobileFramePacing.cs", runtime / "Qin.Unity.FramePacing.asmdef",
                bridge, bridge.with_suffix(".mm.meta")}
    if not required.issubset(files):
        raise ValueError("The installed Skill is missing files from its mobile frame pacing template.")
    manifest = read_json(TEMPLATE / "package.json")
    if manifest.get("name") != PACKAGE_NAME or not manifest.get("version"):
        raise ValueError("The frame pacing template has an invalid package identity.")
    result = {"package": PACKAGE_NAME, "path": str(destination), "version": manifest["version"]}

    installed = inspect_embedded_package(destination, files)
    if installed:
        return {**result, "status": installed}
    owner = existing_pacing_owner(project, dependencies, inactive_adaptive_framerate)
    if owner:
        return {**result, "status": "existing-owner", "owner": owner}
    if check:
        return {**result, "status": "needs-install"}
    if work_directory is None or not work_directory.is_dir():
        raise ValueError("Pass --work-dir with an existing task Cache run on the same volume as the game.")
    if work_directory.stat().st_dev != destination.parent.stat().st_dev:
        raise ValueError("Use a task Cache run on the same volume so the package can be installed atomically.")

    with tempfile.TemporaryDirectory(prefix="mobile-frame-pacing-", dir=work_directory) as work:
        candidate = Path(work) / PACKAGE_NAME
        shutil.copytree(TEMPLATE, candidate)
        if (installed := inspect_embedded_package(destination, files)) is not None:
            return {**result, "status": installed}
        owner = existing_pacing_owner(project, check_project(project), inactive_adaptive_framerate)
        if owner:
            return {**result, "status": "existing-owner", "owner": owner}
        try:
            candidate.rename(destination)
        except OSError as error:
            if error.errno not in (errno.EEXIST, errno.ENOTEMPTY, errno.EACCES):
                raise
            if (installed := inspect_embedded_package(destination, files)) is None:
                raise
            return {**result, "status": installed}

    if inspect_embedded_package(destination, files) != "already-installed":
        raise ValueError("Installed package bytes did not match the skill template.")
    return {**result, "status": "installed"}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--project-root", type=Path, required=True)
    parser.add_argument("--check", action="store_true", help="Report ownership and availability without installing.")
    parser.add_argument("--work-dir", type=Path, help="Existing isolated task Cache directory for atomic installation.")
    parser.add_argument("--inactive-adaptive-framerate", action="store_true",
                        help="The receiving game's selected profiles have disabled the Adaptive Performance frame-rate scaler.")
    args = parser.parse_args()

    try:
        print(json.dumps(ensure(args.project_root.resolve(), args.check, args.work_dir, args.inactive_adaptive_framerate), ensure_ascii=False))
    except (OSError, ValueError) as error:
        print(json.dumps({"status": "blocked", "reason": str(error)}, ensure_ascii=False))
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
