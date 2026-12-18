#!/usr/bin/env python3
"""Local server of the skill: the dashboard, the phase pages and a small JSON API.
Standard library only (Python 3.9). Binds to 127.0.0.1 only.

Usage:
  python3 scripts/serve.py [--port 8765] [--open]

Routes (NOTEBOOK.md, sections 6 and 13):
  GET  /                                   the dashboard
  GET  /studies/<study>/phase-<N>          dist/phase-N.html of the study
  GET  /assets/<file>                      a file of lib/ from an allow list
  GET  /api/health
  GET  /api/studies
  GET  /api/studies/<study>
  GET  /api/studies/<study>/notes/<N>      PUT validates and writes notes/phase-N.json
  GET  /api/studies/<study>/progress/<N>   PUT validates and writes progress/phase-N.json
  PUT  /api/studies/<study>/answers/<N>    writes answers/phase-N.json

Data lives under $VL_HOME/studies (default ~/.visual-learning/studies).
"""
import datetime
import json
import os
import math
import re
import socket
import sys
import tempfile
import threading
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import unquote, urlsplit

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import paths  # noqa: E402

API_VERSION = 1
MAX_BODY = 5 * 1024 * 1024
DEFAULT_PORT = 8765
# Seconds a client may stay silent while it sends a request line, headers or a body.
READ_TIMEOUT = 15
# Methods with a route. Every other method gets a JSON 405.
METHODS = ("GET", "HEAD", "PUT")

# GET /assets/<name> serves only these files of lib/. Optional files may be missing.
ASSETS = {
    "dashboard.js": ("dashboard.js", "text/javascript; charset=utf-8"),
    "dashboard.css": ("dashboard.css", "text/css; charset=utf-8"),
    "engine.css": ("engine.css", "text/css; charset=utf-8"),
    "notebook.js": ("notebook.js", "text/javascript; charset=utf-8"),
    "notebook.css": ("notebook.css", "text/css; charset=utf-8"),
    "katex.min.js": (os.path.join("vendor", "katex", "katex.min.js"), "text/javascript; charset=utf-8"),
    "excalidraw.js": (os.path.join("vendor", "excalidraw", "excalidraw.js"), "text/javascript; charset=utf-8"),
}
# Tags that the dashboard page gets only when the file exists, so a missing file is never a 404.
OPTIONAL_TAGS = [
    ("notebook.css", '<link rel="stylesheet" href="/assets/notebook.css">'),
    ("katex.min.js", '<script src="/assets/katex.min.js"></script>'),
    ("notebook.js", '<script src="/assets/notebook.js"></script>'),
]

NOTE_COLORS = {"blue", "orange", "green", "violet", "gray", "ink"}
BLOCK_TYPES = {"text", "math", "canvas"}
ID_RE = re.compile(r"^[A-Za-z0-9_-]{1,64}$")
SCENE_RE = re.compile(r"^[A-Za-z0-9_.-]{1,128}$")
MAX_UNITS = 20000
WRITE_LOCK = threading.Lock()


class ApiError(Exception):
    def __init__(self, status, message):
        Exception.__init__(self, message)
        self.status = status
        self.message = message


def now_iso():
    return datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def mtime_iso(path):
    t = datetime.datetime.fromtimestamp(os.path.getmtime(path), datetime.timezone.utc).replace(microsecond=0)
    return t.isoformat().replace("+00:00", "Z")


# ---------- JSON ----------
# JSON has no NaN or Infinity. Python accepts them by default and writes them back, which makes
# a file that no browser can parse. Refuse them on input and never write them.

def _no_constant(name):
    raise ValueError("%s is not a JSON number" % name)


def _finite_float(text):
    v = float(text)
    if not math.isfinite(v):
        raise ValueError("%s is too large for a JSON number" % text)
    return v


def parse_json(text):
    """json.loads that refuses NaN, Infinity, -Infinity and numbers that overflow to infinity."""
    return json.loads(text, parse_constant=_no_constant, parse_float=_finite_float)


def dump_json(data, indent=None):
    return json.dumps(data, ensure_ascii=False, indent=indent, allow_nan=False)


# ---------- Files ----------

