#!/usr/bin/env python3
"""Reviewer of the text that the learner reads. Standard library only (Python 3.9).

Usage:
  python3 scripts/review_text.py [--plan ~/.visual-learning/studies/x/plan.json] [--language pt-BR] FILE...

Accepts:
  - phase.js (window.PHASE = {...}): reads the strings that the learner sees;
  - lib/engine.js: reads the interface text of the language;
  - .html: reads the visible text;
  - .txt: each line is one text (for example, the innerText of the screenshots).

Language: --language, else plan.json "language", else the "language" of the phase, else "en".
The banned phrases, praise words, imperative verbs and the passive-voice pattern come from
scripts/lexicon/<language>.json. Without a lexicon for the language, only the checks that do
not depend on the language run.

Error (exit code 1): sentence with more than 25 words, semicolon, em dash or spaced dash,
banned phrase, forbidden term of plan.json.
Warning: praise, possible passive voice, instruction with more than 20 words,
three sentences in a row with almost the same length, three sentences in a row with fewer than 7 words.
"""
import html
import json
import os
import re
import sys
from html.parser import HTMLParser

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LEXICON_DIR = os.path.join(ROOT, "scripts", "lexicon")

# Keys of the phase data that the learner never sees.
HIDDEN_KEYS = {
    "id", "language", "type", "color", "var", "format", "x_format", "y_format", "count_format", "clock_format",
    "x", "y", "xmin", "xmax", "ymin", "ymax", "url", "scale", "bar_scale", "from", "to", "side", "if",
    "rate", "box", "total", "vars", "values", "derived", "constants", "formats", "source", "name",
    "x_ticks", "tokens",
}
EXPR = re.compile(r"^[A-Za-z_0-9.*/+\-()^, ]+$")


def is_expression(s):
    s = s.strip()
    if not s:
        return True
    if EXPR.match(s) and (re.search(r"[*/^()]", s) or re.match(r"^[A-Za-z_]\w*$", s) or re.match(r"^[\d.e+\-]+$", s)):
        return True
    return False


def strip_marks(s):
    """Replace {calc|format} with a one-word number and remove the [X] marks of the formulas."""
    s = re.sub(r"\{[^{}|]+\|[^{}]+\}", "N", s)
    s = re.sub(r"\[([^\]]+)\]", r"\1", s)
    return s


def read_phase(path):
    raw = open(path, encoding="utf-8").read()
    raw = re.sub(r"^\s*window\.PHASE\s*=\s*", "", raw.strip())
    raw = re.sub(r";\s*$", "", raw)
    return json.loads(raw)


def phase_texts(path):
    data = read_phase(path)
    out = []

    def walk(node, route):
        if isinstance(node, dict):
            for k, v in node.items():
                if k in HIDDEN_KEYS:
                    continue
                walk(v, route + "." + k)
        elif isinstance(node, list):
            for i, v in enumerate(node):
                walk(v, "%s[%d]" % (route, i))
        elif isinstance(node, str):
            if not is_expression(node):
                out.append((route, strip_marks(node)))

    walk(data, os.path.basename(path))
    return out


def engine_texts(path, language):
    """The interface text table that the engine uses for the language (exact tag, then base tag, then en)."""
    src = open(path, encoding="utf-8").read()
    m = re.search(r"const INTERFACE_TEXT = \{(.*?)\n  \};", src, re.S)
    if not m:
        return []
    tables = {}
    for tag, body in re.findall(r"\n\s*'?([A-Za-z-]+)'?:\s*\{(.*?)\n\s*\}", m.group(1), re.S):
        tables[tag] = body
    base = (language or "").split("-")[0]
    tag = language if language in tables else next((t for t in tables if t.split("-")[0] == base), "en")
    body = tables.get(tag, "")
    return [(os.path.basename(path) + ":" + tag + ":" + k, v) for k, v in re.findall(r"(\w+):\s*'([^']*)'", body)]


class _Text(HTMLParser):
    def __init__(self):
        super().__init__()
        self.skip = 0
        self.parts = []

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style"):
            self.skip += 1

    def handle_endtag(self, tag):
        if tag in ("script", "style"):
            self.skip -= 1

    def handle_data(self, data):
        if not self.skip and data.strip():
            self.parts.append(data.strip())


def html_texts(path):
    p = _Text()
    p.feed(open(path, encoding="utf-8").read())
    return [(os.path.basename(path), html.unescape(t)) for t in p.parts]


def txt_texts(path):
    """Each line is one text (in innerText, each element of the screen becomes a line). Lines with ### are headings of the file."""
    out = []
    scene = ""
    for i, line in enumerate(open(path, encoding="utf-8").read().splitlines()):
        line = line.strip()
        if line.startswith("###"):
            scene = line.strip("# ")
            continue
        if line:
            out.append(("%s:%d [%s]" % (os.path.basename(path), i + 1, scene), line))
    return out


