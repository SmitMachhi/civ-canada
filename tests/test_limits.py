"""Ratchet for the size rules in AGENTS.md and skill-issues.md.

Limits: files under 200 lines, functions under 50 lines, lines under 100
columns, encoding= on every text-mode open()/read_text()/write_text(), and in
web/js and web/dev no if/else/for/while body on its header's line.
Scope: pipeline/*.py, web/**/*.{js,css,html} (not web/data) and tests/*.py.
Tests are exempt from the file and function length limits only.

tests/limits_baseline.json records the offenders at the upstream import. A file
not in it must meet every limit. A recorded count may only go down, and when
it does the baseline must go down in the same commit:

    uv run python tests/test_limits.py --lower

That command only lowers or removes entries; it never raises or adds one.
"""

import ast
import json
import re
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BASELINE = Path(__file__).resolve().parent / "limits_baseline.json"
LOWER = "uv run python tests/test_limits.py --lower"
FILE_LIMIT = 200
FUNC_LIMIT = 50
COL_LIMIT = 100
METRICS = ("file_lines_over", "long_functions", "long_lines", "open_no_encoding",
    "oneline_bodies")
BODY_SCOPE = ("web/js/", "web/dev/")
SUFFIXES = {"pipeline": (".py",), "web": (".js", ".css", ".html"), "tests": (".py",)}


def scoped_files():
    """Tracked plus untracked-but-not-ignored files in scope, as posix paths. Skips the test
    outside a git checkout (the source zip of `pipeline package` ships these tests)."""
    cmd = ["git", "ls-files", "--cached", "--others", "--exclude-standard", "-z"]
    cmd += list(SUFFIXES)
    try:
        run = subprocess.run(cmd, cwd=ROOT, capture_output=True)
    except FileNotFoundError:
        raise unittest.SkipTest("git is not installed") from None
    if run.returncode:
        raise unittest.SkipTest("not a git checkout: the size ratchet needs git ls-files")
    out = run.stdout
    paths = sorted(set(p for p in out.decode("utf-8").split("\0") if p))
    keep = []
    for p in paths:
        top = p.split("/", 1)[0]
        if p.startswith("web/data/") or not p.endswith(SUFFIXES[top]):
            continue
        if (ROOT / p).is_file():
            keep.append(p)
    return keep


def py_functions(tree):
    """(name, start, length) of every def; lineno is the def line, not decorators."""
    out = []
    for n in ast.walk(tree):
        if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef)):
            out.append((n.name, n.lineno, n.end_lineno - n.lineno + 1))
    return out


def missing_encoding(call):
    """True for open()/x.read_text()/x.write_text() in text mode with no encoding=.

    Only the builtin name open is checked: x.open() is skipped because zipfile
    and gzip use it for binary streams and ast cannot tell the types apart.
    """
    f = call.func
    if isinstance(f, ast.Name) and f.id == "open":
        mode = call.args[1] if len(call.args) > 1 else None
        for k in call.keywords:
            if k.arg == "mode":
                mode = k.value
        if isinstance(mode, ast.Constant) and "b" in str(mode.value):
            return False
        positional = 3  # open(file, mode, buffering, encoding)
    elif isinstance(f, ast.Attribute) and f.attr == "read_text":
        positional = 0  # read_text(encoding, errors)
    elif isinstance(f, ast.Attribute) and f.attr == "write_text":
        positional = 1  # write_text(data, encoding, errors)
    else:
        return False
    if len(call.args) > positional:
        return False
    return not any(k.arg == "encoding" for k in call.keywords)


def py_findings(text):
    tree = ast.parse(text)
    funcs = py_functions(tree)
    calls = [n for n in ast.walk(tree) if isinstance(n, ast.Call) and missing_encoding(n)]
    calls.sort(key=lambda c: (c.lineno, c.col_offset))
    enc = [f"line {c.lineno}: {ast.unparse(c.func)}() without encoding=" for c in calls]
    return funcs, enc


