"""Install the published Qin Unity Skills into one user-global directory.

Codex, Claude Code and Gemini read that one copy in place. The pack's host setup connects each of them.
This file also runs alone, before the pack is installed, so it imports only the standard library.
"""

import argparse
import copy
import hashlib
import io
import json
import re
import shutil
import sqlite3
import stat
import subprocess
import sys
import tempfile
import urllib.request
import zipfile
from contextlib import closing
from datetime import date
from pathlib import Path, PurePosixPath


PACK = "qin-unity-skills"
PACKS = (PACK,)
SOURCE_ARCHIVE = "https://codeload.github.com/qinbatista/{pack}/zip/refs/heads/master"
SKILL_FOLDERS = {"agents", "assets", "references", "scripts"}
OMITTED_NAMES = {"agents.md", "ai-index", "cache", "local", "readme", "test", "tests", "__pycache__"}
MAX_ARCHIVE_BYTES = 128 * 1024 * 1024
HOSTS = ("codex", "claude", "gemini")
SETUP = PurePosixPath("unity-code-skill", "scripts", "host_link.py")


def skills_root():
    """Every host reads the pack from this one folder."""
    return Path.home().resolve() / ".agents" / "skills"


def skill_file(relative):
    if relative.parts == ("SKILL.md",):
        return True
    if len(relative.parts) < 2 or relative.parts[0] not in SKILL_FOLDERS:
        return False
    for part in relative.parts[1:]:
        name = part.casefold()
        if name in OMITTED_NAMES or name.startswith((".", "readme.", "github-readme-template")):
            return False
    return relative.suffix.casefold() not in {".pyc", ".pyo", ".log"}


def fetch_pack(pack):
    with urllib.request.urlopen(SOURCE_ARCHIVE.format(pack=pack), timeout=40) as response:
        archive = response.read(MAX_ARCHIVE_BYTES + 1)
    if len(archive) > MAX_ARCHIVE_BYTES:
        raise ValueError("The downloaded package exceeds the supported size.")
    return archive


def package_files(archive, pack):
    files = {}
    seen = set()
    size = 0
    with zipfile.ZipFile(io.BytesIO(archive)) as release:
        for item in release.infolist():
            parts = item.filename.split("/")
            if item.is_dir() or parts[1:3] != ["plugins", pack]:
                continue
            relative = parts[3:]
            if relative == ["plugin.json"]:
                target = PurePosixPath("plugin.json")
            elif len(relative) >= 3 and relative[0] == "skills" and re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*-skill", relative[1]):
                if not skill_file(PurePosixPath(*relative[2:])):
                    continue
                target = PurePosixPath(*relative[1:])
            else:
                continue
            mode = item.external_attr >> 16
            key = target.as_posix().casefold()
            if any(part in {"", ".", ".."} or "\\" in part or ":" in part for part in relative):
                raise ValueError(f"Invalid package path: {item.filename}")
            if stat.S_IFMT(mode) not in {0, stat.S_IFREG} or key in seen:
                raise ValueError(f"Invalid package file: {item.filename}")
            size += item.file_size
            if size > MAX_ARCHIVE_BYTES:
                raise ValueError("The expanded package exceeds the supported size.")
            seen.add(key)
            files[target] = release.read(item), mode

    manifest = files.get(PurePosixPath("plugin.json"))
    folders = {path.parts[0] for path in files if len(path.parts) > 1}
    if manifest is None or not matches_manifest(manifest[0], pack):
        raise ValueError("The archive does not contain the selected plugin manifest.")
    if not folders or any(PurePosixPath(folder, "SKILL.md") not in files for folder in folders):
        raise ValueError("The archive is missing a Skill entry.")
    return files


def real_directory(directory):
    info = directory.lstat()
    attributes = getattr(info, "st_file_attributes", 0)
    return stat.S_ISDIR(info.st_mode) and not (attributes & stat.FILE_ATTRIBUTE_REPARSE_POINT)


def matches_manifest(contents, pack):
    metadata = json.loads(contents)
    return isinstance(metadata, dict) and metadata.get("name") == pack


