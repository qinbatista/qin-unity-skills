"""Use Qin Optimization from the one Git checkout owned by the installed Unity pack."""
from __future__ import annotations

import argparse
import json
from importlib.util import find_spec
import os
from pathlib import Path
import subprocess
import sys
import webbrowser

sys.path.insert(0, str(Path(__file__).resolve().parent))
from companion_checkout import Companion, checked_file, installation_lock
from hidden_process import hidden_process_options

DOMAINS = frozenset(("unity-performance-skill", "unity-game-assets-list-skill",
                     "unity-ui-art-optimization-skill", "unity-procedural-art-skill"))
HOST_LINK = "https://github.com/qinbatista/qin-unity-skills/blob/master/"
PACK_ROOT = Path(__file__).resolve().parents[2]
GALLERY = PACK_ROOT / "unity-performance-skill/assets/CaseLibrary"
LIGHTING = PACK_ROOT / "unity-shader-skill/assets/LightingLab/preview"
SITE_FILES = ("SKILL.md", "index.html", "requirements.txt", "site/app.js", "site/cases.js")
REPOSITORY = Companion("qin-optimization-skill", SITE_FILES + tuple(f"{domain}/GUIDE.md" for domain in sorted(DOMAINS)))
resolve = REPOSITORY.resolve
update = REPOSITORY.update


def topic(parts, *, local_only=False):
    """Keep the existing topic address space while reading the current companion guides."""
    root = resolve(install=False) if local_only else resolve()
    if parts[1:] == ("SKILL.md",):
        parts = (parts[0], "GUIDE.md")
    text = checked_file(root, *parts).read_text(encoding="utf-8")
    text = text.replace("/GUIDE.md", "/SKILL.md")
    # External guides link to the public host on GitHub. The installed reader uses the local host.
    parent = "../" * (len(parts) - 1)
    return text.replace("](" + HOST_LINK + "unity-", "](" + parent + "unity-")


def environment(root):
    """Leave the invoking Python untouched when a CLI needs the optional image readers."""
    with installation_lock():
        env = root / ".venv"
        if env.resolve() != env:
            raise ValueError(f"Refusing a redirected environment at {env}")
        if not env.exists():
            subprocess.run([sys.executable, "-m", "venv", str(env)], cwd=root, timeout=120, check=True,
                           **hidden_process_options())
        python = env / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
        probe = [python, "-IB", "-c", "import PIL, numpy, UnityPy"]
        if subprocess.run(probe, cwd=root, stderr=subprocess.DEVNULL, timeout=60,
                          **hidden_process_options()).returncode:
            subprocess.run([python, "-I", "-m", "pip", "install", "--disable-pip-version-check",
                            "-r", str(checked_file(root, "requirements.txt"))], cwd=root,
                           stdout=sys.stderr, check=True, timeout=300, **hidden_process_options())
            subprocess.run(probe, cwd=root, check=True, timeout=60, **hidden_process_options())
        return python


def dispatch(namespace):
    """Forward the old file and module names, keeping the user's working directory and arguments."""
    file = Path(namespace["__file__"]).resolve()
    domain = file.parents[1].name
    if domain not in DOMAINS or file.parent.name != "scripts" or file.suffix != ".py":
        raise ValueError(f"Unknown optimization entry: {file}")
    root = resolve()
    target = checked_file(root, domain, "scripts", file.name)
    if namespace["__name__"] == "__main__":
        needs = ("PIL", "numpy", "UnityPy") if domain == "unity-game-assets-list-skill" else ("PIL",)
        if domain != "unity-game-assets-list-skill" and file.name in (
            "webgl_tiers.py", "draw_calls.py", "image_review.py", "sweep_effects.py", "compact_ui.py", "audit_ui.py", "replay.py"
        ):
            needs = ("PIL", "numpy")
        if domain == "unity-performance-skill" and file.name not in ("webgl_tiers.py", "draw_calls.py", "atlas_check.py", "compare_image_replays.py"):
            needs = ()
        if domain == "unity-performance-skill" and file.name == "web_content.py":
            needs = ("PIL", "numpy", "UnityPy")
        if any(find_spec(name) is None for name in needs):
            python = environment(root)
            raise SystemExit(subprocess.call([python, "-B", target, *sys.argv[1:]], **hidden_process_options()))
        sys.argv[0] = str(target)
    sys.path.insert(0, str(target.parent))
    namespace["__file__"] = str(target)
    exec(compile(target.read_bytes(), str(target), "exec", dont_inherit=True), namespace)