def sentences(text):
    text = re.sub(r"\s+", " ", text.replace("\n", " . ")).strip()
    parts = re.split(r"(?<=[.!?])\s+", text)
    return [p.strip(" .") for p in parts if p.strip(" .")]


def words(sentence):
    return [w for w in sentence.split() if re.search(r"[\wÀ-ÿ]", w)]


def forbidden_terms(plan):
    if not plan or not os.path.exists(plan):
        return []
    data = json.load(open(plan, encoding="utf-8"))
    out = []
    for t in data.get("terms", []):
        for p in t.get("forbidden", []):
            out.append((p, t.get("preferred", "")))
    return out


def load_lexicon(language):
    """Returns the lexicon of the language, or None (and one warning) when there is none."""
    path = os.path.join(LEXICON_DIR, "%s.json" % language)
    if not os.path.exists(path):
        print('WARNING no lexicon for language "%s" (%s). Only the language-independent checks run.' % (language, path))
        return None
    lex = json.load(open(path, encoding="utf-8"))
    return {
        "banned": lex.get("banned", []),
        "praise": lex.get("praise", []),
        "imperatives": set(lex.get("imperatives", [])),
        "passive": re.compile(lex["passive"], re.I) if lex.get("passive") else None,
        "passive_ok": set(lex.get("passive_ok", [])),
    }


def find(expression, text):
    return re.search(r"(?<![\wÀ-ÿ])" + re.escape(expression) + r"(?![\wÀ-ÿ])", text, re.I)


def review(items, terms, lex):
    errors, warnings = [], []
    for where, text in items:
        # Checks that do not depend on the language.
        if ";" in text:
            errors.append((where, "semicolon", text))
        if re.search(r"[—–]|\s-\s|--", text):
            errors.append((where, "em dash or spaced dash", text))
        for p, preferred in terms:
            if find(p, text):
                errors.append((where, "forbidden term: %s (use %s)" % (p, preferred), text))
        # Checks from the lexicon of the language.
        if lex:
            for p in lex["banned"]:
                if find(p, text):
                    errors.append((where, "banned phrase: " + p, text))
            for p in lex["praise"]:
                if find(p, text):
                    warnings.append((where, "praise: " + p, text))
        ss = sentences(text)
        sizes = []
        for s in ss:
            ws = words(s)
            n = len(ws)
            sizes.append(n)
            if n > 25:
                errors.append((where, "sentence with %d words (maximum 25)" % n, s))
            elif n > 20 and lex and ws[0].lower() in lex["imperatives"]:
                warnings.append((where, "instruction with %d words (maximum 20)" % n, s))
            if lex and lex["passive"]:
                for m in lex["passive"].finditer(s):
                    if m.group(2).lower() not in lex["passive_ok"]:
                        warnings.append((where, "possible passive voice: " + m.group(0), s))
        for i in range(len(sizes) - 2):
            a, b, c = sizes[i:i + 3]
            if min(a, b, c) >= 4 and max(a, b, c) - min(a, b, c) <= 1:
                warnings.append((where, "three sentences in a row with almost the same length (%d, %d, %d)" % (a, b, c), " | ".join(ss[i:i + 3])))
            if max(a, b, c) < 7:
                warnings.append((where, "three sentences in a row with fewer than 7 words", " | ".join(ss[i:i + 3])))
    return errors, warnings


def pick_language(explicit, plan, paths):
    if explicit:
        return explicit
    if plan and os.path.exists(plan):
        lang = json.load(open(plan, encoding="utf-8")).get("language")
        if lang:
            return lang
    for p in paths:
        if p.endswith(".js") and os.path.basename(p) != "engine.js":
            try:
                lang = read_phase(p).get("language")
            except (ValueError, OSError):
                lang = None
            if lang:
                return lang
    return "en"


def collect(paths, language):
    items = []
    for c in paths:
        name = os.path.basename(c)
        if c.endswith(".html"):
            items += html_texts(c)
        elif c.endswith(".txt"):
            items += txt_texts(c)
        elif name == "engine.js":
            items += engine_texts(c, language)
        elif c.endswith(".js"):
            items += phase_texts(c)
    return items


def main(argv):
    plan = None
    language = None
    paths = []
    i = 0
    while i < len(argv):
        if argv[i] == "--plan":
            plan = argv[i + 1]
            i += 2
            continue
        if argv[i] == "--language":
            language = argv[i + 1]
            i += 2
            continue
        paths.append(argv[i])
        i += 1
    if not paths:
        print(__doc__)
        return 2
    language = pick_language(language, plan, paths)
    lex = load_lexicon(language)
    items = collect(paths, language)
    errors, warnings = review(items, forbidden_terms(plan), lex)
    for where, rule, txt in errors:
        print("ERROR   %s: %s\n        %s" % (where, rule, txt))
    for where, rule, txt in warnings:
        print("WARNING %s: %s\n        %s" % (where, rule, txt))
    print("language %s: %d texts read, %d errors, %d warnings" % (language, len(items), len(errors), len(warnings)))
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