# JavaScript has no stdlib parser, so this is a small scanner. It skips
# strings, template literals (with nested ${...}), comments and regex literals,
# and tracks brace depth. A "{" opens a function body when it follows:
#   "=>"                          arrow function        (starts at its params)
#   "function name?(...)"         declaration/expression (starts at "function")
#   "name(...)" where name is not if/for/while/switch/catch/with/await
#                                 method, getter, constructor (starts at name)
# Length runs from that start line to the line of the matching "}".
# What it cannot see: arrow functions with an expression body (no braces),
# computed method names like [key]() {...}, and a "/" after ")" or "}" that
# starts a regex rather than a division (it guesses division after ")" and
# regex after "}"). It does not validate the program; garbage in, garbage out.
JS_TOKEN = re.compile(r"""
    (?P<ws>\s+)
  | (?P<comment>//[^\n]*|/\*.*?\*/)
  | (?P<string>'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*")
  | (?P<word>[A-Za-z_$][\w$]*)
  | (?P<number>\d[\w.]*|\.\d\w*)
  | (?P<punct>=>|\.\.\.|[^\s\w$'"`])
""", re.S | re.X)
NOT_METHODS = {"if", "for", "while", "switch", "catch", "with", "await", "function"}
REGEX_AFTER_WORDS = {"return", "typeof", "case", "do", "else", "in", "of", "new",
    "delete", "void", "throw", "yield", "await", "instanceof"}
VALUE_PUNCT = {")", "]"}


def regex_allowed(prev):
    if not prev:
        return True
    text, kind = prev[-1][0], prev[-1][2]
    if kind == "word":
        return text in REGEX_AFTER_WORDS
    if kind in ("value", "string", "number"):
        return False
    return text not in VALUE_PUNCT


def scan_regex(src, pos):
    """End of the regex literal starting at src[pos] == '/', or None."""
    i, in_class = pos + 1, False
    while i < len(src):
        c = src[i]
        if c == "\n":
            return None
        if c == "\\":
            i += 2
            continue
        if c == "[":
            in_class = True
        elif c == "]":
            in_class = False
        elif c == "/" and not in_class:
            i += 1
            while i < len(src) and (src[i].isalpha()):
                i += 1
            return i
        i += 1
    return None


def scan_template(src, pos):
    """Scan template text from pos; return (end, opened_expr)."""
    i = pos
    while i < len(src):
        c = src[i]
        if c == "\\":
            i += 2
        elif c == "`":
            return i + 1, False
        elif c == "$" and src.startswith("${", i):
            return i + 2, True
        else:
            i += 1
    return i, False


def function_start(prev):
    """Start line if a "{" after the tokens in prev opens a function body."""
    if not prev:
        return None
    text, line, kind, extra = prev[-1]
    if text == "=>":
        before = prev[-2] if len(prev) > 1 else None
        if before is None:
            return line
        return before[3][1] if before[0] == ")" else before[1]
    if text != ")":
        return None
    i = extra[0]  # index in prev of the token before the matching "("
    if i < 0:
        return None
    name, name_line, name_kind = prev[i][0], prev[i][1], prev[i][2]
    if name == "function":
        return name_line
    if name_kind != "word":
        return None
    j = i - 1
    if j >= 0 and prev[j][0] == "*":
        j -= 1
    if j >= 0 and prev[j][0] == "function":
        return prev[j][1]
    return None if name in NOT_METHODS else name_line


def js_functions(src):
    """(name, start, length) of every JS function body; name is "?" if unknown."""
    return js_scan(src)[0]


def js_scan(src):
    """(functions, in_sync): in_sync is False if any bracket went unmatched."""
    return js_scan_tokens(src)[:2]


def js_tokens(src):
    """(text, line, kind, extra) of every code token, as js_scan sees them."""
    return js_scan_tokens(src)[2]


def js_scan_tokens(src):
    """(functions, in_sync, tokens)."""
    prev = []  # (text, line, kind, extra): extra is paren info for ")"
    braces = []  # start line of a function body, None for other blocks, "tmpl"
    parens = []  # (index of token before "(", line of "(")
    found = []
    pos, line, in_sync = 0, 1, True

    def template_from(p, ln):
        end, opened = scan_template(src, p)
        ln += src.count("\n", p, end)
        if opened:
            braces.append("tmpl")
        else:
            prev.append(("`", ln, "value", None))
        return end, ln

    while pos < len(src):
        c = src[pos]
        if c == "`":
            pos, line = template_from(pos + 1, line)
            continue
        if c == "/" and src[pos + 1:pos + 2] not in ("/", "*") and regex_allowed(prev):
            end = scan_regex(src, pos)
            if end is not None:
                prev.append(("/re/", line, "value", None))
                pos = end
                continue
        m = JS_TOKEN.match(src, pos)
        assert m, f"JS scanner stuck at line {line}: {src[pos:pos + 20]!r}"
        kind, text = m.lastgroup, m.group()
        start_line = line
        line += text.count("\n")
        pos = m.end()
        if kind in ("ws", "comment"):
            continue
        if text == "(":
            parens.append((len(prev) - 1, start_line))
        elif text == ")":
            in_sync = in_sync and bool(parens)
            info = parens.pop() if parens else (-1, start_line)
            prev.append((")", start_line, "punct", info))
            continue
        elif text == "{":
            braces.append(function_start(prev))
        elif text == "}":
            in_sync = in_sync and bool(braces)
            top = braces.pop() if braces else None
            if top == "tmpl":
                pos, line = template_from(pos, line)
                continue
            if top is not None:
                found.append(("?", top, start_line - top + 1))
        prev.append((text, start_line, kind, None))
    return found, in_sync and not braces and not parens, prev


