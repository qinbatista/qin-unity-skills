"""Join game-owned ID relationships and reverse Unity dependencies without executing game code."""

from collections import defaultdict, deque
import json
from pathlib import Path
import re

from scene_assets import META_GUID

LIVE = ("live", "saved", "remote", "fallback")
PRESERVE = ("test", "authoring")
CHECKS = ("selectors", "savesAndRemote", "dynamicLoads", "buildsAndVariants", "toolsAndTests")
GUID = re.compile(rb"(?<![0-9a-f])[0-9a-f]{32}(?![0-9a-f])", re.I)
SOURCE = set((".cs .lua .js .ts .json .xml .csv .txt .tsv .bytes .yaml .yml .uss .uxml .asset "
              ".prefab .unity .mat .anim .shader .shadergraph .shadersubgraph .vfx .vfxoperator "
              ".meta .cginc .hlsl .spriteatlas .spriteatlasv2 .controller .playable .compute "
              ".shadervariants .asmdef .overridecontroller .inputactions").split())
LITERAL = re.compile(r"""['"]([^'"\r\n]{1,512})['"]""")


def source_graph(project, files, selected):
    """Text matches are vetoes, never a certificate that a binary asset is unused."""
    guids, names, parents, hints = {}, {}, defaultdict(set), defaultdict(set)
    for name in files:
        if not name.endswith(".meta"):
            continue
        match = META_GUID.search((project / name).read_bytes())
        if match:
            guid = match[1].decode()
            if guid in names or guid == "0" * 32:
                raise ValueError(f"Invalid or duplicate asset GUID: {name}, {names.get(guid)}")
            names[guid] = name[:-5]
            guids[name[:-5]] = guid
    aliases = defaultdict(set)
    for name in selected:
        path = Path(name)
        for alias in (name, path.name, path.stem, path.with_suffix("").as_posix()):
            aliases[alias.casefold()].add(name)
    for name in files:
        path = project / name
        if path.suffix.lower() not in SOURCE:
            continue
        owner = name.removesuffix(".meta")
        with path.open("rb") as stream:
            for line in stream:
                for token in GUID.findall(line):
                    dep = names.get(token.decode().lower())
                    if dep and dep != owner:
                        parents[dep].add(owner)
                if b"'" in line or b'"' in line:
                    for value in LITERAL.findall(line.decode("utf-8", "replace")):
                        key = value.casefold().replace("\\", "/")
                        for alias in (key, key.rsplit("/", 1)[-1]):
                            for dep in aliases.get(alias, ()):
                                if dep != owner:
                                    hints[dep].add(owner)
    return guids, parents, hints


def many(value):
    return value if isinstance(value, list) else [value]


def identifier(value):
    if type(value) not in (int, str) or not str(value).strip():
        raise ValueError(f"Invalid selector value {value!r}")
    return str(value)


def table(data, spec, nodes, roots):
    """Map flat JSON arrays in project-specific schemas to namespaced nodes."""
    for key in spec.get("rows", "").split(".") if spec.get("rows") else ():
        data = data[key]
    if not isinstance(data, list):
        raise ValueError("A route table must select an array.")
    for row in data:
        key = spec["prefix"] + identifier(row[spec["id"]])
        assets = [identifier(v) for field in spec.get("assets", []) for v in many(row[field])]
        links = [prefix + identifier(v) for field, prefix in spec.get("links", {}).items()
                 for v in many(row[field])]
        nodes.append(dict(id=key, links=links, assets=assets))
        if "root" in spec:
            roots[spec["root"]].append(key)


def routes(project, spec, fingerprint, guids, parents):
    reached, reviews, gaps = defaultdict(dict), {}, []
    if not spec:
        return reached, reviews, ["No game ID and loading review."]
    if spec["schema"] != "unity-asset-routes/1" or spec["sourceInputsFingerprint"] != fingerprint:
        raise ValueError("Wrong project or stale route review.")
    roots = spec["roots"]
    if set(roots) != set(LIVE + PRESERVE) or any(not isinstance(v, list) for v in roots.values()):
        raise ValueError(f"Supply explicit arrays for all root kinds: {LIVE + PRESERVE}")
    roots = {kind: list(values) for kind, values in roots.items()}
    nodes = list(spec.get("nodes", []))
    for source in spec.get("tables", []):
        file = project / source["file"]
        if not file.is_file() or file.resolve() != file or not file.is_relative_to(project / "Assets"):
            raise ValueError(f"Use a local JSON table under Assets: {file}")
        table(json.loads(file.read_bytes()), source, nodes, roots)
    graph = {}
    for node in nodes:
        key = identifier(node["id"])
        if key in graph or not all(isinstance(node.get(k, []), list) for k in ("links", "assets")):
            raise ValueError(f"Ambiguous node {key}")
        graph[key] = node
    edges = defaultdict(set)
    for dep, owners in parents.items():
        for owner in owners:
            edges[owner].add(dep)
    for kind, entries in roots.items():
        queue = deque((identifier(n), []) for n in entries)
        seen = set()
        while queue:
            key, trail = queue.popleft()
            if key in seen:
                continue
            seen.add(key)
            if key not in graph:
                gaps.append(f"Missing {kind} selector {key}")
                continue
            node = graph[key]
            trail = trail + [key]
            queue.extend((identifier(link), trail) for link in node.get("links", []))
            for path in node.get("assets", []):
                if path not in guids or not (project / path).is_file():
                    gaps.append(f"Unresolved {kind} asset {path}")
                    continue
                queue_assets = deque([(path, trail)])
                while queue_assets:
                    asset, via = queue_assets.popleft()
                    if kind in reached[asset]:
                        continue
                    reached[asset][kind] = via + [asset]
                    queue_assets.extend((dep, via + [asset]) for dep in sorted(edges[asset]))
    if spec.get("unresolved") != []:
        gaps.append("Incomplete game selectors, providers or build coverage.")
    for review in spec.get("reviews", []):
        path = review["path"]
        if path in reviews or not review.get("guid") or review["guid"] != guids.get(path):
            raise ValueError(f"Stale or ambiguous reviewed identity: {path}")
        checks = review.get("checks", {})
        if all(isinstance(checks.get(k), str) and checks[k].strip() and not checks[k].strip().startswith("<")
               and checks[k].lower().strip()
               not in {"yes", "ok", "none", "unknown", "todo", "n/a", "?"} for k in CHECKS):
            reviews[path] = checks
    return reached, reviews, sorted(set(gaps))
