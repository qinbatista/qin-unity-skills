"""Bind worked decisions to shipped menus and verify changed procedures through each adapter."""

from collections import Counter, defaultdict
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import subprocess
import sys


HERE = Path(__file__).resolve().parent
GUIDES = HERE.parent / "references"
QUESTIONS = GUIDES / "operation-questions.md"
CASE_INDEX = GUIDES / "operation-cases.md"
ID = r"[a-z0-9-]+\.\d+"
MENU = "#choose-an-operation"
RECEIPT = "operation-checks.json"
SHARED = {
    "unity-code-skill/references/global-skill-routing.md",
    "unity-code-skill/references/ai-hosts.md",
    *("unity-code-skill/scripts/" + name + ".py" for name in (
        "host_link", "read_topic", "skill_pack_update", "performance_routes", "claude_session_start",
        "companion_checkout", "optimization_link")),
}


def digest(value):
    return sha256(json.dumps(value, sort_keys=True, ensure_ascii=False).encode()).hexdigest()


def catalog(questions=None, key=None):
    """Bind by label, never by the row number or current release count."""
    text = QUESTIONS.read_text(encoding="utf-8") if questions is None else questions
    index = CASE_INDEX.read_text(encoding="utf-8") if key is None else key
    statements = re.findall(rf"^- `({ID})` (.+)$", text, re.M)
    keys = re.findall(rf"^\| `({ID})` \| ([^|]+?) \| ([YN]) \|$", index, re.M)
    counts = Counter(k for k, _ in statements)
    if (not keys or counts != Counter(k for k, _, _ in keys) or max(counts.values()) != 1
            or len(set(s for _, s in statements)) != len(statements)):
        raise ValueError("Require one unique question and answer key per operation ID")
    prompts = dict(statements)
    return {k: {"skill": "unity-" + k.split(".")[0] + "-skill", "prefix": prefix,
                "question": prompts[k], "answer": answer} for k, prefix, answer in keys}


def menu_rows(menu):
    """Accept operation tables and bullet menus, including menus from Qin Optimization."""
    lines = menu.split("## Choose an operation\n", 1)[-1].splitlines()
    rows = {}
    for i, line in enumerate(lines):
        if line.startswith("|"):
            if re.match(r"^\| *:?-{3}", line) or re.match(r"^\| *:?-{3}", lines[i+1] if i+1 < len(lines) else ""):
                continue
            title = line.split("|")[1]
        elif line.startswith(("- ", "* ")):
            title = re.sub(r"\]\([^)]+\)", "]", line[2:])
        else:
            continue
        prefix = " ".join(re.findall(r"[\w-]+", title)[:6])
        if not prefix or prefix in rows:
            raise ValueError(f"Ambiguous menu label {prefix!r}")
        rows[prefix] = line
    if not rows:
        raise ValueError("No operations parsed from the shipped menu")
    return rows


def bind(skill, menu, cases):
    rows = menu_rows(menu)
    wanted = {v["prefix"]: k for k, v in cases.items() if v["skill"] == skill}
    if set(wanted) != set(rows) or len(wanted) != sum(v["skill"] == skill for v in cases.values()):
        raise ValueError(f"{skill} menu coverage changed. Add {sorted(rows.keys()-wanted.keys())}, "
                         f"review stale or duplicate keys {sorted(wanted.keys()-rows.keys())}")
    return {wanted[label]: row for label, row in rows.items()}


