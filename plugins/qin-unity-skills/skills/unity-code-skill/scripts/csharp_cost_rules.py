"""Find Unity C# that breaks the runtime cost rules in references/unity-csharp-rules.md."""

import re

from qin_rule_guard_common import violation


NAMES = {"if", "for", "foreach", "while", "switch", "using", "lock", "catch", "fixed", "when", "nameof", "typeof", "return", "new"}
METHOD = re.compile(r"(?<![\w.])(?:[\w<>\[\],.?]+\s+)+(?P<name>[A-Za-z_]\w*)\s*\([^()]*\)\s*(?P<open>\{|=>)")
TYPE = re.compile(r"\b(?:class|struct|record)\s+\w+[^{;]*\{")
FRAME = re.compile(r"\bvoid\s+(?:Update|LateUpdate|FixedUpdate|OnGUI|OnTriggerStay|OnCollisionStay)(?:2D)?\s*\(")
LOOP = re.compile(r"\b(?:foreach|for|while)\s*\(|\bdo\s*(?=\{)")
IF = re.compile(r"\bif\s*\(")
CALL = re.compile(r"(?:(?<![\w.])|(?<=\bthis\.))(?P<name>[A-Za-z_]\w*)\s*\(")
TRY = re.compile(r"\btry\s*\{")
LOG = re.compile(r"\bDebug\.Log(?:Format)?\s*\(|(?<![\w.])print\s*\(")
LOOKUP = re.compile(r"\b(?:GetComponents?(?:InChildren|InParent)?|TryGetComponent|Find(?:WithTag|GameObjectsWithTag|GameObjectWithTag|ObjectOfType|ObjectsOfType|FirstObjectByType|AnyObjectByType|ObjectsByType))\s*[<(]|\b(?:GameObject|Shader|transform)\.Find\s*\(|\bCamera\.main\b|\bResources\.Load\b|\bShader\.PropertyToID\s*\(|\bAnimator\.StringToHash\s*\(")
NAMED = re.compile(r'(?<!PlayerPrefs)\.Set(?:Float|Int|Integer|Bool|Trigger|Color|Vector|Texture)\s*\(\s*"')
CREATE = re.compile(r"\bnew\s+(?:List|Dictionary|HashSet|Queue|Stack|SortedSet|StringBuilder|WaitFor\w+)\b|\bnew\s+[\w.]+\s*\[")
LINQ = re.compile(r"\.(?:Where|Select|SelectMany|OrderBy|OrderByDescending|GroupBy|ToList|ToArray|ToDictionary|Any|All|First|FirstOrDefault|Last|LastOrDefault|Count|Sum|Min|Max|Average|Distinct)\s*(?:<[^<>()]*>)?\(")
TEXT = re.compile(r'\$@?"|@\$"|"\s*\+(?!\+)|\+\s*[$@]*"|\bstring\.(?:Format|Concat|Join)\s*\(|\.ToString\s*\(')
TAG = re.compile(r'\.tag\s*(?:==|!=)|\.tag\.Equals\s*\(|(?:==|!=)\s*[\w.]+\.tag\b')
WAIT = re.compile(r"\bnew\s+WaitFor\w+")
JOIN = re.compile(r'[\w.\]]+\s*\+=\s*[^;\n]*"')
PARSE = re.compile(r"\b(?:s?byte|u?short|u?int|u?long|float|double|decimal|bool|Enum|Guid|DateTime|TimeSpan)\.Parse(?:Exact)?\s*[<(]")
EXPECTED = re.compile(r"\bcatch\s*\(\s*(?:System\.)?(?:KeyNotFound|Format|IndexOutOfRange|ArgumentOutOfRange|NullReference|MissingReference|Overflow|InvalidCast)Exception\b")
# A comparison, a key press or a time gate narrows a branch to the frames that need it. A null or flag test does not.
NARROW = re.compile(r"(?:==|!=|<=?|>=?)\s*(?!null\b|true\b|false\b|[=>])[\w.(\-]|(?:Down|Up|PressedThisFrame|ReleasedThisFrame|Raycast|TryDequeue)\b")
NOT_NARROW = re.compile(r"[\w.\])]+\s*(?:==|!=)\s*(?:null|true|false)\b|<[\w\[\], .?]+>\s*\(|=>")
MARK = re.compile(r"//\s*code-gate:\s*frame-work=\s*\S")
PAIRS = {"(": ")", "{": "}", "[": "]"}
CODES = frozenset(("frame-loop", "frame-try", "frame-lookup", "frame-log", "frame-allocation", "frame-string", "loop-log", "loop-wait", "loop-concat", "tag-compare", "exception-branch"))


def closing(code, start):
    """Index of the bracket that closes the one at start."""
    opener, closer, depth = code[start], PAIRS[code[start]], 0
    for index in range(start, len(code)):
        if code[index] == opener:
            depth += 1
        elif code[index] == closer:
            depth -= 1
            if not depth:
                return index
    return len(code)


def statement(code, start):
    """Span of the block or single statement at start."""
    while start < len(code) and code[start].isspace():
        start += 1
    if start < len(code) and code[start] == "{":
        return start, closing(code, start)
    index = start
    while index < len(code) and code[index] != ";":
        index = closing(code, index) + 1 if code[index] in PAIRS else index + 1
    return start, index


def enclosing_end(code, position, limit):
    depth = 0
    for index in range(position, limit):
        if code[index] == "{":
            depth += 1
        elif code[index] == "}":
            depth -= 1
            if depth < 0:
                return index
    return limit