def header_end(toks, j):
    """Index just past the balanced (...) starting at toks[j], or None."""
    if j >= len(toks) or toks[j][0] != "(":
        return None
    depth = 0
    for k in range(j, len(toks)):
        depth += (toks[k][0] == "(") - (toks[k][0] == ")")
        if depth == 0:
            return k + 1
    return None


def oneline_bodies(src):
    """Lines of if/else/for/while bodies that do not sit on their own lines: a body without
    braces, or a "{" with code after it on the same line. Comments, strings, templates and
    regexes are skipped. A do-while tail `while (x);` and an empty `for (...);` are not bodies."""
    toks = js_tokens(src)
    out = []
    for k, (text, line, kind, _) in enumerate(toks):
        if kind != "word" or text not in ("if", "for", "while", "else"):
            continue
        if k and toks[k - 1][0] == ".":
            continue
        j = k + 1
        if text == "else":
            if j < len(toks) and toks[j][0] == "if":
                continue
        else:
            if text == "for" and j < len(toks) and toks[j][0] == "await":
                j += 1
            j = header_end(toks, j)
        if j is None or j >= len(toks) or toks[j][0] == ";":
            continue
        if toks[j][0] != "{" or (j + 1 < len(toks) and toks[j + 1][1] == toks[j][1]):
            out.append(line)
    return out


def measure(path, text):
    """Counts per metric and human-readable details for one file."""
    lines = text.splitlines()
    exempt = path.startswith("tests/")
    details = {m: [] for m in METRICS}
    over = 0 if exempt else max(0, len(lines) - FILE_LIMIT)
    if over:
        details["file_lines_over"].append(f"{len(lines)} lines, limit {FILE_LIMIT}")
    for i, ln in enumerate(lines, 1):
        if len(ln) > COL_LIMIT:
            details["long_lines"].append(f"line {i}: {len(ln)} columns")
    funcs = []
    if path.endswith(".py"):
        funcs, details["open_no_encoding"] = py_findings(text)
    elif path.endswith(".js"):
        funcs = js_functions(text)
        if path.startswith(BODY_SCOPE):
            bodies = oneline_bodies(text)
            details["oneline_bodies"] = [f"line {n}: body on the header's line" for n in bodies]
    if not exempt:
        for name, start, length in sorted(funcs, key=lambda f: f[1]):
            if length > FUNC_LIMIT:
                label = "function" if name == "?" else f"{name}()"
                details["long_functions"].append(f"{label} at line {start}: {length} lines")
    counts = {m: len(details[m]) for m in METRICS}
    counts["file_lines_over"] = over
    return {m: v for m, v in counts.items() if v}, details


def measure_all():
    counts, details = {}, {}
    for p in scoped_files():
        c, d = measure(p, (ROOT / p).read_text(encoding="utf-8"))
        if c:
            counts[p] = c
        details[p] = d
    return counts, details


def load_baseline():
    return json.loads(BASELINE.read_text(encoding="utf-8"))


def write_baseline(base):
    rows = [f"  {json.dumps(p)}: {json.dumps(base[p])}" for p in sorted(base)]
    text = "{\n" + ",\n".join(rows) + "\n}\n"
    BASELINE.write_text(text, encoding="utf-8", newline="\n")


def lowered(base, actual):
    """The baseline with every count capped at reality; zero entries dropped."""
    out = {}
    for path, rec in base.items():
        now = actual.get(path, {})
        kept = {m: min(v, now.get(m, 0)) for m, v in rec.items()}
        kept = {m: v for m, v in kept.items() if v > 0}
        if kept:
            out[path] = kept
    return out


def problems(base, actual, details):
    """(worse, stale) lists of messages comparing reality to the baseline."""
    worse, stale = [], []
    for path in sorted(set(base) | set(actual)):
        rec, now = base.get(path), actual.get(path, {})
        for m in METRICS:
            allowed = rec.get(m, 0) if rec else 0
            have = now.get(m, 0)
            if have > allowed:
                shown = details[path][m][:8]
                more = len(details[path][m]) - len(shown)
                tail = f"\n      ... and {more} more" if more > 0 else ""
                head = f"{path}: {m} is {have}, allowed {allowed}"
                worse.append(head + "".join(f"\n      {s}" for s in shown) + tail)
            elif have < allowed:
                stale.append(f"{path}: {m} is {have}, baseline says {allowed}")
    return worse, stale