def inspect_pack(root, names, spelling, selected):
    """Run inside a fresh process with the selected installed reader and its host call syntax."""
    sys.path.insert(0, str(root / "unity-code-skill/scripts"))
    import read_topic as reader
    if reader.PACK != root.resolve():
        raise ValueError("The topic reader is from another installation")
    cases = catalog()
    if set(names) != {v["skill"] for v in cases.values()}:
        raise ValueError("The released Skills and operation cases differ")
    # Validate the companion once per process. All menu reads use the same verified local checkout.
    link = reader.optimization_link
    companion = link.resolve(install=False)
    link.resolve = lambda **kwargs: companion
    result = {}
    for name in names:
        call = spelling.replace("unity-ui-skill", name)
        menu = reader.read_topic(call, MENU, local_only=True)
        for key, row in bind(name, menu, cases).items():
            if selected is not None and key not in selected:
                continue
            procedures = {}
            for address in re.findall(r"\]\(([^)]+)\)", row):
                if address.startswith(("https://", "http://")):
                    continue
                page = address.split("#", 1)[0] or "SKILL.md"
                path = (root / name / page).resolve()
                relative = path.relative_to(root.resolve()).as_posix()
                if path.name == "SKILL.md" or (path.suffix == ".md" and "/references/" in relative):
                    body = reader.read_topic(call, address, local_only=True)
                    if not body.strip():
                        raise ValueError(f"{key} has an empty procedure at {address}")
                    procedures[relative + "#" + address.partition("#")[2]] = digest(body)
                else:
                    procedures[relative] = sha256(path.read_bytes()).hexdigest()
            result[key] = {"text": digest([cases[key], row]), "links": procedures}
    return result


def scope(current, previous):
    """Keep stable IDs across reorderings. Deleted operations invalidate their remaining siblings."""
    cases = current["cases"]
    if not previous or previous.get("shared") != current["shared"]:
        return sorted(cases)
    old = previous["cases"]
    affected = {k.split(".")[0] for k in old.keys() - cases.keys()}
    if previous.get("excerpts") != current.get("excerpts"):
        affected.update(("code", "performance"))
    return sorted(k for k, v in cases.items() if k.split(".")[0] in affected or old.get(k) != v)


def remaining_text(path, covered, rows):
    """Hash the unclaimed text too. Never skip a change outside a named procedure."""
    from read_topic import markdown_headings
    lines = path.read_text(encoding="utf-8").splitlines()
    headings = markdown_headings(lines)
    omit = set()
    for i, heading in enumerate(headings):
        if heading.anchor in covered and heading.anchor != "choose-an-operation":
            end = next((h.line for h in headings[i+1:] if h.depth <= heading.depth), len(lines))
            omit.update(range(heading.line, end))
    return digest([s for i, s in enumerate(lines) if i not in omit and s not in rows])


def snapshot(records, files, companion):
    """Include procedure text and non-menu inputs. A shared adapter change invalidates every host."""
    shared = {path: files.get(path) for path in SHARED}
    project = HERE.parents[3]
    manifest = json.loads((project / "plugins/qin-unity-skills/plugin.json").read_bytes())
    manifest.pop("version", None)
    shared.update(manifest=digest(manifest),
                  prompt=digest(QUESTIONS.read_text(encoding="utf-8").split("\n## ", 1)[0]))
    for tool in (Path(__file__), HERE / "operation_acceptance.py", HERE / "host_acceptance.py",
                 HERE / "host_release.py", project / "install_skill_pack.py"):
        shared[tool.name] = sha256(tool.read_bytes()).hexdigest()
    # A menu row and the linked sections already participate in their own case digest.
    anchors = defaultdict(set)
    for record in records.values():
        for address in record["links"]:
            page, _, anchor = address.partition("#")
            anchors[page].add(anchor)
    pack = project / "plugins/qin-unity-skills/skills"
    owners = defaultdict(dict)
    for path, blob in files.items():
        if "/" in path and path not in SHARED:
            name = path.split("/", 1)[0]
            source = pack / path
            if path.endswith(".md") and source.is_file():
                rows = set()
                if path == name + "/SKILL.md":
                    text = source.read_text(encoding="utf-8")
                    if "## Choose an operation" in text:
                        body = text.split("## Choose an operation", 1)[1].split("\n## ", 1)[0]
                        rows = {line for line in body.splitlines() if line.startswith(("|", "- ", "* "))}
                if rows or path in anchors:
                    blob = remaining_text(source, anchors[path], rows)
            owners[name][path] = blob
    stamps = {name: digest(values) for name, values in owners.items()}
    inputs = {}
    for key, record in records.items():
        skill = "unity-" + key.split(".")[0] + "-skill"
        dependencies = {name.split("/", 1)[0] for name in record["links"]} | {skill}
        inputs[key] = digest([record, {name: stamps.get(name) for name in dependencies},
                              {name: companion[name] for name in dependencies if name in companion}])
    # These displayed excerpts cite lines in files outside the shipped plugin.
    rules = pack / "unity-performance-skill/assets/CaseLibrary/demos/code-rules.js"
    excerpts = set(re.findall(r'"file": "([^"]+)"', rules.read_text(encoding="utf-8")))
    excerpts.add(".agents/skills/testing-skill/tests/case_runtime.mjs")
    code = {name: sha256((project / name).read_bytes()).hexdigest() for name in sorted(excerpts)}
    return {"shared": digest(shared), "cases": inputs, "excerpts": digest(code)}