def gallery_names(modules):
    """Use the same registry as the gallery. Keep mixed legacy titles as aliases."""
    labels, routes = {}, {}
    for module in modules:
        def register(slot, original, target):
            value = module["names"][slot]
            zh, en = value if isinstance(value, list) else (original, value)
            label = zh + " · " + en
            labels["module:" + module["id"] if slot == "module" else slot] = label
            for alias in (original, zh, en, label, zh + " " + en):
                routes[alias.casefold()] = target, label

        register("module", module["title"], module["id"])
        if preview := module.get("preview"):
            register(preview["id"], preview["title"], preview["id"])
        for alias in module.get("aliases", ()):
            routes[alias.casefold()] = module["id"], labels["module:" + module["id"]]
        for key, original in module["items"]:
            register(key, original, key)
        for category in module.get("categories", ()):
            register("category:" + category["id"], category["title"], category["cases"][0])
        for group in module.get("methodGroups", ()):
            first = group["variants"][0][0]
            register("group:" + first, group["title"], first)
            for key, original in group["variants"]:
                register("option:" + key, original, key)
    return labels, routes


def local_view(selection=None, list_only=False):
    """Read only the files packaged alongside this script, even on first use."""
    base = GALLERY
    page = checked_file(base, "index.html")
    data = checked_file(base, "catalog.js").read_text(encoding="utf-8")
    entries = json.loads(data.removeprefix("const catalog = ").strip().removesuffix(";"))
    raw = checked_file(base, "modules.js").read_text(encoding="utf-8")
    modules = json.loads(raw.removeprefix("const topics = ").strip().removesuffix(";"))
    labels, routes = gallery_names(modules)
    if list_only:
        return "\n".join("\t".join([row["number"], row["id"], labels[row["id"]]]) for row in entries)
    if not selection:
        return page.as_uri()
    key = selection.strip().lower()
    if key.isdecimal():
        key = key.zfill(2)
    for item in entries:
        if key in (item["number"], item["id"], item["title"].lower()) or any(
            key == alias.lower() for alias in item.get("aliases", ())
        ):
            return page.as_uri() + "#case=" + item["number"]
    # An explicit case takes precedence. A module may open a guide before its numbered comparisons.
    compact = "".join(key.casefold().split())
    for module in modules:
        for section in module.get("sections", []):
            names = [section["id"], section["title"], section["en"],
                     section["title"] + " · " + section["en"], *section["aliases"]]
            if any("".join(name.casefold().split()) == compact for name in names):
                return checked_file(base, module["landing"]).as_uri() + "#" + section["id"]
    target = next((route[0] for alias, route in routes.items() if "".join(alias.split()) == compact), key)
    landing = next((module.get("landing") for module in modules if module["id"] == target), None)
    if landing:
        return checked_file(base, landing).as_uri()
    for module in modules:
        preview = module.get("preview")
        if preview and target in (module["id"], preview["id"]):
            checked_file(base, preview["path"])
            return page.as_uri() + "#case=" + preview["id"]
    covers = {module["id"]: module["items"][0][0] for module in modules}
    for item in entries:
        if item["id"] == covers.get(target, target):
            return page.as_uri() + "#case=" + item["number"]
    raise ValueError("Unknown example. Use site --list to see the available cases.")


