#!/usr/bin/env python3
"""Builds one self-contained HTML file of a phase. Standard library only (Python 3.9).

Usage:
  python3 scripts/build.py <study> <n> [--force]

Reads  ~/.visual-learning/studies/<study>/phases/phase-<n>/phase.js
Writes ~/.visual-learning/studies/<study>/dist/phase-<n>.html

Runs the text reviewer first and stops on an error (--force goes past it).
Joins lib/page.html, lib/engine.css, lib/notebook.css, the scripts of lib/ (KaTeX included)
and phase.js into one file.
Writes the phase language into plan.json -> phases[].language.
Writes dist/phase-<n>.scenes.json = [{id, title, title_raw, type, lock}] for the dashboard (NOTEBOOK.md P1).
The titles are filled with lib/calc.js in node, so they are the text that the page shows.
Without node, title is the raw template and the build prints a warning.
"""
import html
import json
import os
import re
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import paths  # noqa: E402
import review_text  # noqa: E402

SCRIPTS = ["calc.js", "engine.js", "components.js", os.path.join("vendor", "katex", "katex.min.js"), "notebook.js"]
STYLES = ["engine.css", "notebook.css"]
# Excalidraw (drawings of the notebook) stays text until the notebook needs it: lib/notebook.js runs it.
EXCALIDRAW = os.path.join("vendor", "excalidraw", "excalidraw.js")

# Fills the scene titles with lib/calc.js, as the page does. Input on stdin: the phase JSON.
FILL_TITLES_JS = r"""
const fs = require('fs');
globalThis.window = globalThis;
require(process.argv[1]);
const phase = JSON.parse(fs.readFileSync(0, 'utf8'));
const scope = Calc.createScope(phase);
const out = (phase.scenes || []).map((c) => { try { return Calc.fill(c.title, scope, phase.formats || {}); } catch (e) { return null; } });
process.stdout.write(JSON.stringify(out));
"""
# Languages with built-in interface text in lib/engine.js.
BUILT_IN = ["pt-BR", "en"]
NOSCRIPT = {"pt-BR": "Esta fase precisa de JavaScript.", "en": "This phase needs JavaScript."}


def read(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


def script(body):
    body = body.replace("</script", "<\\/script").replace("<!--", "<\\!--")
    return "<script>\n" + body + "\n</script>"


def lazy_script(element_id, body):
    body = body.replace("</script", "<\\/script").replace("<!--", "<\\!--")
    return '<script type="text/plain" id="%s">\n' % element_id + body + "\n</script>"


def built_in_match(language):
    if language in BUILT_IN:
        return language
    base = (language or "").split("-")[0]
    return next((t for t in BUILT_IN if t.split("-")[0] == base), None)


def page_title(phase):
    parts = [p for p in (phase.get("title"), phase.get("study")) if p]
    return " · ".join(parts) or "Phase"


def filled_titles(phase):
    """The scene titles as the page shows them, or None when node is missing or fails."""
    node = shutil.which("node")
    if not node:
        return None
    try:
        r = subprocess.run([node, "-e", FILL_TITLES_JS, os.path.join(paths.LIB, "calc.js")],
                           input=json.dumps(phase), capture_output=True, text=True, timeout=30)
        if r.returncode != 0:
            return None
        out = json.loads(r.stdout)
        return out if isinstance(out, list) and len(out) == len(phase.get("scenes") or []) else None
    except (OSError, ValueError, subprocess.SubprocessError):
        return None


def write_scenes(phase, target):
    """dist/phase-N.scenes.json: [{id, title, title_raw, type, lock}] (NOTEBOOK.md P1)."""
    scenes = phase.get("scenes") or []
    titles = filled_titles(phase)
    if titles is None:
        print("WARNING node did not fill the scene titles. scenes.json has the raw templates.")
    out = []
    for i, c in enumerate(scenes):
        raw = c.get("title") or ""
        title = titles[i] if titles and titles[i] is not None else raw
        out.append({"id": c.get("id"), "title": title, "title_raw": raw,
                    "type": c.get("type") or "evidence", "lock": bool(c.get("lock"))})
    with open(target, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
        f.write("\n")


def record_language(plan_path, n, language):
    """plan.json -> phases[].language: the learner language of the phase, written at build time."""
    if not os.path.exists(plan_path):
        return
    with open(plan_path, encoding="utf-8") as f:
        plan = json.load(f)
    changed = False
    for ph in plan.get("phases", []):
        if ph.get("number") == n and ph.get("language") != language:
            ph["language"] = language
            changed = True
    if changed:
        with open(plan_path, "w", encoding="utf-8") as f:
            json.dump(plan, f, ensure_ascii=False, indent=2)
            f.write("\n")


def main(argv):
    force = "--force" in argv
    args = [a for a in argv if a != "--force"]
    if len(args) != 2:
        print(__doc__)
        return 2
    slug, n = args[0], int(args[1])
    study_dir = paths.study(slug)
    phase_js = os.path.join(paths.phase(slug, n), "phase.js")
    plan_path = os.path.join(study_dir, "plan.json")
    if not os.path.exists(phase_js):
        print("Not found: %s" % phase_js)
        return 1

    phase = review_text.read_phase(phase_js)
    language = phase.get("language")
    if not language:
        print('WARNING phase.js has no "language". The page uses "en".')
        language = "en"
    match = built_in_match(language)
    if not match:
        print('WARNING the engine has no interface text for "%s" and falls back to "en". '
              'Give every interface key in phase.interface_text.' % language)

    print("Text reviewer:")
    code = review_text.main(["--plan", plan_path, "--language", language, phase_js, os.path.join(paths.LIB, "engine.js")])
    if code != 0 and not force:
        print("The reviewer found an error. dist/ was not written.")
        return 1

    texts = phase.get("interface_text") or {}
    noscript = texts.get("noscript") or NOSCRIPT.get(match or "en")
    page = read(os.path.join(paths.LIB, "page.html"))
    page_info = "window.VL_PAGE = " + json.dumps({"study": slug, "phase": n}) + ";"
    scripts = ([script(read(os.path.join(paths.LIB, s))) for s in SCRIPTS]
               + [script(page_info), script(read(phase_js)),
                  lazy_script("vl-excalidraw", read(os.path.join(paths.LIB, EXCALIDRAW)))])
    css = "\n".join(read(os.path.join(paths.LIB, s)) for s in STYLES)
    page = (page
            .replace("{{LANG}}", html.escape(language, quote=True))
            .replace("{{TITLE}}", html.escape(page_title(phase)))
            .replace("{{NOSCRIPT}}", html.escape(noscript))
            .replace("{{CSS}}", css)
            .replace("{{SCRIPTS}}", "\n".join(scripts)))

    target = os.path.join(study_dir, "dist", "phase-%d.html" % n)
    os.makedirs(os.path.dirname(target), exist_ok=True)
    with open(target, "w", encoding="utf-8") as f:
        f.write(page)
    write_scenes(phase, os.path.join(study_dir, "dist", "phase-%d.scenes.json" % n))
    record_language(plan_path, n, language)
    print("Written: %s (%d KB)" % (target, len(page.encode("utf-8")) // 1024))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