def read_json(path):
    """The parsed JSON of a file, or None when it does not exist, is not valid JSON or holds NaN."""
    if path is None:
        return None
    try:
        with open(path, encoding="utf-8") as f:
            return parse_json(f.read())
    except (OSError, ValueError):
        return None


def write_json_atomic(path, data):
    """Writes a temporary file with a unique name in the same folder, flushes it to disk,
    renames it over <file> and flushes the folder, so the rename itself survives a crash."""
    folder = os.path.dirname(path)
    text = dump_json(data, indent=2) + "\n"
    with WRITE_LOCK:
        os.makedirs(folder, exist_ok=True)
        # The name starts with a dot and ends in .tmp, so phase_numbers never reads it as a phase.
        fd, tmp = tempfile.mkstemp(dir=folder, prefix="." + os.path.basename(path) + ".", suffix=".tmp")
        try:
            os.fchmod(fd, 0o644)
            with os.fdopen(fd, "w", encoding="utf-8") as f:
                f.write(text)
                f.flush()
                os.fsync(f.fileno())
            os.replace(tmp, path)
        except BaseException:
            try:
                os.unlink(tmp)
            except OSError:
                pass
            raise
        dir_fd = os.open(folder, os.O_RDONLY)
        try:
            os.fsync(dir_fd)
        finally:
            os.close(dir_fd)


def study_paths(slug):
    try:
        folder = paths.study_dir(slug)
    except ValueError as e:
        raise ApiError(400, str(e))
    if not os.path.isfile(os.path.join(folder, "plan.json")):
        raise ApiError(404, "No study with this name")
    return folder


def phase_file(slug, kind, n):
    """notes/, progress/, answers/ or dist/ file of phase n, checked to stay in the study folder."""
    names = {"notes": ("notes", "phase-%d.json"), "progress": ("progress", "phase-%d.json"),
             "answers": ("answers", "phase-%d.json"), "page": ("dist", "phase-%d.html"),
             "scenes": ("dist", "phase-%d.scenes.json")}
    folder, pattern = names[kind]
    try:
        return paths.study_file(slug, folder, pattern % n)
    except ValueError as e:
        raise ApiError(400, str(e))


def safe_phase_file(slug, kind, n):
    """Like phase_file, but a file that resolves outside the study folder (a symlink) reads as
    missing: one bad file must not break the whole study list. Logs one line to stderr."""
    try:
        return phase_file(slug, kind, n)
    except ApiError as e:
        sys.stderr.write("Skipped %s file of %s phase %d: %s\n" % (kind, slug, n, e.message))
        return None


def is_file(path):
    return path is not None and os.path.isfile(path)


def parse_phase(text):
    try:
        return paths.phase_number(text)
    except ValueError as e:
        raise ApiError(400, str(e))


def plan_phase_numbers(plan):
    nums = set()
    for ph in plan.get("phases", []) or []:
        try:
            nums.add(paths.phase_number(ph.get("number")))
        except (ValueError, AttributeError):
            pass
    return nums


def check_phase_id(value, name, slug, n):
    """A phase id names the phase of the URL: "<study>/<word>-<N>" (for example
    "inferencia-llm/fase-1" or "kv-cache/phase-2"). Only the study and the number are compared."""
    _str(value, name, 200)
    m = re.match(r"^([a-z0-9]+(?:-[a-z0-9]+)*)/[a-z]+-([1-9][0-9]{0,3})$", value)
    if not m or m.group(1) != slug or int(m.group(2)) != n:
        raise ApiError(400, "%s %r is not phase %d of study %r" % (name, value, n, slug))


# ---------- Validation of the note format (NOTEBOOK.md section 3, P4, P6) ----------

def _num(v, name, lo=-MAX_UNITS, hi=MAX_UNITS):
    if isinstance(v, bool) or not isinstance(v, (int, float)) or v != v or not (lo <= v <= hi):
        raise ApiError(400, "%s must be a number from %s to %s" % (name, lo, hi))


def _str(v, name, limit=100000, optional=False):
    if v is None and optional:
        return
    if not isinstance(v, str) or len(v) > limit:
        raise ApiError(400, "%s must be a text of at most %d characters" % (name, limit))


