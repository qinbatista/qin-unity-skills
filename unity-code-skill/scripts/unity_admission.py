"""Serialize heavy Unity launches and check host capacity before starting a child."""

import argparse
from contextlib import contextmanager
import ctypes
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import time


GIB = 1 << 30
DISK_GIB = 128
RAM_GIB = 24
COMMIT_GIB = 32
WAIT_SECONDS = 1800
_MUTEX_NAME = r"Global\Qin.Unity.Batch"


@contextmanager
def _lease():
    """Use kernel ownership so a crashed launcher leaves no stale ticket."""
    if os.name == "nt":
        from ctypes import wintypes as w
        api = ctypes.WinDLL("kernel32", use_last_error=True)
        api.CreateMutexW.argtypes = (ctypes.c_void_p, w.BOOL, w.LPCWSTR)
        api.CreateMutexW.restype = w.HANDLE
        api.WaitForSingleObject.argtypes = (w.HANDLE, w.DWORD)
        api.WaitForSingleObject.restype = w.DWORD
        api.ReleaseMutex.argtypes = api.CloseHandle.argtypes = (w.HANDLE,)
        handle = api.CreateMutexW(None, False, _MUTEX_NAME)
        if not handle:
            raise ctypes.WinError(ctypes.get_last_error())
        try:
            result = api.WaitForSingleObject(handle, 0)
            if result == 258:  # WAIT_TIMEOUT
                yield False
            elif result in (0, 128):  # acquired or abandoned
                try:
                    yield True
                finally:
                    api.ReleaseMutex(handle)
            else:
                raise ctypes.WinError(ctypes.get_last_error())
        finally:
            api.CloseHandle(handle)
    else:
        import fcntl
        with open(__file__, "rb") as stream:
            try:
                fcntl.flock(stream, fcntl.LOCK_EX | fcntl.LOCK_NB)
            except BlockingIOError:
                yield False
            else:
                yield True


def _memory():
    if os.name == "nt":
        # MEMORYSTATUSEX includes both physical and process-available commit.
        status = (ctypes.c_uint64 * 8)()
        ctypes.c_uint32.from_buffer(status).value = ctypes.sizeof(status)
        api = ctypes.WinDLL("kernel32", use_last_error=True)
        if not api.GlobalMemoryStatusEx(ctypes.byref(status)):
            raise ctypes.WinError(ctypes.get_last_error())
        return status[2], status[4]
    if sys.platform == "darwin":
        info = subprocess.check_output(["vm_stat"], encoding="utf-8", errors="replace", timeout=5)
        page = int(re.search(r"page size of (\d+) bytes", info)[1])
        pages = dict(re.findall(r"Pages (\w+):\s+(\d+)", info))
        return sum(int(pages[k]) for k in ("free", "inactive", "speculative")) * page, None
    fields = Path("/proc/meminfo").read_text(encoding="utf-8").splitlines()
    return next(int(line.split()[1]) * 1024 for line in fields if line.startswith("MemAvailable:")), None


def _batch_pids():
    if os.name == "nt":
        script = (
            "$ErrorActionPreference='Stop';"
            "$rows=@(Get-CimInstance Win32_Process -Filter \"Name='Unity.exe'\");"
            "ConvertTo-Json -Compress -InputObject @($rows | Where-Object {"
            "!$_.CommandLine -or $_.CommandLine -match '(?i)(^|[\\s\"])-batchmode([\\s\"]|$)'"
            "} | ForEach-Object { $_.ProcessId })"
        )
        result = subprocess.check_output(
            ["powershell.exe", "-NoProfile", "-NonInteractive", "-Command", script],
            timeout=10, creationflags=subprocess.CREATE_NO_WINDOW)
        pids = json.loads(result)
        if not isinstance(pids, list) or any(type(pid) is not int for pid in pids):
            raise ValueError("Incomplete Unity process inventory")
        return pids
    rows = subprocess.check_output(["ps", "-axo", "pid=,comm=,args=", "-ww"], encoding="utf-8", errors="replace", timeout=10)
    if not rows.strip():
        raise ValueError("Empty process inventory")
    return [int(row.split()[0]) for row in rows.splitlines()
            if re.search(r"(?i)(?:^|[/\s])Unity\s", row) and "-batchmode" in row.lower().split()]


def _capacity_reason(disk, ram, commit):
    for name, available, minimum in (("disk", disk, DISK_GIB), ("RAM", ram, RAM_GIB),
                                     ("commit", commit, COMMIT_GIB)):
        if available is not None and available < minimum * GIB:
            return f"{name} available {available/GIB:.1f} GiB, required {minimum} GiB"
    return ""


def require_disk(project):
    path = Path(project).resolve()
    while not path.exists():
        if path == path.parent:
            raise OSError("Project volume is unavailable")
        path = path.parent
    free = shutil.disk_usage(path).free
    if free < DISK_GIB * GIB:
        raise OSError(f"Unity deferred before allocation. Free disk {free/GIB:.1f} GiB, need {DISK_GIB} GiB")
    return free


@contextmanager
def unity_slot(project, *, timeout=WAIT_SECONDS):
    """Wait outside the child timeout. Never stop an existing editor."""
    deadline = time.monotonic() + timeout
    last = None
    while True:
        with _lease() as acquired:
            reason = "another launcher holds the Unity slot"
            if acquired:
                disk = require_disk(project)
                reason = _capacity_reason(disk, *_memory())
                if not reason:
                    pids = _batch_pids()
                    if pids:
                        reason = f"existing batch editors {pids}"
                    else:
                        reason = _capacity_reason(require_disk(project), *_memory())
                if not reason:
                    yield
                    return
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            raise TimeoutError(f"Unity slot unavailable ({reason})")
        if last != reason.split()[0]:
            print(f"Waiting for Unity: {reason}", file=sys.stderr, flush=True)
            last = reason.split()[0]
        time.sleep(min(10, remaining))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--project", required=True, type=Path)
    parser.add_argument("--wait", type=int, default=WAIT_SECONDS)
    parser.add_argument("command", nargs=argparse.REMAINDER)
    args = parser.parse_args()
    command = args.command[1:] if args.command[:1] == ["--"] else args.command
    if not args.project.is_dir() or args.wait < 0:
        parser.error("Supply an existing project and a nonnegative wait limit.")
    try:
        with unity_slot(args.project, timeout=args.wait):
            if not command:
                print("Unity slot available")
                return 0
            return subprocess.run(command, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0)).returncode
    except (OSError, ValueError, subprocess.SubprocessError) as error:
        print(f"Unity launch deferred: {error}", file=sys.stderr)
        return 75


if __name__ == "__main__":
    sys.exit(main())