class Source:
    def __init__(self, text, code):
        self.text, self.code, self.lines = text, code, text.splitlines()
        self.types = [(match.end() - 1, closing(code, match.end() - 1)) for match in TYPE.finditer(code)]
        self.methods = []
        for match in METHOD.finditer(code):
            if match["name"] in NAMES or re.match(r"\s*(?:return|await|else|new|throw)\b", match.group()):
                continue
            opened = match.start("open")
            body = (opened, closing(code, opened)) if match["open"] == "{" else (match.end(), statement(code, match.end())[1])
            self.methods.append((match["name"], body, self.owner(opened), bool(FRAME.search(match.group()))))
        self.loops = []
        for match in LOOP.finditer(code):
            head = closing(code, match.end() - 1) + 1 if match.group().endswith("(") else match.end()
            if code[head:head + 40].lstrip()[:1] != ";":
                self.loops.append((match.start(), *statement(code, head)))
        self.branches = []
        for match in IF.finditer(code):
            end = closing(code, match.end() - 1)
            condition = code[match.end():end]
            start, stop = statement(code, end + 1)
            self.branches.append((start, stop, condition))
            if re.match(r"\{?\s*(?:return|yield\s+break|continue)\b", code[start:stop + 1]):
                self.branches.append((stop + 1, enclosing_end(code, stop + 1, len(code)), condition))

    def owner(self, position):
        spans = [span for span in self.types if span[0] < position < span[1]]
        return max(spans, default=None)

    def narrowed(self, position, span, *, any_test=False):
        """True when a test inside the span keeps this position out of an ordinary frame."""
        for start, stop, condition in self.branches:
            if span[0] < start <= position <= stop and (any_test or NARROW.search(NOT_NARROW.sub(" ", condition))):
                return True
        return False

    def frame_spans(self):
        """Bodies that run every frame, followed through calls inside the same type."""
        queue = [(body, owner, True) for _, body, owner, frame in self.methods if frame]
        for start, begin, stop in self.loops:
            if re.search(r"\byield\s+return\s+(?:null|0)\s*;", self.code[begin:stop]):
                queue.append(((begin, stop), self.owner(start), False))
        found, seen = [], set()
        while queue:
            span, owner, direct = queue.pop(0)
            if span in seen:
                continue
            seen.add(span)
            found.append((span, direct))
            for call in CALL.finditer(self.code, *span):
                if self.narrowed(call.start(), span):
                    continue
                queue += [(body, owner, True) for name, body, home, _ in self.methods if name == call["name"] and home == owner]
        return found

    def line(self, position):
        return self.text.count("\n", 0, position) + 1

    def marked(self, line):
        return any(MARK.search(row) for row in self.lines[max(0, line - 3):line])


def cost_violations(text, code):
    """Return cost findings for one runtime source. The code argument has its comments and literals blanked."""
    source, found = Source(text, code), []

    def report(identifier, position, message):
        line = source.line(position)
        if not source.marked(line):
            found.append(violation(identifier, line, message))

    def scan(pattern, span, original=False):
        for match in pattern.finditer(text if original else code, *span):
            # A literal is blank in the code. Keep a match that also touches code outside a comment.
            if not original or not text[text.rfind("\n", 0, match.start()) + 1:match.start()].lstrip().startswith("//"):
                yield match.start()

    linq = "using System.Linq" in code
    for span, whole in source.frame_spans():
        for start, begin, stop in source.loops:
            if whole and span[0] < start < span[1]:
                report("frame-loop", start, "A loop sits in per-frame code. Keep a count or an active set from events, move timed work to a coroutine with a cached wait, narrow a search by cell or use a Job.")
        for start in scan(TRY, span):
            report("frame-try", start, "Keep try/catch out of per-frame code. Test the expected case with TryGetValue, TryParse or a state check.")
        for start in scan(LOOKUP, span):
            if not source.narrowed(start, span, any_test=True):
                report("frame-lookup", start, "Resolve this reference once in Awake or Start and keep it.")
        for start in scan(NAMED, span, True):
            report("frame-lookup", start, "Hash this parameter name once with Animator.StringToHash or Shader.PropertyToID.")
        for pattern, identifier, message, original in (
                (LOG, "frame-log", "Keep routine logs out of per-frame code.", False),
                (CREATE, "frame-allocation", "This allocates every frame. Keep one instance and reuse it.", False),
                (LINQ if linq else None, "frame-allocation", "LINQ allocates every frame. Fill a reused list with an explicit loop outside the frame path.", False),
                (TEXT, "frame-string", "This builds a string every frame. Build it when the displayed value changes.", True)):
            for start in scan(pattern, span, original) if pattern else ():
                if not source.narrowed(start, span):
                    report(identifier, start, message)
    for start, begin, stop in source.loops:
        for position in scan(LOG, (begin, stop)):
            report("loop-log", position, "Write one summary after the loop.")
        for position in scan(WAIT, (begin, stop)):
            report("loop-wait", position, "Create this wait once and reuse it.")
        for position in scan(JOIN, (begin, stop), True):
            report("loop-concat", position, "Append to one reused StringBuilder and build the string after the loop.")
    for position in scan(TAG, (0, len(code))):
        report("tag-compare", position, "Use CompareTag. Reading tag allocates a string.")
    for position in scan(EXPECTED, (0, len(code))):
        report("exception-branch", position, "Do not use an exception for an expected case. Use TryGetValue, TryParse or a state check.")
    for match in TRY.finditer(code):
        for position in scan(PARSE, (match.end(), closing(code, match.end() - 1))):
            report("exception-branch", position, "Use TryParse instead of catching a failed Parse.")
    return found


def is_runtime(path, text):
    """Editor tools and tests may loop, log and look things up freely."""
    return not ({"editor", "tests"} & {part.lower() for part in path.parts[:-1]} or re.search(r"^\s*using\s+(?:NUnit\.Framework|UnityEditor)\b", text, re.M))