def _color(v, name):
    if v is None:
        return
    if v == "red":
        raise ApiError(400, "%s: red is not a note color, it marks errors in the interface" % name)
    if v not in NOTE_COLORS:
        raise ApiError(400, "%s must be one of %s" % (name, ", ".join(sorted(NOTE_COLORS))))


MAX_ELEMENTS = 5000


def validate_elements(data, where):
    """A drawing of Excalidraw elements: {"elements": [...]}. Each element has a short unique id and a type."""
    els = data.get("elements")
    if not isinstance(els, list) or len(els) > MAX_ELEMENTS:
        raise ApiError(400, "%s.elements must be a list of at most %d elements" % (where, MAX_ELEMENTS))
    ids = set()
    for i, e in enumerate(els):
        w = "%s.elements[%d]" % (where, i)
        if not isinstance(e, dict):
            raise ApiError(400, w + " must be an object")
        if not isinstance(e.get("id"), str) or not ID_RE.match(e["id"]) or e["id"] in ids:
            raise ApiError(400, w + ".id must be a unique short id")
        ids.add(e["id"])
        if not isinstance(e.get("type"), str) or not 0 < len(e["type"]) <= 32:
            raise ApiError(400, w + ".type must be a short text")


def validate_canvas(data, where):
    if "elements" in data:
        return validate_elements(data, where)
    _num(data.get("width"), where + ".width", 1, MAX_UNITS)
    _num(data.get("height"), where + ".height", 1, MAX_UNITS)
    for key in ("nodes", "edges", "strokes"):
        if not isinstance(data.get(key, []), list):
            raise ApiError(400, "%s.%s must be a list" % (where, key))
    node_ids = set()
    for i, n in enumerate(data.get("nodes", [])):
        w = "%s.nodes[%d]" % (where, i)
        if not isinstance(n, dict):
            raise ApiError(400, w + " must be an object")
        if not isinstance(n.get("id"), str) or not ID_RE.match(n["id"]) or n["id"] in node_ids:
            raise ApiError(400, w + ".id must be a unique short id")
        node_ids.add(n["id"])
        for k in ("x", "y"):
            _num(n.get(k), w + "." + k)
        for k in ("w", "h"):
            _num(n.get(k), w + "." + k, 0, MAX_UNITS)
        _str(n.get("label"), w + ".label", 2000, optional=True)
        _color(n.get("color"), w + ".color")
        if "style" in n and n["style"] not in (None, "plain"):
            raise ApiError(400, w + '.style must be "plain" or absent')
    edge_ids = set()
    for i, e in enumerate(data.get("edges", [])):
        w = "%s.edges[%d]" % (where, i)
        if not isinstance(e, dict):
            raise ApiError(400, w + " must be an object")
        if not isinstance(e.get("id"), str) or not ID_RE.match(e["id"]) or e["id"] in edge_ids:
            raise ApiError(400, w + ".id must be a unique short id")
        edge_ids.add(e["id"])
        if e.get("from") not in node_ids or e.get("to") not in node_ids:
            raise ApiError(400, w + " must join two boxes of the same canvas")
        _str(e.get("label"), w + ".label", 2000, optional=True)
    for i, s in enumerate(data.get("strokes", [])):
        w = "%s.strokes[%d]" % (where, i)
        if not isinstance(s, dict):
            raise ApiError(400, w + " must be an object")
        _color(s.get("color"), w + ".color")
        if "width" in s:
            _num(s.get("width"), w + ".width", 0, 100)
        pts = s.get("points")
        if not isinstance(pts, list):
            raise ApiError(400, w + ".points must be a list of [x, y]")
        for p in pts:
            if not isinstance(p, list) or len(p) != 2:
                raise ApiError(400, w + ".points must be a list of [x, y]")
            _num(p[0], w + ".points x")
            _num(p[1], w + ".points y")