def require_group(destination, pack):
    try:
        if not real_directory(destination):
            raise ValueError(f"Expected a regular package directory: {destination}")
    except FileNotFoundError:
        return False
    cache = destination / "Cache"
    if cache.exists() or cache.is_symlink():
        if not real_directory(cache):
            raise ValueError(f"Expected a regular Cache directory: {cache}")
        # A plugin can populate its runtime Cache before the first grouped install.
        if list(destination.iterdir()) == [cache]:
            return True
    manifest = destination / "plugin.json"
    if not manifest.is_file() or manifest.is_symlink() or not matches_manifest(manifest.read_bytes(), pack):
        raise ValueError(f"This directory does not belong to {pack}: {destination}")
    return True


def replace_around_cache(destination, incoming, previous):
    """Leave the live Cache tree in place, including nested repositories and open databases."""
    previous.mkdir()
    moves = []
    try:
        for source, target in ((destination, previous), (incoming, destination)):
            if not source.exists():
                continue
            for entry in list(source.iterdir()):
                if entry.name.casefold() == "cache":
                    continue
                moved = entry.rename(target / entry.name)
                moves.append((moved, entry))
    except BaseException:
        for moved, original in reversed(moves):
            moved.rename(original)
        previous.rmdir()
        raise


def apply_pack(root, pack, files, scratch=None, *, before_replace=None):
    if pack not in PACKS:
        raise ValueError(f"Unknown Skill pack: {pack}")
    try:
        parent_is_directory = real_directory(root.parent)
    except FileNotFoundError:
        if files is None:
            return root / pack
        root.parent.mkdir(parents=True, exist_ok=True)
        parent_is_directory = real_directory(root.parent)
    if not parent_is_directory:
        raise ValueError(f"Expected a regular parent directory: {root.parent}")
    if files is not None:
        root.mkdir(exist_ok=True)
    try:
        root_is_directory = real_directory(root)
    except FileNotFoundError:
        return root / pack
    if not root_is_directory:
        raise ValueError(f"Expected a regular Skills root: {root}")
    destination = root / pack
    lock = root / f".{pack}.install-lock"
    try:
        lock.mkdir()
    except FileExistsError as error:
        raise ValueError(f"Another operation owns this Skill pack: {lock}") from error

    try:
        installed = require_group(destination, pack)
        keep_cache = installed and (destination / "Cache").is_dir()
        if files is None and not keep_cache:
            if installed:
                shutil.rmtree(destination)
            return destination

        stage_parent = scratch or root
        if not real_directory(stage_parent) or stage_parent.stat().st_dev != root.stat().st_dev:
            raise ValueError("The staging directory must be on the same volume as the Skills directory.")
        stage = Path(tempfile.mkdtemp(prefix=f".{pack}-", dir=stage_parent))
        incoming = stage / "incoming"
        previous = stage / "previous"
        try:
            for relative, (contents, mode) in (files or {}).items():
                target = incoming.joinpath(*relative.parts)
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(contents)
                target.chmod(0o755 if mode & 0o111 else 0o644)
            if before_replace is not None:
                before_replace(destination)
            if keep_cache:
                replace_around_cache(destination, incoming, previous)
            else:
                if installed:
                    destination.rename(previous)
                incoming.rename(destination)
        except BaseException:
            if previous.exists():
                if keep_cache:
                    raise RuntimeError(f"Package rollback needs recovery at {previous}")
                previous.rename(destination)
            shutil.rmtree(stage)
            raise
        else:
            shutil.rmtree(stage)
        return destination
    finally:
        lock.rmdir()