def serve_gallery(url, port):
    """Mirror the two packaged web directories on one loopback origin."""
    from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
    from time import monotonic
    from urllib.parse import unquote, urlsplit

    # The gallery links out to Shader's lighting lab. Its return link uses the full pack path.
    routes = {}
    public_types = {".html", ".css", ".js", ".json", ".webp", ".png", ".jpg", ".svg", ".gif", ".mp4",
                    ".cs", ".shader", ".csv", ".txt", ".zip"}
    for folder in (GALLERY, LIGHTING):
        checked_file(folder, "index.html")
        for file in folder.rglob("*"):
            relative = file.relative_to(folder)
            if file.suffix not in public_types or any(part.startswith(".") for part in relative.parts):
                continue
            if not file.is_file() or file.resolve() != file:
                continue
            routes["/" + file.relative_to(PACK_ROOT).as_posix()] = file
            if folder == GALLERY:
                routes["/" + relative.as_posix()] = file
    routes["/"] = routes["/index.html"]

    class GalleryHandler(SimpleHTTPRequestHandler):
        extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript",
                          ".webp": "image/webp", ".mp4": "video/mp4"}

        def send_head(self):
            self.asset = routes.get(unquote(urlsplit(self.path).path))
            if (self.headers.get("Host") != authority or not self.asset
                    or not self.asset.is_file() or self.asset.resolve() != self.asset):
                self.send_error(404)
                return None
            self.server.last_request = monotonic()
            return super().send_head()

        def translate_path(self, path):
            return str(self.asset)

        def end_headers(self):
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            super().end_headers()

        def log_message(self, *args):
            pass

    with ThreadingHTTPServer(("127.0.0.1", port), GalleryHandler) as server:
        authority = f"127.0.0.1:{server.server_port}"
        entry = url.removeprefix(GALLERY.as_uri() + "/").removeprefix("index.html")
        print(f"http://{authority}/{entry}", flush=True)
        server.timeout = 15
        server.last_request = monotonic()
        try:
            while monotonic() - server.last_request < 7200:
                server.handle_request()
        except KeyboardInterrupt:
            pass


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    actions = parser.add_subparsers(dest="command", required=True)
    actions.add_parser("path", help="Verify the checkout without downloading it.")
    setup = actions.add_parser("setup", help="Clone on first use and print the checkout root.")
    setup.add_argument("--with-deps", action="store_true", help="Prepare the isolated Python readers too.")
    actions.add_parser("update", help="Fast-forward a clean main checkout.")
    site = actions.add_parser("site", help="Open bundled comparisons or deployment rules offline.")
    site.add_argument("case", nargs="?", help="Case number, ID or Chinese, English or bilingual gallery name")
    mode = site.add_mutually_exclusive_group()
    mode.add_argument("--list", action="store_true", help="Print case numbers and names")
    mode.add_argument("--serve", action="store_true", help="Print a loopback URL and serve the gallery and 2D lighting lab.")
    site.add_argument("--port", type=int, help="Use a specific local port with --serve. The default is automatic.")
    site.add_argument("--no-open", action="store_true")
    args = parser.parse_args()
    try:
        if args.command == "site":
            if args.port is not None and (not args.serve or not 0 <= args.port <= 65535):
                parser.error("--port requires --serve and a number from 0 to 65535")
            url = local_view(args.case, args.list)
            if args.serve:
                return serve_gallery(url, args.port or 0)
            print(url)
            if not args.no_open and not args.list and not webbrowser.open(url):
                parser.exit(1, "Open the printed local URL in a browser.\n")
            return
        root = update() if args.command == "update" else resolve(args.command != "path")
        if args.command == "setup" and args.with_deps:
            environment(root)
        print(root)
    except (OSError, ValueError, RuntimeError, subprocess.SubprocessError) as exc:
        parser.exit(2, f"{exc}\n")


if __name__ == "__main__":
    main()