def validate_note(note, slug, n):
    """Checks a note against section 3 and returns the note to save. Unknown extra keys are kept."""
    if not isinstance(note, dict):
        raise ApiError(400, "The note must be a JSON object")
    if note.get("version") != 1:
        raise ApiError(400, "The note version must be 1")
    if note.get("study", slug) != slug:
        raise ApiError(400, "The note is for study %r, the URL is for %r" % (note.get("study"), slug))
    if note.get("phase", n) != n:
        raise ApiError(400, "The note is for phase %r, the URL is for phase %d" % (note.get("phase"), n))
    blocks = note.get("blocks")
    if not isinstance(blocks, list):
        raise ApiError(400, "blocks must be a list")
    ids = set()
    for i, b in enumerate(blocks):
        w = "blocks[%d]" % i
        if not isinstance(b, dict):
            raise ApiError(400, w + " must be an object")
        if not isinstance(b.get("id"), str) or not ID_RE.match(b["id"]):
            raise ApiError(400, w + ".id must be a short id of letters, digits, - or _")
        if b["id"] in ids:
            raise ApiError(400, w + ".id is a duplicate: " + b["id"])
        ids.add(b["id"])
        if b.get("type") not in BLOCK_TYPES:
            raise ApiError(400, w + ".type must be text, math or canvas")
        sc = b.get("scene")
        if sc is not None and (not isinstance(sc, str) or not SCENE_RE.match(sc)):
            raise ApiError(400, w + ".scene must be a scene id or null")
        for k in ("created_at", "updated_at"):
            _str(b.get(k), w + "." + k, 64, optional=True)
        data = b.get("data")
        if not isinstance(data, dict):
            raise ApiError(400, w + ".data must be an object")
        if b["type"] == "text":
            _str(data.get("text"), w + ".data.text")
        elif b["type"] == "math":
            _str(data.get("latex"), w + ".data.latex", 20000)
        else:
            validate_canvas(data, w + ".data")
    out = dict(note)
    out["study"] = slug
    out["phase"] = n
    out["updated_at"] = now_iso()
    return out


def validate_progress(progress, slug, n):
    if not isinstance(progress, dict):
        raise ApiError(400, "The progress must be a JSON object")
    if progress.get("version") != 1:
        raise ApiError(400, "The progress version must be 1")
    check_phase_id(progress.get("phase_id"), "phase_id", slug, n)
    state = progress.get("state")
    if not isinstance(state, dict):
        raise ApiError(400, "state must be an object")
    sc = state.get("scene", 0)
    if isinstance(sc, bool) or not isinstance(sc, int) or sc < 0:
        raise ApiError(400, "state.scene must be a scene index")
    for k in ("answers", "extras"):
        if k in state and not isinstance(state[k], dict):
            raise ApiError(400, "state.%s must be an object" % k)
    out = dict(progress)
    out["updated_at"] = now_iso()
    return out


def validate_answers(answers, slug, n):
    if not isinstance(answers, dict):
        raise ApiError(400, "The answers must be a JSON object")
    check_phase_id(answers.get("phase"), "phase", slug, n)
    if not isinstance(answers.get("scenes"), list):
        raise ApiError(400, "scenes must be a list")
    for i, s in enumerate(answers["scenes"]):
        if not isinstance(s, dict) or not isinstance(s.get("id"), str):
            raise ApiError(400, "scenes[%d] must be an object with an id" % i)
    out = dict(answers)
    out["updated_at"] = now_iso()
    return out


# ---------- Study data ----------

def empty_note(slug, n):
    return {"version": 1, "study": slug, "phase": n, "updated_at": None, "blocks": []}


def phase_numbers(folder, plan):
    """The phase numbers of the plan, plus any phase that has a file on disk."""
    nums = plan_phase_numbers(plan)
    for sub, rx in (("dist", r"^phase-([1-9][0-9]{0,3})\.html$"), ("notes", r"^phase-([1-9][0-9]{0,3})\.json$"),
                    ("progress", r"^phase-([1-9][0-9]{0,3})\.json$"), ("answers", r"^phase-([1-9][0-9]{0,3})\.json$")):
        d = os.path.join(folder, sub)
        if os.path.isdir(d):
            for name in os.listdir(d):
                m = re.match(rx, name)
                if m:
                    nums.add(int(m.group(1)))
    return sorted(nums)