def previous_receipt(path):
    try:
        saved = json.loads(path.read_bytes())
        data = saved["snapshot"]
        if (isinstance(data, dict) and isinstance(data.get("cases"), dict)
                and saved["checksum"] == digest(data)):
            return data
    except (OSError, ValueError, KeyError, TypeError):
        pass
    return None


def check(roots, run, tree, files, *, full=False):
    import host_acceptance as acceptance
    import optimization_link
    from hidden_process import hidden_process_options

    def probe(host, spelling, selected):
        root = roots.get(host, roots["codex"])
        worker = [sys.executable, "-B", str(Path(__file__).resolve()), str(root), spelling]
        env = dict(os.environ, QIN_SKILL_HOST=host, QIN_SKILLS_OFFLINE="1")
        reply = subprocess.run(worker, input=json.dumps([acceptance.release_names(), selected]),
                               text=True, encoding="utf-8", env=env, cwd=run, capture_output=True,
                               timeout=180, **hidden_process_options())
        if reply.returncode:
            raise ValueError(f"{host} operation check failed. {reply.stderr[-700:]}")
        return json.loads(reply.stdout)

    reference = probe("codex", "unity-ui-skill", None)
    companion = optimization_link.resolve(install=False)
    revision = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=companion, encoding="utf-8", errors="replace").strip()
    state = snapshot(reference, files, {name: revision for name in optimization_link.DOMAINS})
    prior = None if full else previous_receipt(acceptance.update.DATA / RECEIPT)
    selected = scope(state, prior)
    expected = {key: reference[key] for key in selected}
    for host, (calls, *_) in acceptance.HOSTS.items():
        for call in calls:
            observed = probe(host, call, selected)
            if observed != expected:
                wrong = [k for k in set(observed) | set(expected) if observed.get(k) != expected.get(k)]
                raise ValueError(f"{host} returned different operation content for {sorted(wrong)}")
    if any(k.startswith(("code.", "performance.")) for k in selected):
        for host in acceptance.HOSTS:
            subprocess.run(["node", "--test", str(HERE.parent / "tests/case_runtime.mjs")], cwd=run,
                           env=dict(os.environ, QIN_SKILL_HOST=host), check=True, stdout=sys.stderr,
                           timeout=90, **hidden_process_options())
    receipt = dict(tree=tree, snapshot=state, checksum=digest(state), selected=selected)
    (run / (RECEIPT + ".pending")).write_text(json.dumps(receipt), encoding="utf-8")
    return dict(total=len(reference), checked=len(selected), unchanged=len(reference)-len(selected),
                links=sum(len(v["links"]) for v in expected.values()), hosts=list(acceptance.HOSTS))


def promote(run, tree, update):
    """Only a checked tree that was published and synced can become the local comparison point."""
    source = run / RECEIPT
    if source.is_file() and previous_receipt(source) and json.loads(source.read_bytes())["tree"] == tree:
        update.write_file(update.DATA / RECEIPT, source.read_bytes())
        return True
    return False


if __name__ == "__main__":
    names, active = json.load(sys.stdin)
    print(json.dumps(inspect_pack(Path(sys.argv[1]), names, sys.argv[2], active)))