def record_installation(group, files):
    """Trust only the downloaded package and count the explicit install as today's check."""
    data = group / "Cache" / "skill-updates"
    state = data / "daily.sqlite3"
    installer = data / "install_skill_pack.py"
    if any(path.is_symlink() for path in (group, group / "Cache", data, state, installer)):
        raise ValueError("Linked update path needs review")
    data.mkdir(parents=True, exist_ok=True)
    # The daily update runs this saved copy, so the pack needs nothing outside its own folder.
    with tempfile.TemporaryDirectory(dir=data) as stage:
        copy = Path(stage) / installer.name
        copy.write_bytes(Path(__file__).read_bytes())
        copy.replace(installer)
    inventory = {path.as_posix(): hashlib.sha1(f"blob {len(content)}\0".encode() + content).hexdigest()
                 for path, (content, mode) in files.items()}
    baseline = hashlib.sha256(json.dumps(inventory, sort_keys=True).encode()).hexdigest()
    with closing(sqlite3.connect(state, timeout=3)) as db, db:
        db.execute("CREATE TABLE IF NOT EXISTS checks (id INTEGER PRIMARY KEY, day TEXT, result TEXT, baseline TEXT)")
        db.execute("INSERT OR REPLACE INTO checks (id,day,result,baseline) VALUES (1,?,'current',?)", (date.today().isoformat(), baseline))


def hidden_process_options(*, creationflags=0, startupinfo=None):
    """Keep Windows console children hidden; leave other platforms unchanged.

    Pass the result to subprocess.run or subprocess.Popen. Streams, timeouts,
    process ownership, and cancellation stay with the caller. GUI programs
    still require their own headless/background mode.
    """
    if sys.platform == "win32":
        incompatible = subprocess.CREATE_NEW_CONSOLE | subprocess.DETACHED_PROCESS
        if creationflags & incompatible:
            raise ValueError("Hidden processes cannot request a new or detached console")
        hidden_startup = copy.copy(startupinfo) if startupinfo is not None else subprocess.STARTUPINFO()
        hidden_startup.dwFlags |= subprocess.STARTF_USESHOWWINDOW
        hidden_startup.wShowWindow = subprocess.SW_HIDE
        return {
            "creationflags": creationflags | subprocess.CREATE_NO_WINDOW,
            "startupinfo": hidden_startup,
        }
    return {}


def host_setup(group, *arguments):
    """Run the installed host setup. Return None when that release ships no setup script."""
    script = group.joinpath(*SETUP.parts)
    if not script.is_file():
        return None
    done = subprocess.run([sys.executable, "-B", str(script), *arguments], stdin=subprocess.DEVNULL,
                          capture_output=True, encoding="utf-8", errors="replace", timeout=120, **hidden_process_options())
    return done.returncode, (done.stdout + done.stderr).strip()


def reached_hosts(group):
    """Take back links only where the setup finds a host. A host that was never installed is not a failed step."""
    done = host_setup(group, "status")
    try:
        state = json.loads(done[1]) if done and not done[0] else None
    except ValueError:
        state = None
    if not isinstance(state, dict):
        return HOSTS
    routing = state.get("routing") if isinstance(state.get("routing"), dict) else {}
    return tuple(name for name in HOSTS if "not_installed" not in (state.get(name), routing.get(name)))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("install", "update", "uninstall"))
    parser.add_argument("pack", nargs="?", choices=PACKS, default=PACK, help="Optional. This installer serves one pack")
    parser.add_argument("--staging-dir", type=Path, help="Existing scratch directory on the installation volume")
    parser.add_argument("--host", choices=HOSTS, help="Accepted for older commands and ignored. One copy serves every host")
    args = parser.parse_args()
    root = skills_root()
    reports = []
    try:
        files = None if args.action == "uninstall" else package_files(fetch_pack(PACK), PACK)
        if files is None:
            # Take back each host's link while the script that made it is still installed.
            reports = [host_setup(root / PACK, "unlink", name) for name in reached_hosts(root / PACK)]
        location = apply_pack(root, PACK, files, args.staging_dir)
        if files is not None:
            record_installation(location, files)
            reports = [host_setup(location, "auto")]
    except (OSError, ValueError, TypeError, KeyError, sqlite3.Error, zipfile.BadZipFile, subprocess.SubprocessError) as error:
        parser.exit(1, f"{error}\n")
    outcome = "Removed" if files is None else "Installed"
    print(f"{outcome} {location}")
    for code, report in filter(None, reports):
        if report:
            print(report)
    if any(code for code, _ in filter(None, reports)):
        parser.exit(1, f"{outcome} the pack, but its host setup reported a step it could not do.\n")


if __name__ == "__main__":
    main()