def phase_summary(slug, folder, plan, n):
    ph = next((p for p in plan.get("phases", []) or [] if isinstance(p, dict) and p.get("number") == n), {})
    files = {k: safe_phase_file(slug, k, n) for k in ("notes", "progress", "answers", "page", "scenes")}
    notes = read_json(files["notes"])
    progress = read_json(files["progress"])
    stamps = [mtime_iso(files[k]) for k in ("notes", "progress", "answers") if is_file(files[k])]
    state = progress.get("state") if isinstance(progress, dict) else None
    return {
        "number": n,
        "title": ph.get("title"),
        "status": ph.get("status"),
        "hook": ph.get("hook"),
        "built": is_file(files["page"]),
        "notes_blocks": len(notes.get("blocks", [])) if isinstance(notes, dict) else 0,
        "has_progress": isinstance(progress, dict),
        "has_answers": is_file(files["answers"]),
        "progress_scene": state.get("scene") if isinstance(state, dict) else None,
        "learner_errors": len(ph.get("learner_errors") or []),
        "updated_at": max(stamps) if stamps else None,
        "scenes": read_json(files["scenes"]),
    }


def list_studies():
    root = paths.studies_root()
    out = []
    if not os.path.isdir(root):
        return out
    for slug in sorted(os.listdir(root)):
        if not paths.is_slug(slug):
            continue
        folder = os.path.join(root, slug)
        plan = read_json(os.path.join(folder, "plan.json"))
        if not isinstance(plan, dict):
            continue
        out.append({
            "id": slug,
            "topic": plan.get("topic"),
            "learner_request": plan.get("learner_request"),
            "language": plan.get("language"),
            "created": plan.get("created"),
            "phases": [phase_summary(slug, folder, plan, n) for n in phase_numbers(folder, plan)],
        })
    return out


def study_detail(slug):
    folder = study_paths(slug)
    plan = read_json(os.path.join(folder, "plan.json"))
    if not isinstance(plan, dict):
        raise ApiError(500, "plan.json of the study is not valid JSON")
    phases = []
    for n in phase_numbers(folder, plan):
        phases.append({
            "number": n,
            "notes": read_json(safe_phase_file(slug, "notes", n)),
            "progress": read_json(safe_phase_file(slug, "progress", n)),
            "answers": read_json(safe_phase_file(slug, "answers", n)),
            "scenes": read_json(safe_phase_file(slug, "scenes", n)),
            "built": is_file(safe_phase_file(slug, "page", n)),
        })
    return {"plan": plan, "phases": phases}


def display_dir(path):
    home = os.path.realpath(os.path.expanduser("~"))
    real = os.path.realpath(path)
    return "~" + real[len(home):] if real.startswith(home + os.sep) else real


# ---------- HTTP ----------

