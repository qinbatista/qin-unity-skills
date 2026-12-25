import importlib.util
import json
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