WORSE_HELP = f"""
Size rules got worse (AGENTS.md, skill-issues.md). Fix the code, not the baseline:
  file_lines_over   split the file by idea so each part has {FILE_LIMIT} lines or fewer
  long_functions    split or tighten the function to {FUNC_LIMIT} lines or fewer
  long_lines        wrap to {COL_LIMIT} columns or fewer (continuations indent 4 more)
  open_no_encoding  pass encoding="utf-8" (or the publisher's encoding)
  oneline_bodies    put the if/else/for/while body in braces on its own lines
New files, and files not in tests/limits_baseline.json, must meet every limit.
Never add or raise an entry in tests/limits_baseline.json. A renamed or split
file is a new file: each part must meet every limit.
Each entry lists every offending spot in the file; yours are among them.
"""

STALE_HELP = f"""
Good: these files got better than tests/limits_baseline.json records.
Lock it in: run `{LOWER}` and commit tests/limits_baseline.json
in the same commit as the change (deleted files drop out the same way).
"""


class LimitsRatchet(unittest.TestCase):
    def test_nothing_gets_worse(self):
        actual, details = measure_all()
        worse, _ = problems(load_baseline(), actual, details)
        if worse:
            self.fail(WORSE_HELP + "\n" + "\n".join(worse))

    def test_baseline_is_tight(self):
        actual, details = measure_all()
        _, stale = problems(load_baseline(), actual, details)
        if stale:
            self.fail(STALE_HELP + "\n" + "\n".join(stale))



def starts(src):
    return {start: length for _, start, length in js_functions(src)}


class JsScanner(unittest.TestCase):
    def test_declarations_methods_and_arrows(self):
        src = "\n".join([
            "function a(x) {",          # 1-3 declaration
            "  if (x) { return 1; }",
            "}",
            "const b = async (y) =>",   # 4-6 arrow, starts at its params
            "  {",
            "  };",
            "class C {",
            "  get d() {",              # 8-9 getter
            "  }",
            "  *gen() {",               # 10-10 generator method
            "  }",
            "}",
            "for await (const q of r) {",
            "}",
            "const e = function* named() {",  # 15-16
            "};",
            "const f = z => z * 2;",    # expression body: not seen
        ])
        self.assertEqual(starts(src), {1: 3, 4: 3, 8: 2, 10: 2, 15: 2})

    def test_strings_templates_comments_and_regex_hide_braces(self):
        src = "\n".join([
            "function g() {",
            "  const s = '}' + \"{\" + `}${ {a: '}'}.a + `${'{'}` }{`;",
            "  // }",
            "  /* } */",
            "  const r = /[}/]\\}/g.test(s), q = 4 / 2 / 1;",
            "  return `",
            "  }`;",
            "}",
        ])
        found, in_sync = js_scan(src)
        self.assertTrue(in_sync)
        self.assertEqual(starts(src), {1: 8})

    def test_unbalanced_input_is_reported(self):
        self.assertFalse(js_scan("function h() {")[1])
        self.assertFalse(js_scan("}")[1])


# Counted by hand at the import tag, reading each file for the matching brace.
HAND_COUNTED = {
    "web/js/ui/yieldReport.js": {359: 255, 257: 48, 393: 37, 503: 41, 367: 4},
    "web/dev/trailer/score.js": {215: 27, 243: 12, 278: 22, 288: 11, 334: 42, 337: 10},
    "web/js/ext/advisors/core/util.js": {109: 4, 113: 7, 120: 7},
    "web/dev/trailer/storyboard.js": {112: 5, 125: 8},
}
NOT_FUNCTIONS = {"web/dev/trailer/score.js": [347]}  # if (...) { inside timp()


def baseline_file(path):
    cmd = ["git", "show", f"upstream-baseline:{path}"]
    out = subprocess.run(cmd, cwd=ROOT, capture_output=True)
    if out.returncode:
        raise unittest.SkipTest("tag upstream-baseline is not available")
    return out.stdout.decode("utf-8")


class JsScannerOnRealCode(unittest.TestCase):
    def test_hand_counted_functions(self):
        for path, want in HAND_COUNTED.items():
            got = starts(baseline_file(path))
            for start, length in want.items():
                self.assertEqual(got.get(start), length, f"{path}:{start}")
            for line in NOT_FUNCTIONS.get(path, []):
                self.assertNotIn(line, got, f"{path}:{line}")

    def test_every_js_file_scans_in_sync(self):
        bad = []
        for p in scoped_files():
            if p.endswith(".js"):
                if not js_scan((ROOT / p).read_text(encoding="utf-8"))[1]:
                    bad.append(p)
        self.assertEqual(bad, [], "scanner lost track of brackets; fix js_scan")


