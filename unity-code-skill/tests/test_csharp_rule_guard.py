import importlib.util
import json
import re
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


SCRIPT_PATH = Path(__file__).resolve().parents[1] / "scripts" / "csharp_rule_guard.py"
SPEC = importlib.util.spec_from_file_location("csharp_rule_guard", SCRIPT_PATH)
module = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(module)


class CSharpRuleGuardTests(unittest.TestCase):
    def run_checker(self, cwd, *args):
        result = subprocess.run([sys.executable, "-IB", SCRIPT_PATH, *args], cwd=cwd,
                                capture_output=True, text=True, encoding="utf-8")
        self.assertIn(result.returncode, (0, 1), result.stderr)
        self.assertEqual(result.stderr, "")
        payload = json.loads(result.stdout)
        self.assertEqual(payload["status"], "fail" if result.returncode else "pass")
        return payload["results"]

    def test_encoding_failure_does_not_abort_batch_or_modify_source(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            raw = "// 保存完成\r\n_ = Save();\r\n".encode("gb18030")
            (root / "Legacy.cs").write_bytes(raw)
            (root / "Current.cs").write_bytes("var user = new User();\n".encode("utf-8-sig"))
            (root / "Invalid.cs").write_bytes(b"\xff")
            names = ("Legacy.cs", "Current.cs", "Invalid.cs")
            original = self.run_checker(root, *names)
            self.assertEqual([it["violations"][0]["code"] for it in original],
                             ["source-encoding", "obvious-var", "source-encoding"])
            checked = self.run_checker(root, "--fallback-encoding", "gb18030", *names)
            self.assertEqual(checked[0]["fallback_encoding"], "gb18030")
            self.assertEqual(checked[0]["violations"][0]["code"], "discard-assignment")
            self.assertEqual(checked[0]["violations"][0]["line"], 2)
            self.assertEqual(checked[1:], original[1:])
            self.assertEqual((root / "Legacy.cs").read_bytes(), raw)

    def test_line_endings_preserve_findings_and_source_bytes(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            lines = ["// 保存完成", "public bool Save(Data x) => controller.Save(x);", "var x = new Test();", ""]
            files = {}
            for encoding in ("utf-8", "utf-8-sig", "gb18030"):
                for index, newline in enumerate(("\n", "\r\n", "\r")):
                    name = f"Source-{encoding}-{index}.cs"
                    files[name] = newline.join(lines).encode(encoding)
                    (root / name).write_bytes(files[name])
            results = self.run_checker(root, "--fallback-encoding", "gb18030", *files)
            self.assertEqual(len(results), len(files))
            for row in results:
                self.assertEqual(sorted((v["line"], v["code"]) for v in row["violations"]),
                                 [(2, "pass-through-wrapper"), (3, "obvious-var")])
                name = Path(row["path"]).name
                self.assertEqual((root / name).read_bytes(), files[name])

    def test_legacy_git_scope_filters_tracked_and_scans_untracked_lines(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            def git(*args):
                subprocess.run(["git", *args], cwd=root, check=True, capture_output=True)
            git("init", "-q")
            first = "// 保存完成\n_ = Old();\n".encode("gb18030")
            (root / "Tracked.cs").write_bytes(first)
            git("add", "Tracked.cs")
            git("-c", "user.name=Fixture", "-c", "user.email=test@example.invalid",
                "-c", "commit.gpgSign=false", "commit", "-m", "Fixture")
            (root / "Tracked.cs").write_bytes(first + b"_ = Added();\n")
            (root / "New.cs").write_bytes(first)
            items = self.run_checker(root, "--fallback-encoding", "gb18030", "--diff-from", "HEAD",
                                     "Tracked.cs", "New.cs")
            self.assertEqual([[v["line"] for v in it["violations"]] for it in items], [[3], [2]])

    def codes(self, source):
        return {item["code"] for item in module.csharp_violations(source)}

    def test_pattern_wildcards_and_lambda_arrows_are_allowed(self):
        source = """case _:
    break;
int Score(int score) => score switch
{
    0 => 0,
    _ => score
};
Func<int, int> identity = (_) => 1;
"""
        self.assertEqual(self.codes(source), set())
        self.assertEqual(self.codes("_ = ReadAsync();\n(Record item, _) = Read();\n"), {"discard-assignment", "discard-binding"})

    def test_unity_csharp_rejects_named_pitfalls(self):
        source = "\n".join(["_ = SaveDataAsync();", "var controller = new PlayerController();", "void SaveData() { SaveData(); }", "public bool SaveData(Data value) => _provider.SaveData(value);", "SaveData(", "    value);", "Widget widget = new Widget(", "    first,", "    second);"])
        self.assertTrue({"discard-assignment", "obvious-var", "self-recursion", "pass-through-wrapper", "avoidable-vertical-call"}.issubset(self.codes(source)))

    def test_unity_csharp_rejects_multiline_self_recursion_and_pass_through_wrapper(self):
        source = "\n".join(["void SaveData()", "{", "    SaveData();", "}", "", "public bool PersistData(Data value)", "{", "    return _provider.PersistData(value);", "}"])
        self.assertTrue({"self-recursion", "pass-through-wrapper"}.issubset(self.codes(source)))

    def test_same_name_call_distinguishes_recursion_from_overload_and_owner(self):
        source = """void Save(Data data) => this.Save(data);
void Load(Data data) => Load(data, true);
void Apply(Data data) => this._receiver.Apply(data);
"""
        findings = module.csharp_violations(source)
        self.assertEqual([(item["code"], item["line"]) for item in findings], [("self-recursion", 1), ("pass-through-wrapper", 3)])

    def test_unity_csharp_allows_direct_call_explicit_type_and_marked_facade(self):
        source = "\n".join(["await SaveDataAsync();", "PlayerController controller = new PlayerController();", "// code-gate: semantic-boundary=public validation", "public bool SaveData(Data value) => _provider.SaveData(value);"])
        self.assertEqual(self.codes(source), set())

    def test_changed_line_filter_does_not_fail_for_legacy_violation_outside_patch(self):
        violations = [module.violation("legacy", 2, "old"), module.violation("new", 7, "new", 9)]
        self.assertEqual([item["code"] for item in module.filter_violations(violations, {8})], ["new"])

    def test_new_code_after_a_blank_line_keeps_its_actual_line(self):
        source = "class Fixture {\n\n    var item = new Value();\n}\n"
        scoped = module.filter_violations(module.csharp_violations(source), {3})
        self.assertEqual([(finding["code"], finding["line"]) for finding in scoped], [("obvious-var", 3)])

    def test_comments_and_literals_are_excluded_from_the_rule_scan(self):
        source = "\n".join([
            "/*", "    _ = Call();", "    var fake = new Widget();", "*/",
            'string example = """', "    var sample = new Widget();", '""";',
            'void Say() => Output("A closing )");',
            'void Speak() => Output("first,,last");',
        ])
        self.assertEqual(self.codes(source), set())

    def test_forwarding_requires_unchanged_arguments_and_reports_changes_inside_the_body(self):
        changed = "void Scale(int count) => Output(count + count);\n"
        self.assertEqual(self.codes(changed), set())
        forwarding = "void Save(ref Data value)\n{\n    Output(ref value);\n}\n"
        scoped = module.filter_violations(module.csharp_violations(forwarding), {3})
        self.assertEqual([(item["code"], item["line"], item["end_line"]) for item in scoped], [("pass-through-wrapper", 1, 4)])


class RuntimeCostTests(unittest.TestCase):
    """The rules in references/unity-csharp-rules.md#runtime-cost-rules, each with a bad and a good form."""

    def costs(self, body, usings=""):
        source = f"{usings}class Fixture : MonoBehaviour\n{{\n{body}\n}}\n"
        return sorted((item["code"], item["line"] - 2 - usings.count("\n")) for item in module.deduplicate_violations(
            module.cost_violations(source, module.blank_literals(source))))

    def test_each_frame_rule_reports_its_line(self):
        cases = {
            "foreach (Enemy enemy in _enemies) enemy.Tick();": "frame-loop",
            "while (_index < _items.Count) _index++;": "frame-loop",
            '_label.text = "Ammo " + _ammo;': "frame-string",
            '_label.text = $"Ammo {_ammo}";': "frame-string",
            "_label.text = _ammo.ToString();": "frame-string",
            "Debug.Log(_state);": "frame-log",
            "_body = GetComponent<Rigidbody>();": "frame-lookup",
            'Move(GameObject.Find("Player"));': "frame-lookup",
            "Face(Camera.main.transform);": "frame-lookup",
            "_animator.SetFloat(\"Speed\", _speed);": "frame-lookup",
            "_material.SetFloat(Shader.PropertyToID(_name), _speed);": "frame-lookup",
            "_hits = new List<int>();": "frame-allocation",
            "_hits = new int[8];": "frame-allocation",
            "try { Load(); } catch (IOException error) { Report(error); }": "frame-try",
        }
        for callback in ("Update", "LateUpdate", "FixedUpdate"):
            for line, code in cases.items():
                with self.subTest(callback=callback, line=line):
                    self.assertEqual(self.costs(f"private void {callback}()\n{{\n{line}\n}}"), [(code, 3)])

    def test_linq_needs_its_namespace(self):
        body = "private void Update()\n{\n_alive = _enemies.Count(IsAlive);\n}"
        self.assertEqual(self.costs(body, "using System.Linq;\n"), [("frame-allocation", 3)])
        self.assertEqual(self.costs(body), [])

    def test_calls_are_followed_inside_the_type_only(self):
        body = """private void Update() => Refresh();
private void Refresh() { Count(); }
private void Count()
{
    foreach (Enemy enemy in _enemies) _alive++;
}
private void Awake()
{
    foreach (Enemy enemy in _enemies) enemy.Died += OnDied;
}
private class Other
{
    private void Refresh() { for (int i = 0; i < 3; i++) Step(i); }
}"""
        self.assertEqual(self.costs(body), [("frame-loop", 5)])

    def test_work_behind_a_change_key_or_deadline_is_accepted(self):
        for guard in ("if (_gun.Ammo == _shown) return;", "if (Time.time < _next) return;"):
            with self.subTest(guard=guard):
                self.assertEqual(self.costs(f'private void Update()\n{{\n{guard}\n_label.text = "Ammo " + _gun.Ammo;\n}}'), [])
        self.assertEqual(self.costs("private void Update()\n{\nif (Input.GetKeyDown(KeyCode.F)) Debug.Log(_state);\n}"), [])
        self.assertEqual(self.costs("private void Update()\n{\nif (_target == null) return;\n_label.text = $\"{_target.Id}\";\n}"),
                         [("frame-string", 4)])

    def test_a_stated_bound_accepts_required_frame_work_and_an_empty_one_does_not(self):
        loop = "private void Update()\n{\n// code-gate: frame-work=%s\nfor (int i = 0; i < 4; i++) _wheels[i].Turn();\n}"
        self.assertEqual(self.costs(loop % "four wheels always turn"), [])
        self.assertEqual(self.costs(loop % ""), [("frame-loop", 4)])

    def test_frame_coroutines_and_timed_coroutines_are_told_apart(self):
        frame = "private IEnumerator Run()\n{\nwhile (true)\n{\n_text = \"HP \" + _health;\nyield return null;\n}\n}"
        self.assertEqual(self.costs(frame), [("frame-string", 5)])
        timed = "private IEnumerator Heal()\n{\nwhile (true)\n{\nforeach (Enemy enemy in _alive) enemy.Heal(_amount);\nyield return _wait;\n}\n}"
        self.assertEqual(self.costs(timed), [])
        self.assertEqual(self.costs(timed.replace("_wait;", "new WaitForSeconds(.5f);")), [("loop-wait", 6)])

    def test_loops_tags_and_expected_cases_are_checked_everywhere(self):
        self.assertEqual(self.costs('private void Load()\n{\nforeach (Item item in _items) Debug.Log(item.name);\n}'), [("loop-log", 3)])
        self.assertEqual(self.costs('private void Load()\n{\nforeach (Item item in _items) text += item.name + ",";\n}'), [("loop-concat", 3)])
        self.assertEqual(self.costs('private void OnTriggerEnter(Collider other)\n{\nif (other.tag == "Player") Open();\n}'), [("tag-compare", 3)])
        self.assertEqual(self.costs('private void OnTriggerEnter(Collider other)\n{\nif (other.CompareTag("Player")) Open();\n}'), [])
        self.assertEqual(self.costs("private void Read()\n{\ntry { _heal = int.Parse(_text); } catch { _heal = 1; }\n}"), [("exception-branch", 3)])
        self.assertEqual(self.costs("private void Read()\n{\ntry { Use(_byId[_id]); }\ncatch (KeyNotFoundException) { Clear(); }\n}"), [("exception-branch", 4)])
        self.assertEqual(self.costs("private void Read()\n{\nif (!int.TryParse(_text, out _heal)) _heal = 1;\n}"), [])
        self.assertEqual(self.costs("private void Read()\n{\ntry { _text = File.ReadAllText(_path); }\ncatch (IOException error) { Debug.LogError(error); }\n}"), [])

    def test_comments_and_literals_do_not_count(self):
        body = 'private void Update()\n{\n// for (;;) Debug.Log("x" + y);\n_state = "foreach (a in b) try {";\n}'
        self.assertEqual(self.costs(body), [])

    def test_the_command_checks_runtime_files_and_leaves_editor_and_tests_alone(self):
        source = "using UnityEngine;\nclass Radar : MonoBehaviour\n{\n    void Update() { foreach (Enemy enemy in _all) enemy.Tick(); }\n}\n"
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            names = ("Assets/Scripts/Radar.cs", "Assets/Editor/Radar.cs", "Assets/Tests/Radar.cs")
            for name in names:
                (root / name).parent.mkdir(parents=True)
                (root / name).write_text(source, encoding="utf-8", newline="\r\n")
            done = subprocess.run([sys.executable, "-IB", SCRIPT_PATH, *names], cwd=root, capture_output=True, text=True, encoding="utf-8")
            self.assertEqual((done.returncode, done.stderr), (1, ""))
            rows = [[(v["code"], v["line"]) for v in row["violations"]] for row in json.loads(done.stdout)["results"]]
            self.assertEqual(rows, [[("frame-loop", 4)], [], []])

    def test_a_new_saved_value_goes_through_the_data_owner(self):
        source = ("using UnityEngine;\nclass Best : MonoBehaviour\n{\n    void Record(int best)\n    {\n"
                  "        PlayerPrefs.SetInt(\"best\", best);\n        PlayerPrefs.Save();\n    }\n    // PlayerPrefs.SetInt(\"old\", 1);\n"
                  "    int Read() => PlayerPrefs.GetInt(\"best\", 0);\n}\n")
        owned = source.replace("        PlayerPrefs.SetInt(", "        // code-gate: save-owner=SettingsStore keeps this key\n        PlayerPrefs.SetInt(")
        empty = source.replace("        PlayerPrefs.SetInt(", "        // code-gate: save-owner=\n        PlayerPrefs.SetInt(")
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            names = ("Assets/Scripts/Best.cs", "Assets/Scripts/Owned.cs", "Assets/Scripts/Empty.cs", "Assets/Editor/Best.cs")
            for name, text in zip(names, (source, owned, empty, source)):
                (root / name).parent.mkdir(parents=True, exist_ok=True)
                (root / name).write_text(text, encoding="utf-8")
            done = subprocess.run([sys.executable, "-IB", SCRIPT_PATH, *names], cwd=root, capture_output=True, text=True, encoding="utf-8")
            self.assertEqual((done.returncode, done.stderr), (1, ""))
            rows = [[(v["code"], v["line"]) for v in row["violations"]] for row in json.loads(done.stdout)["results"]]
            self.assertEqual(rows, [[("direct-save", 6)], [], [("direct-save", 7)], []])

    def test_every_reported_cost_code_is_listed(self):
        import csharp_cost_rules
        reported = set(re.findall(r'report\("([a-z-]+)"', (SCRIPT_PATH.parent / "csharp_cost_rules.py").read_text(encoding="utf-8")))
        named = {code for pattern in (r'"((?:frame|loop)-[a-z]+)"',) for code in re.findall(pattern, (SCRIPT_PATH.parent / "csharp_cost_rules.py").read_text(encoding="utf-8"))}
        self.assertEqual(reported | named, set(csharp_cost_rules.CODES))

    def hook(self, path, cwd):
        done = subprocess.run([sys.executable, "-B", SCRIPT_PATH.parent / "claude_csharp_check.py"], cwd=cwd, capture_output=True, encoding="utf-8",
                              input=json.dumps({"tool_name": "Write", "tool_input": {"file_path": str(path)}}))
        self.assertEqual((done.returncode, done.stderr), (0, ""))
        return json.loads(done.stdout) if done.stdout else None

    def test_the_write_hook_returns_cost_findings_in_added_lines_only(self):
        bad = "class Radar\n{\n    void Update() { foreach (Enemy enemy in _all) enemy.Tick(); }\n}\n"
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp).resolve()
            (root / "Assets/Editor").mkdir(parents=True)
            for name, text in (("Assets/Radar.cs", bad), ("Assets/Editor/Radar.cs", bad), ("Assets/Notes.txt", bad),
                               ("Assets/Clean.cs", "class Clean\n{\n    void Update() { _time += Time.deltaTime; var x = new Clean(); }\n}\n")):
                (root / name).write_text(text, encoding="utf-8")
            reply = self.hook(root / "Assets/Radar.cs", root)
            self.assertEqual((reply["decision"], reply["hookSpecificOutput"]["hookEventName"]), ("block", "PostToolUse"))
            self.assertIn("Line 3, frame-loop", reply["reason"])
            self.assertIn("unity-csharp-rules.md", reply["reason"])
            for name in ("Assets/Editor/Radar.cs", "Assets/Notes.txt", "Assets/Clean.cs", "Assets/Missing.cs"):
                self.assertIsNone(self.hook(root / name, root), name)
            def git(*args):
                subprocess.run(["git", *args], cwd=root, check=True, capture_output=True)
            git("init", "-q")
            git("add", "Assets/Radar.cs")
            git("-c", "user.name=Fixture", "-c", "user.email=test@example.invalid", "-c", "commit.gpgSign=false", "commit", "-m", "Fixture")
            self.assertIsNone(self.hook(root / "Assets/Radar.cs", root), "An older finding stays with its owner")
            (root / "Assets/Radar.cs").write_text(bad.replace("}\n}", "}\n    void LateUpdate() { Debug.Log(_state); }\n}"), encoding="utf-8")
            self.assertIn("Line 4, frame-log", self.hook(root / "Assets/Radar.cs", root)["reason"])
            self.assertNotIn("frame-loop", self.hook(root / "Assets/Radar.cs", root)["reason"])