class Handler(BaseHTTPRequestHandler):
    server_version = "visual-learning/1"
    protocol_version = "HTTP/1.1"
    # StreamRequestHandler sets this on the socket: a client that stops sending is dropped.
    timeout = READ_TIMEOUT

    def log_message(self, fmt, *args):  # quiet: one line per error only
        if getattr(self, "_status", 200) >= 400:
            sys.stderr.write("%s %s -> %s\n" % (getattr(self, "command", None), getattr(self, "path", ""), self._status))

    # Responses
    def send_body(self, status, body, ctype, extra=None):
        self._status = status
        self.send_response(status)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("X-Content-Type-Options", "nosniff")
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        if getattr(self, "command", None) != "HEAD":
            self.wfile.write(body)

    def send_json(self, status, data):
        body = dump_json(data).encode("utf-8")
        self.send_body(status, body, "application/json; charset=utf-8", {"Cache-Control": "no-store"})

    def send_error_json(self, status, message, extra=None):
        headers = {"Cache-Control": "no-store"}
        headers.update(extra or {})
        req_headers = getattr(self, "headers", None)
        has_body = req_headers is not None and (req_headers.get("Content-Length") or req_headers.get("Transfer-Encoding"))
        command = getattr(self, "command", None)
        if command not in ("GET", "HEAD") and (has_body or command is None) and not getattr(self, "_body_read", False):
            # The body is still in the socket. Close the connection so it is never read as a request.
            self.close_connection = True
            headers["Connection"] = "close"
        body = dump_json({"error": message}).encode("utf-8")
        self.send_body(status, body, "application/json; charset=utf-8", headers)

    def send_error(self, code, message=None, explain=None):
        """Errors of the base class (bad request line, header too long, unknown method) in JSON too."""
        self.close_connection = True
        try:
            self.send_error_json(code, message or self.responses.get(code, ("Error",))[0], {"Connection": "close"})
        except OSError:
            pass

    def send_file(self, path, ctype):
        try:
            with open(path, "rb") as f:
                body = f.read()
        except OSError:
            raise ApiError(404, "Not found")
        self.send_body(200, body, ctype, {"Cache-Control": "no-cache"})

    def read_body(self):
        length = self.headers.get("Content-Length")
        if self.headers.get("Transfer-Encoding"):
            raise ApiError(411, "Send the body with a Content-Length, not chunked")
        if length is None:
            raise ApiError(411, "The request needs a Content-Length")
        if not re.match(r"^[0-9]{1,12}$", length.strip()):
            raise ApiError(400, "Content-Length is not a number")
        n = int(length)
        if n > MAX_BODY:
            self.close_connection = True
            raise ApiError(413, "The body is larger than 5 MB")
        try:
            raw = self.rfile.read(n)
        except socket.timeout:
            self.close_connection = True
            raise ApiError(408, "The body did not arrive within %d seconds" % READ_TIMEOUT)
        if len(raw) < n:
            self.close_connection = True
            raise ApiError(400, "The body is shorter than its Content-Length")
        self._body_read = True
        try:
            return parse_json(raw.decode("utf-8"))
        except (UnicodeDecodeError, ValueError):
            raise ApiError(400, "The body is not valid JSON (NaN and Infinity are not JSON)")

    # Routing
    def segments(self):
        path = urlsplit(self.path).path
        # Decode each segment on its own, so "%2F" can not make a new segment.
        return [unquote(s) for s in path.split("/") if s != ""]

    def check_host(self, method):
        """DNS rebinding guard: a page of another site that resolves its name to 127.0.0.1 sends its
        own Host, and a cross-site write sends its own Origin. Accept only our own names."""
        port = self.server.server_address[1]
        allowed = ("127.0.0.1:%d" % port, "localhost:%d" % port)
        host = (self.headers.get("Host") or "").strip().lower()
        if host not in allowed:
            raise ApiError(403, "The Host header must be 127.0.0.1:%d or localhost:%d" % (port, port))
        origin = self.headers.get("Origin")
        if method not in ("GET", "HEAD") and origin is not None and origin.strip().lower() not in ["http://" + a for a in allowed]:
            raise ApiError(403, "Writes are accepted only from pages of this server")

    def handle_any(self, method):
        self._body_read = False
        try:
            self.check_host(method)
            if method not in METHODS:
                raise ApiError(405, "Method not allowed")
            self.route("GET" if method == "HEAD" else method, self.segments())
        except ApiError as e:
            self.send_error_json(e.status, e.message)
        except (BrokenPipeError, ConnectionResetError, socket.timeout):
            self.close_connection = True
        except Exception as e:  # noqa: BLE001: the server must answer JSON, not drop the connection
            sys.stderr.write("Internal error: %r\n" % e)
            try:
                self.send_error_json(500, "Internal server error")
            except OSError:
                pass

    def __getattr__(self, name):
        # The base class looks up do_<METHOD>. Every method goes to handle_any, which answers
        # 405 in JSON for a method that has no route (OPTIONS, PATCH, POST, DELETE, ...).
        if name.startswith("do_") and re.match(r"^[A-Z]{1,20}$", name[3:]):
            return lambda: self.handle_any(name[3:])
        raise AttributeError(name)

    def route(self, method, seg):
        if seg and seg[0] == "api":
            return self.route_api(method, seg[1:])
        if method != "GET":
            raise ApiError(405, "Method not allowed")
        if not seg:
            return self.serve_dashboard()
        if seg[0] == "assets" and len(seg) == 2:
            if seg[1] not in ASSETS:
                raise ApiError(404, "Not an allowed asset")
            rel, ctype = ASSETS[seg[1]]
            return self.send_file(os.path.join(paths.LIB, rel), ctype)
        if seg[0] == "studies" and len(seg) == 3:
            slug = seg[1]
            m = re.match(r"^phase-(.+)$", seg[2])
            if not m:
                raise ApiError(400, "The page path is /studies/<study>/phase-<N>")
            n = parse_phase(m.group(1))
            study_paths(slug)
            page = phase_file(slug, "page", n)
            if not os.path.isfile(page):
                raise ApiError(404, "Phase %d of this study is not built" % n)
            return self.send_file(page, "text/html; charset=utf-8")
        if seg == ["favicon.ico"]:
            return self.send_body(204, b"", "image/x-icon")
        raise ApiError(404, "Not found")

    def serve_dashboard(self):
        try:
            with open(os.path.join(paths.LIB, "dashboard.html"), encoding="utf-8") as f:
                page = f.read()
        except OSError:
            raise ApiError(500, "lib/dashboard.html is missing")
        tags = [tag for name, tag in OPTIONAL_TAGS if os.path.isfile(os.path.join(paths.LIB, ASSETS[name][0]))]
        page = page.replace("<!--OPTIONAL_ASSETS-->", "\n".join(tags))
        self.send_body(200, page.encode("utf-8"), "text/html; charset=utf-8", {"Cache-Control": "no-cache"})

    def route_api(self, method, seg):
        if seg == ["health"] and method == "GET":
            return self.send_json(200, {"ok": True, "version": API_VERSION, "studies_dir": display_dir(paths.studies_root())})
        if not seg or seg[0] != "studies":
            raise ApiError(404, "No such API route")
        if len(seg) == 1:
            if method != "GET":
                raise ApiError(405, "Method not allowed")
            return self.send_json(200, list_studies())
        slug = seg[1]
        if len(seg) == 2:
            if method != "GET":
                raise ApiError(405, "Method not allowed")
            if not paths.is_slug(slug):
                raise ApiError(400, "The study name must be kebab-case without accents")
            return self.send_json(200, study_detail(slug))
        if len(seg) != 4 or seg[2] not in ("notes", "progress", "answers"):
            raise ApiError(404, "No such API route")
        kind = seg[2]
        folder = study_paths(slug)
        n = parse_phase(seg[3])
        path = phase_file(slug, kind, n)
        if method == "GET":
            if kind == "answers":
                data = read_json(path)
                if data is None:
                    raise ApiError(404, "No answers for this phase")
                return self.send_json(200, data)
            data = read_json(path)
            if kind == "notes":
                return self.send_json(200, data if isinstance(data, dict) else empty_note(slug, n))
            return self.send_json(200, data)  # progress: null when there is none
        if method != "PUT":
            raise ApiError(405, "Method not allowed")
        # A write makes a file, and a file makes a phase (phase_numbers): only phases of the plan.
        plan = read_json(os.path.join(folder, "plan.json"))
        if not isinstance(plan, dict) or n not in plan_phase_numbers(plan):
            raise ApiError(404, "Phase %d is not in plan.json of this study" % n)
        body = self.read_body()
        if kind == "notes":
            data = validate_note(body, slug, n)
        elif kind == "progress":
            data = validate_progress(body, slug, n)
        else:
            data = validate_answers(body, slug, n)
        write_json_atomic(path, data)
        return self.send_json(200, data)


class Server(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True
    # The default backlog of 5 resets connections when a page sends a burst of requests.
    request_queue_size = 64


def main(argv):
    port = DEFAULT_PORT
    open_browser = False
    args = list(argv)
    while args:
        a = args.pop(0)
        if a == "--port" and args:
            p = args.pop(0)
            if not re.match(r"^[0-9]{1,5}$", p) or not (0 <= int(p) <= 65535):
                print("The port must be a number from 0 to 65535")
                return 2
            port = int(p)
        elif a == "--open":
            open_browser = True
        else:
            print(__doc__)
            return 2
    try:
        httpd = Server(("127.0.0.1", port), Handler)
    except OSError as e:
        print("Could not bind 127.0.0.1:%d: %s" % (port, e.strerror or e))
        return 1
    url = "http://127.0.0.1:%d/" % httpd.server_address[1]
    print("visual-learning server: %s" % url, flush=True)
    print("Studies: %s" % paths.studies_root(), flush=True)
    if open_browser:
        webbrowser.open(url)
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