class JsOneLineBodies(unittest.TestCase):
    def test_hits(self):
        src = "\n".join([
            "if (a) return 1;",                      # 1 unbraced
            "if (a) { b(); }",                       # 2 braced, code after {
            "if (a) {",                              # 3 ok
            "  b();",
            "} else c();",                           # 5 unbraced else
            "for (const x of y) if (x) z(x);",       # 6 two hits on one line
            "while (f(\")\"))",                     # 7 header ends the line, body below
            "  g();",
            "for await (const q of r) h(q);",        # 9
            "if (a) {}",                             # 10 empty block on the header's line
        ])
        self.assertEqual(oneline_bodies(src), [1, 2, 5, 6, 6, 7, 9, 10])

    def test_not_bodies(self):
        src = "\n".join([
            "do {",
            "  i++;",
            "} while (i < 3);",                      # a do-while tail
            "for (;;);",                             # an empty body
            "if (a) { // why",                       # a comment after {
            "  b();",
            "} else if (c) {",
            "  d();",
            "}",
            "const s = 'if (a) b();' + `${x.if} else y`;",  # strings, templates, a property
            "// if (a) b();",
            "/* else c(); */",
            "const r = /if (a) b;/;",
        ])
        self.assertEqual(oneline_bodies(src), [])

    def test_scope_is_web_js_and_dev(self):
        src = "if (a) b();\n"
        self.assertEqual(measure("web/js/x.js", src)[0], {"oneline_bodies": 1})
        self.assertEqual(measure("web/dev/x.js", src)[0], {"oneline_bodies": 1})
        self.assertEqual(measure("web/other/x.js", src)[0], {})


class PythonRules(unittest.TestCase):
    def flagged(self, code):
        return len(py_findings(code)[1])

    def test_encoding(self):
        self.assertEqual(self.flagged("open(p)\nopen(p, 'w')\np.read_text()\n"), 3)
        self.assertEqual(self.flagged("p.write_text(s)\np.read_text(errors='x')\n"), 2)
        ok = "\n".join([
            "open(p, 'rb')", "open(p, mode='wb')", "open(p, encoding='utf-8')",
            "open(p, 'r', -1, 'utf-8')", "p.read_text('utf-8')",
            "p.write_text(s, 'utf-8')", "p.write_text(s, encoding='latin-1')",
            "z.open(name)", "urlopen(u)",
        ])
        self.assertEqual(self.flagged(ok), 0)

    def test_function_length_counts_def_to_last_line(self):
        code = "@dec\ndef f():\n" + "    x = 1\n" * 50 + "\n"
        self.assertEqual(py_findings(code)[0], [("f", 2, 51)])

    def test_tests_are_exempt_from_length_not_columns(self):
        body = "def f():\n" + "    x = 1\n" * 60 + "y = '" + "x" * 100 + "'\n" + "z = 1\n" * 200
        self.assertEqual(measure("tests/t.py", body)[0], {"long_lines": 1})
        counts = measure("pipeline/t.py", body)[0]
        self.assertEqual(counts, {"file_lines_over": 62, "long_functions": 1, "long_lines": 1})


class BaselineRules(unittest.TestCase):
    def test_lowered_never_raises_or_adds(self):
        base = {"a": {"long_lines": 3, "long_functions": 2}, "b": {"long_lines": 1}}
        actual = {"a": {"long_lines": 5, "long_functions": 1}, "c": {"long_lines": 9}}
        self.assertEqual(lowered(base, actual), {"a": {"long_lines": 3, "long_functions": 1}})

    def test_problems(self):
        base = {"a": {"long_lines": 2}, "b": {"long_lines": 2}}
        actual = {"a": {"long_lines": 3}, "b": {"long_lines": 1}, "c": {"long_functions": 1}}
        details = {p: {m: [f"{p}-{m}"] * 3 for m in METRICS} for p in "abc"}
        worse, stale = problems(base, actual, details)
        self.assertEqual([w.split(":")[0] for w in worse], ["a", "c"])
        self.assertEqual(stale, ["b: long_lines is 1, baseline says 2"])


if __name__ == "__main__":
    if sys.argv[1:] != ["--lower"]:
        sys.exit(f"usage: {LOWER}")
    before = load_baseline()
    after = lowered(before, measure_all()[0])
    write_baseline(after)
    print(f"baseline: {len(before)} -> {len(after)} files")
