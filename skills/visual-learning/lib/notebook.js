/* Learner notebook: text, LaTeX formulas and drawings, per study and phase.
 * Contract: NOTEBOOK.md (section 13 wins). Look: design/DESIGN.md and design/mockups/notebook.html.
 *
 *   Notebook.mount(options)                       inside a phase page, after Engine.start
 *   Notebook.renderReadOnly(container, note, options)  pure view, no engine needed (dashboard)
 *
 * No framework. Plain DOM, SVG and pointer events. KaTeX (window.katex) renders math as MathML when present.
 */
(function (root) {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';
  const COLORS = ['ink', 'blue', 'orange', 'green', 'violet', 'gray'];
  const TYPES = ['text', 'math', 'canvas'];
  const GRID = 10;
  const NEW_CANVAS = { width: 320, height: 200 };
  const HISTORY = 50;
  const SAVE_DELAY = 800;
  const MIN_SAVING = 400;
  const UNDO_ROW_MS = 8000;
  const RO_MAX_SCALE = 1.25;

  // Texts the read-only view needs when it runs without the engine (dashboard).
  // The phase page gets the full table from the engine (lib/engine.js, INTERFACE_TEXT).
  const RO_TEXT = {
    'pt-BR': { scene: 'Cena', from_scene: 'Escrito na cena', this_scene: 'esta cena', add_canvas: 'Desenho', add_math: 'Fórmula', math_error: 'Erro na fórmula. O texto fica salvo como está.' },
    en: { scene: 'Scene', from_scene: 'Written in scene', this_scene: 'this scene', add_canvas: 'Drawing', add_math: 'Formula', math_error: 'Formula error. The text is saved as it is.' }
  };
  function roText(language) {
    if (RO_TEXT[language]) return RO_TEXT[language];
    const base = String(language || '').split('-')[0];
    const k = Object.keys(RO_TEXT).find((t) => t.split('-')[0] === base);
    return RO_TEXT[k || 'en'];
  }

  // One-stroke icons, 24 grid (design/src/icons.svg). Constant markup, never learner text.
  const ICONS = {
    notebook: '<path d="M6 3.5h11a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5H6z"/><path d="M6 3.5v17M3.5 7.5H6M3.5 12H6M3.5 16.5H6M10 8h5M10 11.5h3"/>',
    'panel-close': '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M14.5 4.5v15M8 9.5l2.5 2.5L8 14.5"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    text: '<path d="M5 6.5V5h14v1.5M12 5v14M9.5 19h5"/>',
    sigma: '<path d="M17.5 6.5V5h-11l6 7-6 7h11v-1.5"/>',
    canvas: '<rect x="3.5" y="4.5" width="7" height="5.5" rx="1"/><rect x="13.5" y="14" width="7" height="5.5" rx="1"/><path d="M7 10v5.5a1.5 1.5 0 0 0 1.5 1.5H13M11 15l2 2-2 2"/>',
    select: '<path d="M6 4l12.5 7.5-5.5 1.5-2.5 5.5z"/>',
    box: '<rect x="4" y="6.5" width="16" height="11" rx="2"/>',
    arrow: '<path d="M5 19L19 5M10 5h9v9"/>',
    label: '<rect x="3.5" y="4.5" width="17" height="15" rx="2" stroke-dasharray="2.2 2.6"/><path d="M8.5 9h7M12 9v6.5"/>',
    pen: '<path d="M4 20l1-4.5L15.5 5a2.1 2.1 0 0 1 3 3L8 18.5z"/><path d="M13.5 7l3 3"/>',
    eraser: '<path d="M8.5 19.5L4 15a1.5 1.5 0 0 1 0-2.1l8.4-8.4a1.5 1.5 0 0 1 2.1 0l5 5a1.5 1.5 0 0 1 0 2.1L12 19.5zM8.5 19.5H20M8 9l7 7"/>',
    undo: '<path d="M9 5L4.5 9.5 9 14"/><path d="M4.5 9.5H14a5 5 0 0 1 0 10h-3"/>',
    redo: '<path d="M15 5l4.5 4.5L15 14"/><path d="M19.5 9.5H10a5 5 0 0 0 0 10h3"/>',
    expand: '<path d="M14 4.5h5.5V10M10 19.5H4.5V14M19.5 4.5L13.5 10.5M4.5 19.5l6-6"/>',
    collapse: '<path d="M19.5 4.5L14 10M14 5.5V10h4.5M4.5 19.5L10 14M10 18.5V14H5.5"/>',
    trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 12.5h9l1-12.5M10.5 11v5M13.5 11v5"/>',
    up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    alert: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v5.5M12 16.3v.2"/>',
    download: '<path d="M12 4v11M7 10.5l5 5 5-5M5 19.5h14"/>',
    upload: '<path d="M12 15.5v-11M7 9l5-5 5 5M5 19.5h14"/>'
  };

  // ---------- DOM helpers ----------
  function h(tag, attrs, children) {
    const e = document.createElement(tag);
    setAttrs(e, attrs);
    (children || []).forEach((c) => { if (c != null) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function s(tag, attrs, children) {
    const e = document.createElementNS(NS, tag);
    setAttrs(e, attrs);
    (children || []).forEach((c) => { if (c != null) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function setAttrs(e, attrs) {
    Object.keys(attrs || {}).forEach((k) => {
      const v = attrs[k];
      if (v == null || v === false) return;
      if (k === 'class') e.setAttribute('class', v);
      else if (k === 'text') e.textContent = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : String(v));
    });
  }
  function icon(name) {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'av-svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = ICONS[name];
    return svg;
  }
  const now = () => new Date().toISOString();
  const rand = () => Math.random().toString(16).slice(2, 6);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const snap = (v) => Math.round(v / GRID) * GRID;
  const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
  const round1 = (v) => Math.round(v * 10) / 10;
  let instanceCount = 0;

  // ---------- Note format (NOTEBOOK.md section 3): validation and cleaning ----------
  // The limits are the limits of validate_note in scripts/serve.py, so the page never keeps
  // a note that the server refuses.
  const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
  const SCENE_RE = /^[A-Za-z0-9_.-]{1,128}$/;
  const MAX_UNITS = 20000;
  const LIMIT = { text: 100000, latex: 20000, label: 2000, date: 64 };
  const cut = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
  const coord = (v, d) => clamp(num(Number(v), d), -MAX_UNITS, MAX_UNITS);
  // The id when it is valid and not used yet, else a new one. Adds the result to used.
  function uniqueId(id, prefix, used) {
    let out = typeof id === 'string' && ID_RE.test(id) && !used.has(id) ? id : null;
    while (!out || used.has(out)) out = prefix + rand();
    used.add(out);
    return out;
  }
  function cleanColor(c, d) { return COLORS.indexOf(c) >= 0 ? c : d; }
  function cleanCanvas(d) {
    d = d && typeof d === 'object' ? d : {};
    const width = clamp(num(d.width, NEW_CANVAS.width), 40, 4000);
    const height = clamp(num(d.height, NEW_CANVAS.height), 40, 4000);
    const nodeIds = new Set();
    const idMap = {};
    const nodes = (Array.isArray(d.nodes) ? d.nodes : []).filter((n) => n && typeof n === 'object').map((n) => {
      const id = uniqueId(n.id, 'n', nodeIds);
      if (typeof n.id === 'string' && !(n.id in idMap)) idMap[n.id] = id;
      const out = { id, x: coord(n.x, 0), y: coord(n.y, 0), w: clamp(num(n.w, 120), 4, MAX_UNITS), h: clamp(num(n.h, 56), 4, MAX_UNITS), label: cut(n.label, LIMIT.label), color: cleanColor(n.color, 'ink') };
      if (n.style === 'plain') out.style = 'plain';
      return out;
    });
    const edgeIds = new Set();
    const edges = (Array.isArray(d.edges) ? d.edges : []).filter((e) => e && typeof e === 'object' && idMap[e.from] && idMap[e.to] && idMap[e.from] !== idMap[e.to])
      .map((e) => ({ id: uniqueId(e.id, 'e', edgeIds), from: idMap[e.from], to: idMap[e.to], label: cut(e.label, LIMIT.label) }));
    const strokes = (Array.isArray(d.strokes) ? d.strokes : []).filter((st) => st && Array.isArray(st.points)).map((st) => ({
      color: cleanColor(st.color, 'ink'), width: clamp(num(st.width, 2), 0.5, 20),
      points: st.points.filter((p) => Array.isArray(p) && isFinite(p[0]) && isFinite(p[1])).map((p) => [coord(p[0], 0), coord(p[1], 0)])
    })).filter((st) => st.points.length > 0);
    return { width, height, nodes, edges, strokes };
  }
  function cleanBlock(b) {
    if (!b || typeof b !== 'object' || TYPES.indexOf(b.type) < 0) return null;
    const date = (v) => (typeof v === 'string' && v.length <= LIMIT.date ? v : now());
    const out = {
      id: typeof b.id === 'string' ? b.id : '',
      type: b.type,
      scene: typeof b.scene === 'string' && SCENE_RE.test(b.scene) ? b.scene : null,
      created_at: date(b.created_at),
      updated_at: date(b.updated_at)
    };
    const d = b.data || {};
    if (b.type === 'text') out.data = { text: cut(d.text, LIMIT.text) };
    else if (b.type === 'math') out.data = { latex: cut(d.latex, LIMIT.latex) };
    else out.data = cleanCanvas(d);
    return out;
  }
  function cleanNote(raw, study, phase) {
    raw = raw && typeof raw === 'object' ? raw : {};
    const seen = new Set();
    const blocks = (Array.isArray(raw.blocks) ? raw.blocks : []).map(cleanBlock).filter((b) => {
      if (!b) return false;
      b.id = uniqueId(b.id, 'b-', seen);
      return true;
    });
    return {
      version: 1,
      study: study != null ? study : (typeof raw.study === 'string' ? raw.study : null),
      phase: phase != null ? phase : (typeof raw.phase === 'number' ? raw.phase : null),
      updated_at: typeof raw.updated_at === 'string' ? raw.updated_at : null,
      blocks
    };
  }

  // ---------- Text: a small markdown subset, always escaped ----------
  // **bold**, *italic*, `code`, lists with "- ", $inline math$. No raw HTML.
  const INLINE = /`([^`\n]+)`|\$([^$\n]+)\$|\*\*(.+?)\*\*|\*([^*\s](?:[^*\n]*[^*\s])?)\*/g;
  function renderInline(text, parent) {
    let last = 0;
    let m;
    INLINE.lastIndex = 0;
    const re = new RegExp(INLINE.source, 'g');
    while ((m = re.exec(text))) {
      if (m.index > last) parent.appendChild(document.createTextNode(text.slice(last, m.index)));
      if (m[1] != null) parent.appendChild(h('code', { text: m[1] }));
      else if (m[2] != null) parent.appendChild(renderMath(m[2], false).node);
      else if (m[3] != null) { const b = h('strong'); renderInline(m[3], b); parent.appendChild(b); }
      else { const i = h('em'); renderInline(m[4], i); parent.appendChild(i); }
      last = re.lastIndex;
    }
    if (last < text.length) parent.appendChild(document.createTextNode(text.slice(last)));
  }
  function renderMarkdown(text, out) {
    const lines = String(text || '').replace(/\r/g, '').split('\n');
    let para = null;
    let list = null;
    lines.forEach((line) => {
      const item = /^\s*[-•]\s+(.*)$/.exec(line);
      if (item) {
        para = null;
        if (!list) { list = h('ul'); out.appendChild(list); }
        const li = h('li');
        renderInline(item[1], li);
        list.appendChild(li);
      } else if (!line.trim()) {
        para = null; list = null;
      } else {
        list = null;
        if (!para) { para = h('p'); out.appendChild(para); } else para.appendChild(h('br'));
        renderInline(line, para);
      }
    });
  }

  // ---------- Math (KaTeX, MathML output) ----------
  // Returns {ok, node, message}. Without KaTeX the source shows in mono.
  function renderMath(latex, display) {
    const span = h('span', { class: display ? 'av-nb-katex av-nb-katex-display' : 'av-nb-katex' });
    const katex = root.katex;
    if (!katex) {
      span.appendChild(h('code', { text: display ? latex : '$' + latex + '$' }));
      return { ok: true, node: span };
    }
    try {
      katex.render(latex, span, { output: 'mathml', displayMode: !!display, throwOnError: true, strict: 'ignore', trust: false });
      return { ok: true, node: span };
    } catch (err) {
      const message = String((err && err.message) || err).replace(/^KaTeX parse error:\s*/, '');
      if (!display) { span.textContent = '$' + latex + '$'; span.classList.add('av-nb-inline-error'); }
      return { ok: false, node: span, message };
    }
  }

  // ---------- Canvas drawing ----------
  function nodeLines(label) {
    const i = String(label || '').indexOf('\n');
    return i < 0 ? [String(label || ''), ''] : [label.slice(0, i), label.slice(i + 1).replace(/\n/g, ' ')];
  }
  function center(n) { return [n.x + n.w / 2, n.y + n.h / 2]; }
  // Arrow between two boxes: straight when they share a row or a column, else one cubic curve.
  function edgeGeometry(a, b) {
    const gap = 2;
    const oy0 = Math.max(a.y, b.y);
    const oy1 = Math.min(a.y + a.h, b.y + b.h);
    const ox0 = Math.max(a.x, b.x);
    const ox1 = Math.min(a.x + a.w, b.x + b.w);
    if (oy1 - oy0 >= 8 && (a.x + a.w <= b.x || b.x + b.w <= a.x)) {
      const y = (oy0 + oy1) / 2;
      const right = a.x + a.w <= b.x;
      const x1 = right ? a.x + a.w : a.x;
      const x2 = right ? b.x - gap : b.x + b.w + gap;
      return { d: 'M' + r(x1) + ' ' + r(y) + ' H' + r(x2), mid: [(x1 + x2) / 2, y], pts: [[x1, y], [x2, y]] };
    }
    if (ox1 - ox0 >= 8 && (a.y + a.h <= b.y || b.y + b.h <= a.y)) {
      const x = (ox0 + ox1) / 2;
      const down = a.y + a.h <= b.y;
      const y1 = down ? a.y + a.h : a.y;
      const y2 = down ? b.y - gap : b.y + b.h + gap;
      return { d: 'M' + r(x) + ' ' + r(y1) + ' V' + r(y2), mid: [x, (y1 + y2) / 2], pts: [[x, y1], [x, y2]] };
    }
    const ca = center(a);
    const cb = center(b);
    // Leave the source through the top or the bottom, enter the target through its left or right side.
    const down = cb[1] > ca[1];
    const sx = ca[0];
    const sy = down ? a.y + a.h : a.y;
    const right = cb[0] > ca[0];
    const ex = right ? b.x - gap : b.x + b.w + gap;
    const ey = cb[1];
    const c1 = [sx, ey];
    const c2 = [sx + (ex - sx) / 3, ey];
    const at = (t) => {
      const u = 1 - t;
      return [u * u * u * sx + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * ex,
        u * u * u * sy + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * ey];
    };
    const pts = [];
    for (let k = 0; k <= 16; k++) pts.push(at(k / 16));
    return { d: 'M' + r(sx) + ' ' + r(sy) + ' C' + [c1, c2, [ex, ey]].map((p) => r(p[0]) + ' ' + r(p[1])).join(', '), mid: at(0.5), pts };
  }
  function r(v) { return Math.round(v * 10) / 10; }
  function strokePath(points) {
    if (!points.length) return '';
    if (points.length === 1) return 'M' + r(points[0][0]) + ' ' + r(points[0][1]) + ' l0.01 0';
    let d = 'M' + r(points[0][0]) + ' ' + r(points[0][1]);
    for (let i = 1; i < points.length - 1; i++) {
      const mx = (points[i][0] + points[i + 1][0]) / 2;
      const my = (points[i][1] + points[i + 1][1]) / 2;
      d += ' Q' + r(points[i][0]) + ' ' + r(points[i][1]) + ' ' + r(mx) + ' ' + r(my);
    }
    const p = points[points.length - 1];
    return d + ' L' + r(p[0]) + ' ' + r(p[1]);
  }
  // Ramer-Douglas-Peucker: fewer points, the same line.
  function simplify(points, eps) {
    if (points.length < 3) return points;
    const [a, b] = [points[0], points[points.length - 1]];
    let max = 0;
    let idx = 0;
    for (let i = 1; i < points.length - 1; i++) {
      const dd = segDist(points[i], a, b);
      if (dd > max) { max = dd; idx = i; }
    }
    if (max <= eps) return [a, b];
    return simplify(points.slice(0, idx + 1), eps).slice(0, -1).concat(simplify(points.slice(idx), eps));
  }
  function segDist(p, a, b) {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = dx * dx + dy * dy;
    let t = len ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len : 0;
    t = clamp(t, 0, 1);
    return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
  }
  function polyDist(p, pts) {
    let best = Infinity;
    if (pts.length === 1) return Math.hypot(p[0] - pts[0][0], p[1] - pts[0][1]);
    for (let i = 0; i < pts.length - 1; i++) best = Math.min(best, segDist(p, pts[i], pts[i + 1]));
    return best;
  }
  const labelWidth = (txt, size) => String(txt).length * size * 0.6 + 10;

  // Draws the whole canvas into svg. ui: {prefix, interactive, sel, target, focusable}
  function drawCanvas(svg, data, ui) {
    const p = ui.prefix;
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    svg.setAttribute('viewBox', '0 0 ' + data.width + ' ' + data.height);
    svg.appendChild(s('defs', {}, [
      s('pattern', { id: p + 'dots', width: 20, height: 20, patternUnits: 'userSpaceOnUse' }, [s('circle', { class: 'av-nb-grid-dot', cx: 10, cy: 10, r: 0.9 })]),
      s('marker', { id: p + 'ah', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, [s('path', { d: 'M1 1.5L9 5 1 8.5z', style: 'fill: var(--av-muted)' })]),
      s('marker', { id: p + 'ahs', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, [s('path', { d: 'M1 1.5L9 5 1 8.5z', style: 'fill: var(--av-focus)' })])
    ]));
    svg.appendChild(s('rect', { width: data.width, height: data.height, fill: 'url(#' + p + 'dots)', class: 'av-nb-bg' }));
    const byId = {};
    data.nodes.forEach((n) => { byId[n.id] = n; });
    const labels = [];
    data.edges.forEach((e) => {
      const a = byId[e.from];
      const b = byId[e.to];
      if (!a || !b) return;
      const g = edgeGeometry(a, b);
      const selected = ui.sel && ui.sel.kind === 'edge' && ui.sel.id === e.id;
      const grp = s('g', { class: 'av-nb-edge' + (selected ? ' av-nb-selected' : ''), 'data-edge': e.id }, [
        ui.interactive ? s('path', { class: 'av-nb-edge-hit', d: g.d }) : null,
        s('path', { class: 'av-nb-edge-line', d: g.d, 'marker-end': 'url(#' + p + (selected ? 'ahs' : 'ah') + ')' })
      ]);
      svg.appendChild(grp);
      if (e.label) labels.push({ e, mid: g.mid });
    });
    labels.forEach(({ e, mid }) => {
      const w = labelWidth(e.label, 12);
      svg.appendChild(s('g', { class: 'av-nb-edge-tag', 'data-edge': e.id }, [
        s('rect', { class: 'av-nb-edge-plate', x: r(mid[0] - w / 2), y: r(mid[1] - 9), width: r(w), height: 16, rx: 3 }),
        s('text', { class: 'av-nb-edge-label', x: r(mid[0]), y: r(mid[1] + 3), 'text-anchor': 'middle', text: e.label })
      ]));
    });
    data.nodes.forEach((n) => {
      const [name, value] = nodeLines(n.label);
      const plain = n.style === 'plain';
      const selected = ui.sel && ui.sel.kind === 'node' && ui.sel.id === n.id;
      const cls = 'av-nb-node' + (plain ? ' av-nb-plain' : '') + (selected ? ' av-nb-selected' : '') + (ui.target === n.id ? ' av-nb-target' : '');
      const g = s('g', { class: cls, 'data-node': n.id, style: '--av-nb-color: var(--av-' + n.color + ')' });
      if (ui.focusable) {
        g.setAttribute('tabindex', '0');
        g.setAttribute('role', 'button');
        g.setAttribute('aria-label', (ui.boxWord || '') + ': ' + (n.label || '').replace(/\n/g, ', '));
      }
      g.appendChild(s('rect', { class: 'av-nb-node-box', x: n.x, y: n.y, width: n.w, height: n.h, rx: plain ? 2 : 6 }));
      if (plain) {
        g.appendChild(s('text', { x: n.x + 2, y: n.y + 15, text: name }));
        if (value) g.appendChild(s('text', { class: 'av-nb-sub', x: n.x + 2, y: n.y + 32, text: value }));
      } else if (value) {
        g.appendChild(s('text', { x: n.x + 10, y: r(n.y + n.h / 2 - 4), text: name }));
        g.appendChild(s('text', { class: 'av-nb-sub', x: n.x + 10, y: r(n.y + n.h / 2 + 14), text: value }));
      } else {
        g.appendChild(s('text', { x: n.x + 10, y: r(n.y + n.h / 2 + 5), text: name }));
      }
      if (ui.interactive) {
        const o = 5;
        g.appendChild(s('g', { class: 'av-nb-sel', 'aria-hidden': 'true' }, [
          s('rect', { class: 'av-nb-sel-box', x: n.x - o, y: n.y - o, width: n.w + 2 * o, height: n.h + 2 * o, rx: 7 }),
          s('rect', { class: 'av-nb-handle', x: n.x - o - 3, y: n.y - o - 3, width: 6, height: 6 }),
          s('rect', { class: 'av-nb-handle', x: n.x + n.w + o - 3, y: n.y - o - 3, width: 6, height: 6 }),
          s('rect', { class: 'av-nb-handle', x: n.x - o - 3, y: n.y + n.h + o - 3, width: 6, height: 6 }),
          s('rect', { class: 'av-nb-handle', x: n.x + n.w + o - 3, y: n.y + n.h + o - 3, width: 6, height: 6 })
        ]));
      }
      svg.appendChild(g);
    });
    data.strokes.forEach((st) => {
      svg.appendChild(s('path', { class: 'av-nb-stroke', d: strokePath(st.points), style: 'stroke: var(--av-' + st.color + '); stroke-width: ' + st.width }));
    });
  }
  function canvasSummary(data, word) {
    const names = data.nodes.map((n) => nodeLines(n.label)[0]).filter(Boolean);
    return word + (names.length ? ': ' + names.join(', ') : '');
  }

  // ---------- Scene chip ----------
  function sceneChip(block, ctx) {
    if (!block.scene) return null;
    const idx = ctx.sceneIndex ? ctx.sceneIndex(block.scene) : -1;
    const here = ctx.currentScene && ctx.currentScene() === block.scene;
    const title = idx >= 0 && ctx.sceneTitle ? ctx.sceneTitle(idx) : '';
    // The read-only view (dashboard) writes the title in the chip: "Cena 3 · <title>" (DESIGN.md, dashboard).
    const label = idx >= 0 ? ctx.T.scene + ' ' + (idx + 1) + (ctx.titleInChip && title ? ' · ' + title : '') : block.scene;
    const chip = h('span', { class: 'av-nb-scene' + (here ? ' av-nb-scene-here' : ''), text: label + (here ? ' · ' + ctx.T.this_scene : '') });
    if (title) chip.title = title;
    chip.setAttribute('aria-label', ctx.T.from_scene + ' ' + (idx >= 0 ? idx + 1 : block.scene) + (title ? ': ' + title : ''));
    return chip;
  }

  // ---------- Read-only view (dashboard) ----------
  // options: {language, scale, scenes: [{id, title}] (P1, optional), titles: {id: title} (optional), texts (optional overrides)}
  function renderReadOnly(container, note, options) {
    options = options || {};
    const T = Object.assign({}, roText(options.language), options.texts || {});
    const clean = cleanNote(note);
    const scenes = Array.isArray(options.scenes) ? options.scenes : [];
    // titles: optional {scene id: filled title}, wins over scenes[].title.
    const titles = options.titles && typeof options.titles === 'object' ? options.titles : {};
    const ctx = {
      T,
      sceneIndex: (id) => scenes.findIndex((c) => c && c.id === id),
      sceneTitle: (i) => (scenes[i] && (titles[scenes[i].id] || scenes[i].title)) || '',
      titleInChip: true
    };
    const scale = Math.min(RO_MAX_SCALE, num(options.scale, RO_MAX_SCALE));
    const prefix = 'nbro' + (++instanceCount) + '-';
    const wrap = h('div', { class: 'av-nb-ro' });
    const list = h('ol', { class: 'av-nb-blocks' });
    clean.blocks.forEach((b, k) => {
      const li = h('li', { class: 'av-nb-block', 'data-type': b.type, 'data-id': b.id });
      const chip = sceneChip(b, ctx);
      if (chip) li.appendChild(h('div', { class: 'av-nb-meta' }, [chip]));
      if (b.type === 'text') {
        const div = h('div', { class: 'av-nb-text' });
        renderMarkdown(b.data.text, div);
        li.appendChild(div);
      } else if (b.type === 'math') {
        const m = renderMath(b.data.latex, true);
        if (m.ok) li.appendChild(h('div', { class: 'av-nb-math', role: 'math', 'aria-label': b.data.latex }, [m.node]));
        else li.appendChild(h('div', { class: 'av-nb-fallback', title: T.math_error, text: b.data.latex }));
      } else {
        const frame = h('div', { class: 'av-nb-frame' });
        frame.style.maxWidth = Math.round(b.data.width * scale) + 'px';
        const svg = s('svg', { class: 'av-nb-svg', role: 'img', 'aria-label': canvasSummary(b.data, T.add_canvas) });
        drawCanvas(svg, b.data, { prefix: prefix + k + '-', interactive: false });
        frame.appendChild(svg);
        li.appendChild(h('div', { class: 'av-nb-canvas' }, [frame]));
      }
      list.appendChild(li);
    });
    wrap.appendChild(list);
    container.innerHTML = '';
    container.appendChild(wrap);
    return wrap;
  }

  // ---------- Editable canvas ----------
  // One instance per canvas block. host: {T, change(fn), isActive()}
  function CanvasEditor(block, host) {
    const T = host.T;
    const prefix = 'nbc' + (++instanceCount) + '-';
    const ui = { prefix, interactive: true, focusable: true, sel: null, target: null, boxWord: T.tool_box };
    let tool = 'select';
    let color = 'ink';
    let gesture = null;
    let editor = null;
    const undoStack = [];
    const redoStack = [];

    const wrap = h('div', { class: 'av-nb-canvas', 'data-tool': tool, tabindex: '0', 'aria-label': T.add_canvas });
    const toolBts = {};
    const TOOLS = [['select', 'select', 'tool_select', 'V'], ['box', 'box', 'tool_box', 'B'], ['arrow', 'arrow', 'tool_arrow', 'A'],
      ['label', 'label', 'tool_label', 'T'], ['pen', 'pen', 'tool_pen', 'D'], ['eraser', 'eraser', 'tool_eraser', 'E']];
    const tools = h('div', { class: 'av-nb-tools', role: 'toolbar', 'aria-label': T.canvas_tools });
    TOOLS.forEach(([id, ic, key, k]) => {
      const bt = h('button', { class: 'av-nb-icon-bt', type: 'button', 'aria-pressed': 'false', 'aria-label': T[key] + ' (' + k + ')', title: T[key] + ' (' + k + ')', 'data-tool': id, tabindex: '-1', onclick: () => setTool(id) }, [icon(ic)]);
      toolBts[id] = bt;
      tools.appendChild(bt);
    });
    tools.appendChild(h('span', { class: 'av-nb-tools-sep', 'aria-hidden': 'true' }));
    const swatch = h('span', { class: 'av-nb-swatch', style: '--av-nb-swatch: var(--av-ink)' });
    const colorBt = h('button', { class: 'av-nb-icon-bt', type: 'button', 'aria-haspopup': 'true', 'aria-expanded': 'false', title: T.color, tabindex: '-1', onclick: () => togglePopover() }, [swatch]);
    tools.appendChild(colorBt);
    const undoBt = h('button', { class: 'av-nb-icon-bt', type: 'button', 'aria-label': T.undo + ' (Ctrl+Z)', title: T.undo + ' (Ctrl+Z)', tabindex: '-1', onclick: () => undo() }, [icon('undo')]);
    const redoBt = h('button', { class: 'av-nb-icon-bt', type: 'button', 'aria-label': T.redo + ' (Ctrl+Shift+Z)', title: T.redo + ' (Ctrl+Shift+Z)', tabindex: '-1', onclick: () => redo() }, [icon('redo')]);
    const expandBt = h('button', { class: 'av-nb-icon-bt', type: 'button', 'aria-label': T.expand, title: T.expand, 'aria-pressed': 'false', tabindex: '-1', onclick: () => setExpanded(!expanded) }, [icon('expand')]);
    tools.appendChild(h('div', { class: 'av-nb-tools-end' }, [undoBt, redoBt, expandBt]));
    const popover = h('div', { class: 'av-nb-colors', role: 'group', 'aria-label': T.color, hidden: true });
    const swatchBts = {};
    COLORS.forEach((c, i) => {
      const bt = h('button', { type: 'button', 'aria-pressed': 'false', 'aria-label': T['color_' + c] + ' (' + (i + 1) + ')', title: T['color_' + c] + ' (' + (i + 1) + ')', onclick: () => { setColor(c); togglePopover(false); wrap.focus({ preventScroll: true }); } },
        [h('span', { class: 'av-nb-swatch', style: '--av-nb-swatch: var(--av-' + c + ')' })]);
      swatchBts[c] = bt;
      popover.appendChild(bt);
    });
    const frame = h('div', { class: 'av-nb-frame' });
    const svg = s('svg', { class: 'av-nb-svg', role: 'img' });
    frame.appendChild(svg);
    wrap.appendChild(tools);
    wrap.appendChild(popover);
    wrap.appendChild(frame);
    let expanded = false;

    // Roving tab index in the toolbar: one tab stop, arrows move between buttons.
    const toolbarButtons = () => Array.from(tools.querySelectorAll('button'));
    function roving(focusBt) {
      toolbarButtons().forEach((b) => b.setAttribute('tabindex', b === focusBt ? '0' : '-1'));
    }
    tools.addEventListener('keydown', (ev) => {
      if (ev.key !== 'ArrowRight' && ev.key !== 'ArrowLeft') return;
      const list = toolbarButtons();
      const i = list.indexOf(document.activeElement);
      if (i < 0) return;
      ev.preventDefault();
      ev.stopPropagation();
      const nx = list[(i + (ev.key === 'ArrowRight' ? 1 : list.length - 1)) % list.length];
      roving(nx);
      nx.focus();
    });

    function data() { return block.data; }
    function render() {
      drawCanvas(svg, data(), ui);
      svg.setAttribute('aria-label', canvasSummary(data(), T.add_canvas));
      undoBt.disabled = !undoStack.length;
      redoBt.disabled = !redoStack.length;
    }
    function setTool(t) {
      tool = t;
      wrap.dataset.tool = t;
      Object.keys(toolBts).forEach((k) => toolBts[k].setAttribute('aria-pressed', String(k === t)));
      roving(toolBts[t]);
    }
    function setColor(c) {
      color = c;
      swatch.style.setProperty('--av-nb-swatch', 'var(--av-' + c + ')');
      colorBt.setAttribute('aria-label', T.color + ': ' + T['color_' + c]);
      Object.keys(swatchBts).forEach((k) => swatchBts[k].setAttribute('aria-pressed', String(k === c)));
      // The color applies to the selected item too.
      if (ui.sel && ui.sel.kind === 'node') {
        const n = findNode(ui.sel.id);
        if (n && n.color !== c) commit(() => { n.color = c; });
      }
    }
    function togglePopover(force) {
      const open = force != null ? force : popover.hidden;
      popover.hidden = !open;
      colorBt.setAttribute('aria-expanded', String(open));
    }
    function setExpanded(on) {
      expanded = on;
      wrap.classList.toggle('av-nb-expanded', on);
      expandBt.setAttribute('aria-pressed', String(on));
      expandBt.replaceChildren(icon(on ? 'collapse' : 'expand'));
      // Expanded: fit to the page, at 2.5 px per unit at most.
      svg.style.maxWidth = on ? data().width * 2.5 + 'px' : '';
      svg.style.maxHeight = on ? data().height * 2.5 + 'px' : '';
      if (!on) wrap.focus({ preventScroll: true });
    }

    // History: a snapshot before each change, 50 steps, not saved.
    function snapshot() { return JSON.stringify(data()); }
    function pushHistory(snap) {
      undoStack.push(snap);
      if (undoStack.length > HISTORY) undoStack.shift();
      redoStack.length = 0;
    }
    function restore(json) {
      const d = JSON.parse(json);
      Object.assign(block.data, d);
      if (ui.sel && !(ui.sel.kind === 'node' ? findNode(ui.sel.id) : findEdge(ui.sel.id))) ui.sel = null;
      host.changed();
      render();
    }
    function undo() { if (!undoStack.length) return; redoStack.push(snapshot()); restore(undoStack.pop()); }
    function redo() { if (!redoStack.length) return; undoStack.push(snapshot()); restore(redoStack.pop()); }
    function commit(fn) {
      pushHistory(snapshot());
      fn();
      host.changed();
      render();
    }

    const findNode = (id) => data().nodes.find((n) => n.id === id);
    const findEdge = (id) => data().edges.find((e) => e.id === id);
    function newId(prefixChar, list) {
      let k = list.length + 1;
      while (list.some((x) => x.id === prefixChar + k)) k++;
      return prefixChar + k;
    }
    function nodeAt(p) {
      const list = data().nodes;
      for (let i = list.length - 1; i >= 0; i--) {
        const n = list[i];
        if (p[0] >= n.x - 2 && p[0] <= n.x + n.w + 2 && p[1] >= n.y - 2 && p[1] <= n.y + n.h + 2) return n;
      }
      return null;
    }
    function edgeAt(p, tol) {
      const byId = {};
      data().nodes.forEach((n) => { byId[n.id] = n; });
      return data().edges.find((e) => byId[e.from] && byId[e.to] && polyDist(p, edgeGeometry(byId[e.from], byId[e.to]).pts) <= tol) || null;
    }
    function toUnits(ev) {
      const m = svg.getScreenCTM();
      if (!m) return [0, 0];
      const pt = svg.createSVGPoint();
      pt.x = ev.clientX;
      pt.y = ev.clientY;
      const q = pt.matrixTransform(m.inverse());
      return [q.x, q.y];
    }
    function select(sel, focusNode) {
      ui.sel = sel;
      svg.querySelectorAll('.av-nb-node, .av-nb-edge').forEach((g) => {
        const on = sel && ((sel.kind === 'node' && g.dataset.node === sel.id) || (sel.kind === 'edge' && g.dataset.edge === sel.id));
        g.classList.toggle('av-nb-selected', !!on);
        const line = g.querySelector('.av-nb-edge-line');
        if (line) line.setAttribute('marker-end', 'url(#' + prefix + (on ? 'ahs' : 'ah') + ')');
      });
      if (focusNode && sel && sel.kind === 'node') {
        const g = svg.querySelector('[data-node="' + CSS.escape(sel.id) + '"]');
        if (g && document.activeElement !== g) g.focus({ preventScroll: true });
      }
    }
    function fitNode(n) {
      // Grow a box so that its label fits. Plain text takes the size of its text.
      const [name, value] = nodeLines(n.label);
      const need = Math.max(labelWidth(name, 15) * 0.95, value ? labelWidth(value, 12.5) : 0) + (n.style === 'plain' ? 0 : 10);
      if (n.style === 'plain') {
        n.w = Math.max(20, Math.ceil(need));
        n.h = value ? 40 : 22;
      } else if (need > n.w) {
        n.w = Math.ceil(need / GRID) * GRID;
      }
      n.w = Math.min(n.w, data().width);
      n.x = clamp(n.x, 0, Math.max(0, data().width - n.w));
      n.y = clamp(n.y, 0, Math.max(0, data().height - n.h));
    }

    // Label editor: a textarea over the item. Enter saves, Shift+Enter adds the value line, Escape cancels.
    function editLabel(kind, id, isNew) {
      closeEditor(true);
      const item = kind === 'node' ? findNode(id) : findEdge(id);
      if (!item) return;
      const m = svg.getScreenCTM();
      if (!m) return;
      const fr = frame.getBoundingClientRect();
      const scale = m.a;
      let x;
      let y;
      let w;
      if (kind === 'node') {
        x = item.x; y = item.y; w = Math.max(item.w, 120);
      } else {
        const a = findNode(item.from);
        const b = findNode(item.to);
        const mid = edgeGeometry(a, b).mid;
        x = mid[0] - 60; y = mid[1] - 12; w = 120;
      }
      const ta = h('textarea', { class: 'av-nb-label-editor', rows: kind === 'node' ? '2' : '1', 'aria-label': kind === 'node' ? T.tool_box : T.tool_arrow, spellcheck: 'false' });
      ta.value = item.label || '';
      ta.style.left = Math.round(m.e - fr.left + x * scale) + 'px';
      ta.style.top = Math.round(m.f - fr.top + y * scale) + 'px';
      ta.style.width = Math.round(w * scale) + 'px';
      ta.style.fontSize = Math.max(12, Math.round(14 * scale)) + 'px';
      const before = snapshot();
      editor = { ta, kind, id, isNew, before };
      ta.addEventListener('keydown', (ev) => {
        ev.stopPropagation();
        if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); closeEditor(true); wrap.focus({ preventScroll: true }); }
        else if (ev.key === 'Escape') { ev.preventDefault(); closeEditor(false); wrap.focus({ preventScroll: true }); }
      });
      ta.addEventListener('blur', () => closeEditor(true));
      frame.appendChild(ta);
      ta.focus({ preventScroll: true });
      ta.select();
    }
    function closeEditor(save) {
      if (!editor) return;
      const ed = editor;
      editor = null;
      // Move the focus before the textarea goes, so that the block does not see a focus loss.
      if (document.activeElement === ed.ta) wrap.focus({ preventScroll: true });
      ed.ta.remove();
      const item = ed.kind === 'node' ? findNode(ed.id) : findEdge(ed.id);
      if (!item) return;
      const value = save ? ed.ta.value.replace(/\s+$/, '').replace(/^\n+/, '') : item.label;
      const removeEmpty = ed.kind === 'node' && findNode(ed.id).style === 'plain' && !value.trim();
      if (ed.isNew) {
        // The item was added when the editor opened: one history step for both.
        if (!save && ed.kind === 'node' && item.style === 'plain') { restore(ed.before); undoStack.pop(); return; }
        if (removeEmpty) { removeNode(ed.id); host.changed(); render(); return; }
        item.label = value;
        if (ed.kind === 'node') fitNode(item);
        host.changed();
        render();
        return;
      }
      if (value === item.label) return;
      if (removeEmpty) { commit(() => removeNode(ed.id)); return; }
      commit(() => { item.label = value; if (ed.kind === 'node') fitNode(item); });
    }
    function removeNode(id) {
      const d = data();
      d.nodes = d.nodes.filter((n) => n.id !== id);
      d.edges = d.edges.filter((e) => e.from !== id && e.to !== id);
      if (ui.sel && ui.sel.id === id) ui.sel = null;
    }
    function addNode(x, y, w, hh, style) {
      const d = data();
      const n = { id: newId('n', d.nodes), x: snap(x), y: snap(y), w, h: hh, label: '', color };
      if (style) n.style = style;
      n.x = clamp(n.x, 0, Math.max(0, d.width - n.w));
      n.y = clamp(n.y, 0, Math.max(0, d.height - n.h));
      d.nodes.push(n);
      return n;
    }

    // ---------- Pointer gestures ----------
    svg.addEventListener('pointerdown', (ev) => {
      if (ev.button !== 0 && ev.pointerType === 'mouse') return;
      if (editor) { closeEditor(true); }
      togglePopover(false);
      const p = toUnits(ev);
      const hitNode = nodeAt(p);
      const start = () => { try { svg.setPointerCapture(ev.pointerId); } catch (e) { /* ignore */ } };
      if (tool === 'select') {
        if (hitNode) {
          ev.preventDefault();
          select({ kind: 'node', id: hitNode.id }, true);
          gesture = { kind: 'move', id: hitNode.id, dx: p[0] - hitNode.x, dy: p[1] - hitNode.y, before: snapshot(), moved: false };
          start();
          return;
        }
        const e = edgeAt(p, 6);
        select(e ? { kind: 'edge', id: e.id } : null);
        if (e) { ev.preventDefault(); wrap.focus({ preventScroll: true }); }
        return;
      }
      ev.preventDefault();
      wrap.focus({ preventScroll: true });
      start();
      if (tool === 'box') {
        gesture = { kind: 'box', p0: [snap(p[0]), snap(p[1])], p1: p };
        drawDraft();
      } else if (tool === 'label') {
        gesture = { kind: 'label', p0: p };
      } else if (tool === 'arrow') {
        if (!hitNode) { gesture = null; return; }
        gesture = { kind: 'arrow', from: hitNode.id, p1: p };
        drawGhost();
      } else if (tool === 'pen') {
        gesture = { kind: 'pen', points: [[round1(p[0]), round1(p[1])]], live: s('path', { class: 'av-nb-live', style: 'stroke: var(--av-' + color + '); stroke-width: 2' }) };
        svg.appendChild(gesture.live);
        gesture.live.setAttribute('d', strokePath(gesture.points));
      } else if (tool === 'eraser') {
        gesture = { kind: 'eraser', before: snapshot(), erased: false };
        erase(p);
      }
    });
    svg.addEventListener('pointermove', (ev) => {
      if (!gesture) return;
      const p = toUnits(ev);
      if (gesture.kind === 'move') {
        const n = findNode(gesture.id);
        if (!n) return;
        const nx = clamp(snap(p[0] - gesture.dx), 0, Math.max(0, data().width - n.w));
        const ny = clamp(snap(p[1] - gesture.dy), 0, Math.max(0, data().height - n.h));
        if (nx !== n.x || ny !== n.y) {
          n.x = nx; n.y = ny; gesture.moved = true;
          render();
          const g = svg.querySelector('[data-node="' + CSS.escape(n.id) + '"]');
          if (g) g.focus({ preventScroll: true });
        }
      } else if (gesture.kind === 'box') {
        gesture.p1 = p; drawDraft();
      } else if (gesture.kind === 'arrow') {
        gesture.p1 = p;
        const t = nodeAt(p);
        ui.target = t && t.id !== gesture.from ? t.id : null;
        drawGhost();
      } else if (gesture.kind === 'pen') {
        const last = gesture.points[gesture.points.length - 1];
        if (Math.hypot(p[0] - last[0], p[1] - last[1]) >= 2) {
          gesture.points.push([round1(clamp(p[0], 0, data().width)), round1(clamp(p[1], 0, data().height))]);
          gesture.live.setAttribute('d', strokePath(gesture.points));
        }
      } else if (gesture.kind === 'eraser') {
        erase(p);
      }
    });
    function endGesture(ev, cancel) {
      if (!gesture) return;
      const g = gesture;
      gesture = null;
      ui.target = null;
      const p = ev ? toUnits(ev) : null;
      if (cancel) {
        if ((g.kind === 'move' && g.moved) || (g.kind === 'eraser' && g.erased)) { Object.assign(block.data, JSON.parse(g.before)); host.changed(); }
        render();
        return;
      }
      if (g.kind === 'move') {
        if (g.moved) { pushHistory(g.before); host.changed(); }
        render();
        select({ kind: 'node', id: g.id }, true);
      } else if (g.kind === 'eraser') {
        if (g.erased) { pushHistory(g.before); host.changed(); }
        render();
      } else if (g.kind === 'pen') {
        g.live.remove();
        const pts = simplify(g.points, 0.75).map((q) => [round1(q[0]), round1(q[1])]);
        commit(() => { data().strokes.push({ color, width: 2, points: pts }); });
      } else if (g.kind === 'box') {
        const [x0, y0] = g.p0;
        const x1 = snap(p[0]);
        const y1 = snap(p[1]);
        let n;
        const before = snapshot();
        if (Math.abs(x1 - x0) < 20 && Math.abs(y1 - y0) < 20) n = addNode(g.p0[0] - 60, g.p0[1] - 28, 120, 56);
        else n = addNode(Math.min(x0, x1), Math.min(y0, y1), Math.max(60, Math.abs(x1 - x0)), Math.max(36, Math.abs(y1 - y0)));
        pushHistory(before);
        host.changed();
        render();
        select({ kind: 'node', id: n.id });
        editLabel('node', n.id, true);
      } else if (g.kind === 'label') {
        const before = snapshot();
        const n = addNode(g.p0[0], g.p0[1] - 10, 80, 22, 'plain');
        pushHistory(before);
        render();
        select({ kind: 'node', id: n.id });
        editLabel('node', n.id, true);
      } else if (g.kind === 'arrow') {
        const before = snapshot();
        const to = nodeAt(p);
        const d = data();
        if (to && to.id === g.from) { render(); return; }
        if (to) {
          const exists = d.edges.find((e) => e.from === g.from && e.to === to.id);
          if (exists) { render(); select({ kind: 'edge', id: exists.id }); return; }
          const e = { id: newId('e', d.edges), from: g.from, to: to.id, label: '' };
          d.edges.push(e);
          pushHistory(before);
          host.changed();
          render();
          select({ kind: 'edge', id: e.id });
          editLabel('edge', e.id, true);
        } else {
          // An arrow to empty space makes a new box there, so that every edge joins two boxes.
          const n = addNode(p[0] - 60, p[1] - 28, 120, 56);
          d.edges.push({ id: newId('e', d.edges), from: g.from, to: n.id, label: '' });
          pushHistory(before);
          host.changed();
          render();
          select({ kind: 'node', id: n.id });
          editLabel('node', n.id, true);
        }
      }
    }
    svg.addEventListener('pointerup', (ev) => endGesture(ev, false));
    svg.addEventListener('pointercancel', (ev) => endGesture(ev, true));
    svg.addEventListener('dblclick', (ev) => {
      if (tool !== 'select') return;
      const p = toUnits(ev);
      const n = nodeAt(p);
      if (n) { editLabel('node', n.id, false); return; }
      const e = edgeAt(p, 6);
      if (e) editLabel('edge', e.id, false);
    });
    svg.addEventListener('focusin', (ev) => {
      const g = ev.target.closest && ev.target.closest('[data-node]');
      if (g && !(ui.sel && ui.sel.kind === 'node' && ui.sel.id === g.dataset.node)) select({ kind: 'node', id: g.dataset.node });
    });
    function drawDraft() {
      let d = svg.querySelector('.av-nb-draft');
      if (!d) { d = s('g', { class: 'av-nb-draft' }, [s('rect', {})]); svg.appendChild(d); }
      const [x0, y0] = gesture.p0;
      const x1 = snap(gesture.p1[0]);
      const y1 = snap(gesture.p1[1]);
      setAttrs(d.firstChild, { x: Math.min(x0, x1), y: Math.min(y0, y1), width: Math.abs(x1 - x0), height: Math.abs(y1 - y0), rx: 6 });
    }
    function drawGhost() {
      render();
      const from = findNode(gesture.from);
      const c = center(from);
      const t = ui.target ? findNode(ui.target) : null;
      let d;
      if (t) d = edgeGeometry(from, t).d;
      else d = 'M' + r(c[0]) + ' ' + r(c[1]) + ' L' + r(gesture.p1[0]) + ' ' + r(gesture.p1[1]);
      svg.appendChild(s('g', { class: 'av-nb-ghost' }, [
        s('path', { d, 'marker-end': 'url(#' + prefix + 'ahs)' }),
        s('circle', { cx: r(c[0]), cy: r(c[1]), r: 3 })
      ]));
    }
    function erase(p) {
      const d = data();
      const tol = 6;
      let hit = false;
      const keep = d.strokes.filter((st) => polyDist(p, st.points) > tol + st.width / 2);
      if (keep.length !== d.strokes.length) { d.strokes = keep; hit = true; }
      const n = nodeAt(p);
      if (n) { removeNode(n.id); hit = true; } else {
        const e = edgeAt(p, tol);
        if (e) { d.edges = d.edges.filter((x) => x !== e); hit = true; }
      }
      if (hit) { gesture.erased = true; render(); }
    }

    // ---------- Keyboard (the block is active) ----------
    function onKey(ev) {
      if (editor) return false;
      const mod = ev.ctrlKey || ev.metaKey;
      const k = ev.key;
      if (mod && (k === 'z' || k === 'Z')) { if (ev.shiftKey) redo(); else undo(); return true; }
      if (mod && (k === 'y' || k === 'Y')) { redo(); return true; }
      if (mod || ev.altKey) return false;
      if (k === 'Escape') {
        if (!popover.hidden) { togglePopover(false); return true; }
        if (gesture) { endGesture(null, true); return true; }
        if (ui.sel) { select(null); wrap.focus({ preventScroll: true }); return true; }
        if (expanded) { setExpanded(false); return true; }
        return false;
      }
      const toolKey = { v: 'select', b: 'box', a: 'arrow', t: 'label', d: 'pen', e: 'eraser' }[k.toLowerCase()];
      if (toolKey && k.length === 1) { setTool(toolKey); return true; }
      if (/^[1-6]$/.test(k)) { setColor(COLORS[Number(k) - 1]); return true; }
      if (!ui.sel) return false;
      const sel = ui.sel;
      if (k === 'Enter') { editLabel(sel.kind, sel.id, false); return true; }
      if (k === 'Delete' || k === 'Backspace') {
        commit(() => {
          if (sel.kind === 'node') removeNode(sel.id);
          else data().edges = data().edges.filter((e) => e.id !== sel.id);
        });
        ui.sel = null;
        render();
        wrap.focus({ preventScroll: true });
        return true;
      }
      const dirs = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
      if (dirs && sel.kind === 'node') {
        const n = findNode(sel.id);
        const step = ev.shiftKey ? 1 : GRID;
        commit(() => {
          n.x = clamp(n.x + dirs[0] * step, 0, Math.max(0, data().width - n.w));
          n.y = clamp(n.y + dirs[1] * step, 0, Math.max(0, data().height - n.h));
        });
        select(sel, true);
        return true;
      }
      return false;
    }

    setTool('select');
    setColor('ink');
    render();
    return {
      el: wrap,
      block,
      onKey,
      busy: () => !!(editor || gesture),
      // The block lost focus: back to Select, no selection, editor closed.
      deactivate() {
        if (expanded) return;
        closeEditor(true);
        if (gesture) endGesture(null, true);
        togglePopover(false);
        ui.sel = null;
        setTool('select');
        render();
      },
      setTool,
      isExpanded: () => expanded,
      refresh: render
    };
  }

  // ---------- The notebook in a phase page ----------
  // options: {app, phase, engine, texts, api (served mode or null), study, phaseNumber}
  function mount(options) {
    const phase = options.phase;
    const engine = options.engine;
    const T = Object.assign({}, roText(phase.language), options.texts || {});
    const api = options.api || null;
    const served = !!api;
    const app = options.app;
    const notesKey = 'visual-learning:notes:' + phase.id;
    const openKey = 'visual-learning:notebook-open:' + phase.id;
    const scenes = phase.scenes || [];
    let titles = null;
    const sceneTitle = (i) => { if (!titles) titles = engine && engine.sceneTitles ? engine.sceneTitles() : scenes.map((c) => c.title); return titles[i] || ''; };
    const ctx = {
      T,
      sceneIndex: (id) => scenes.findIndex((c) => c.id === id),
      sceneTitle,
      currentScene: () => { const st = engine ? engine.state() : null; return st && scenes[st.scene] ? scenes[st.scene].id : null; }
    };

    // ---------- Data ----------
    function readLocal() {
      try { return JSON.parse(localStorage.getItem(notesKey) || 'null'); } catch (e) { return null; }
    }
    let note = cleanNote(readLocal(), options.study, options.phaseNumber);
    let activeId = null;
    let editing = null; // {id, kind}
    // The undo row: {kind: 'delete', block, index, timer} or {kind: 'import', ids, index, timer}.
    let deleted = null;
    const editors = {}; // canvas editors by block id

    // ---------- Frame ----------
    const shell = h('div', { class: 'av-shell' });
    app.parentNode.insertBefore(shell, app);
    shell.appendChild(app);
    const aside = h('aside', { class: 'av-nb', 'data-open': 'false', 'aria-label': T.notebook });
    const railCount = h('span', { class: 'av-nb-rail-count' });
    const rail = h('button', { class: 'av-nb-rail', type: 'button', 'aria-expanded': 'false', 'aria-controls': 'av-nb-panel', 'aria-keyshortcuts': 'N', title: T.notebook_open + ' (N)', onclick: () => setOpen(true) }, [
      icon('notebook'), h('span', { class: 'av-nb-rail-label', text: T.notebook }), railCount, h('span', { class: 'av-kbd', 'aria-hidden': 'true', text: 'N' })
    ]);
    const status = h('span', { class: 'av-nb-status' + (served ? '' : ' av-nb-status-file'), role: 'status', 'aria-live': 'polite' });
    const closeBt = h('button', { class: 'av-nb-icon-bt av-nb-close', type: 'button', 'aria-label': T.notebook_close, 'aria-keyshortcuts': 'Escape', title: T.notebook_close + ' (Esc)', onclick: () => setOpen(false) }, [icon('panel-close')]);
    const body = h('div', { class: 'av-nb-body' });
    const list = h('ol', { class: 'av-nb-blocks' });
    const empty = h('div', { class: 'av-nb-empty' });
    body.appendChild(empty);
    body.appendChild(list);
    const addBts = [
      ['text', 'text', T.add_text], ['math', 'sigma', T.add_math], ['canvas', 'canvas', T.add_canvas]
    ].map(([type, ic, label]) => h('button', { class: 'av-bt av-bt-light', type: 'button', 'data-add': type, onclick: () => addBlock(type) }, [icon(ic), label]));
    const foot = h('footer', { class: 'av-nb-foot' });
    let fileInput = null;
    let fileError = null;
    if (!served) {
      fileInput = h('input', { type: 'file', accept: 'application/json,.json', tabindex: '-1', 'aria-hidden': 'true' });
      fileInput.addEventListener('change', importNotes);
      fileError = h('span', { class: 'av-nb-file-error', role: 'alert', hidden: true });
      foot.appendChild(h('div', { class: 'av-nb-file' }, [
        h('button', { class: 'av-nb-link', type: 'button', 'data-file': 'export', onclick: exportNotes }, [icon('download'), T.export_notes]),
        h('button', { class: 'av-nb-link', type: 'button', 'data-file': 'import', onclick: () => fileInput.click() }, [icon('upload'), T.import_notes]),
        fileInput, fileError
      ]));
    }
    foot.appendChild(h('div', { class: 'av-nb-add', role: 'group', 'aria-label': T.new_block }, addBts));
    const panel = h('div', { class: 'av-nb-panel', id: 'av-nb-panel', role: 'region', 'aria-label': T.notebook }, [
      h('header', { class: 'av-nb-head' }, [h('div', { class: 'av-nb-title' }, [h('strong', { text: T.notebook }), status]), closeBt]),
      body, foot
    ]);
    aside.appendChild(rail);
    aside.appendChild(panel);
    shell.appendChild(aside);
    const scrim = h('div', { class: 'av-nb-scrim', hidden: true, onclick: () => setOpen(false) });
    shell.appendChild(scrim);

    // Top bar button (shown below 1280 px, C8), before "Sources".
    const toggleCount = h('span', { class: 'av-nb-toggle-count' });
    const toggle = h('button', { class: 'av-bt av-bt-light av-nb-toggle', type: 'button', 'aria-controls': 'av-nb-panel', 'aria-expanded': 'false', 'aria-keyshortcuts': 'N', title: T.notebook + ' (N)', onclick: () => setOpen(aside.dataset.open !== 'true') },
      [icon('notebook'), h('span', { class: 'av-label', text: T.notebook }), toggleCount]);
    const top = app.querySelector('.av-top');
    if (top) {
      const last = top.querySelector(':scope > .av-bt:last-child');
      top.insertBefore(toggle, last || null);
    }

    // ---------- Open and closed ----------
    const docked = () => root.matchMedia('(min-width: 1280px)').matches;
    const narrow = () => root.matchMedia('(max-width: 640px)').matches;
    function setOpen(open, noFocus) {
      const was = aside.dataset.open === 'true';
      aside.dataset.open = String(open);
      rail.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-expanded', String(open));
      scrim.hidden = !(open && narrow());
      try { localStorage.setItem(openKey, open ? '1' : '0'); } catch (e) { /* ignore */ }
      if (was !== open) root.dispatchEvent(new Event('resize'));
      if (noFocus) return;
      if (open) {
        const target = (activeId && list.querySelector('[data-id="' + CSS.escape(activeId) + '"] .av-nb-focus')) || (note.blocks.length ? list.querySelector('.av-nb-block:last-child .av-nb-focus') : addBts[0]);
        if (target) target.focus({ preventScroll: false });
      } else {
        Object.keys(editors).forEach((id) => editors[id].deactivate());
        const back = docked() ? rail : toggle;
        if (aside.contains(document.activeElement) || document.activeElement === document.body) back.focus({ preventScroll: true });
      }
    }
    root.matchMedia('(max-width: 640px)').addEventListener('change', () => { scrim.hidden = !(aside.dataset.open === 'true' && narrow()); });

    // ---------- Save (NOTEBOOK.md section 5, DESIGN.md 4.3) ----------
    let saveTimer = null;
    let savingSince = 0;
    let statusTimer = null;
    let lastFailed = false;
    function setStatus(state) {
      clearTimeout(statusTimer);
      const show = () => {
        status.dataset.save = state;
        status.replaceChildren();
        if (state === 'saved') status.append(icon('check'), T.saved);
        else if (state === 'saving') status.append(h('span', { class: 'av-nb-dot', 'aria-hidden': 'true' }), T.saving);
        else {
          status.append(h('span', { class: 'av-nb-dot', 'aria-hidden': 'true' }), T.saved_local);
          if (served) status.append(' · ', h('button', { class: 'av-nb-retry', type: 'button', text: T.retry, onclick: () => { scheduleSave(0); } }));
        }
      };
      if (state === 'saving') { savingSince = Date.now(); show(); return; }
      const wait = Math.max(0, MIN_SAVING - (Date.now() - savingSince));
      if (wait) statusTimer = setTimeout(show, wait); else show();
    }
    function writeLocal() {
      try { localStorage.setItem(notesKey, JSON.stringify(note)); return true; } catch (e) { return false; }
    }
    function changed() {
      note.updated_at = now();
      writeLocal();
      updateCounts();
      scheduleSave(SAVE_DELAY);
    }
    function scheduleSave(delay) {
      clearTimeout(saveTimer);
      if (status.dataset.save !== 'saving') setStatus('saving');
      saveTimer = setTimeout(flush, delay);
    }
    function flush() {
      clearTimeout(saveTimer);
      saveTimer = null;
      writeLocal();
      if (!served) { setStatus('saved_local'); return Promise.resolve(); }
      const body = JSON.parse(JSON.stringify(note));
      return api.put('notes', body).then(() => { lastFailed = false; setStatus('saved'); })
        .catch(() => { lastFailed = true; setStatus('saved_local'); });
    }
    root.addEventListener('pagehide', () => {
      if (!saveTimer && !lastFailed) return;
      writeLocal();
      if (served) api.put('notes', note, true).catch(() => null);
    });
    function blockChanged(b) { b.updated_at = now(); dropUndoRow(); changed(); }

    // ---------- Blocks ----------
    function findBlock(id) { return note.blocks.find((b) => b.id === id); }
    function indexOf(id) { return note.blocks.findIndex((b) => b.id === id); }
    function updateCounts() {
      const n = String(note.blocks.length);
      railCount.textContent = n;
      railCount.setAttribute('aria-label', n + ' ' + T.blocks);
      toggleCount.textContent = n;
      toggleCount.setAttribute('aria-label', n + ' ' + T.blocks);
    }
    function renderEmpty() {
      empty.replaceChildren();
      empty.hidden = note.blocks.length > 0 || !!deleted;
      if (empty.hidden) return;
      const art = s('svg', { class: 'av-nb-empty-art', viewBox: '0 0 300 120', 'aria-hidden': 'true' });
      art.innerHTML = '<g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><rect x="16" y="22" width="92" height="44" rx="6" stroke-dasharray="5 5"/><rect x="190" y="54" width="92" height="44" rx="6" stroke-dasharray="5 5"/><path d="M108 44 C 150 44, 150 76, 186 76" stroke-dasharray="5 5"/><path d="M180 70l7 6-7 6"/><path d="M26 92 C 40 84, 54 100, 68 92 C 82 84, 96 100, 110 92"/></g>';
      empty.append(art, h('h2', { text: T.notebook_empty }), h('p', { text: T.notebook_empty_hint }),
        h('div', { class: 'av-nb-empty-keys' }, [
          h('span', {}, [h('span', { class: 'av-kbd', text: 'N' }), ' ' + T.notebook_key_toggle]),
          h('span', {}, [h('span', { class: 'av-kbd', text: 'Esc' }), ' ' + T.notebook_key_back])
        ]));
    }
    function renderAll() {
      Object.keys(editors).forEach((id) => { if (findBlock(id) !== editors[id].block) delete editors[id]; });
      list.replaceChildren();
      note.blocks.forEach((b, i) => {
        if (deleted && deleted.index === i) list.appendChild(undoRow());
        list.appendChild(renderBlock(b));
      });
      if (deleted && deleted.index >= note.blocks.length) list.appendChild(undoRow());
      renderEmpty();
      updateCounts();
    }
    function undoRow() {
      return h('li', { class: 'av-nb-block', 'data-type': 'deleted' }, [
        h('div', { class: 'av-nb-undo-row', role: 'status' }, [h('span', { text: deleted && deleted.kind === 'import' ? T.notes_imported : T.block_deleted }),
          h('button', { class: 'av-nb-retry', type: 'button', text: T.undo, onclick: undoDelete })])
      ]);
    }
    function actionBt(ic, label, fn, disabled) {
      return h('button', { class: 'av-nb-icon-bt', type: 'button', 'aria-label': label, title: label, disabled: !!disabled, onclick: fn }, [icon(ic)]);
    }
    function renderBlock(b) {
      const i = indexOf(b.id);
      const li = h('li', { class: 'av-nb-block' + (b.id === activeId ? ' av-nb-active' : ''), 'data-type': b.type, 'data-id': b.id });
      const meta = h('div', { class: 'av-nb-meta' }, [
        sceneChip(b, ctx),
        h('div', { class: 'av-nb-actions' }, [
          actionBt('up', T.move_up, () => moveBlock(b.id, -1), i === 0),
          actionBt('down', T.move_down, () => moveBlock(b.id, 1), i === note.blocks.length - 1),
          actionBt('trash', T.delete_block, () => deleteBlock(b.id))
        ])
      ]);
      li.appendChild(meta);
      const isEditing = editing && editing.id === b.id;
      if (b.type === 'text') li.appendChild(isEditing ? textEditor(b) : textView(b));
      else if (b.type === 'math') li.appendChild(isEditing ? mathEditor(b) : mathView(b));
      else li.appendChild(canvasView(b));
      li.addEventListener('focusin', () => setActive(b.id));
      li.addEventListener('focusout', (ev) => {
        if (li.contains(ev.relatedTarget)) return;
        // Wait one turn: an element that is replaced inside the block gives no relatedTarget.
        setTimeout(() => {
          if (li.isConnected && li.contains(document.activeElement)) return;
          if (editors[b.id] && !editors[b.id].isExpanded()) {
            editors[b.id].deactivate();
            dropEmptyCanvas(b.id);
          }
        }, 0);
      });
      return li;
    }
    function setActive(id) {
      if (activeId === id) return;
      activeId = id;
      list.querySelectorAll('.av-nb-block').forEach((x) => x.classList.toggle('av-nb-active', x.dataset.id === id));
    }
    function textView(b) {
      const div = h('div', { class: 'av-nb-text av-nb-focus', tabindex: '0', role: 'button', 'aria-label': T.add_text + ': ' + b.data.text.slice(0, 80) });
      renderMarkdown(b.data.text, div);
      div.addEventListener('click', (ev) => { if (ev.target.closest('a')) return; startEdit(b.id); });
      return div;
    }
    function autosize(ta) {
      if (root.CSS && CSS.supports && CSS.supports('field-sizing', 'content')) return;
      ta.style.height = 'auto';
      ta.style.height = ta.scrollHeight + 2 + 'px';
    }
    function textEditor(b) {
      const ta = h('textarea', { class: 'av-nb-input av-nb-focus', rows: '3', maxlength: String(LIMIT.text), 'aria-label': T.add_text });
      ta.value = b.data.text;
      ta.addEventListener('input', () => { b.data.text = ta.value; autosize(ta); blockChanged(b); });
      ta.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); stopEdit(true); } });
      ta.addEventListener('blur', () => setTimeout(() => { if (editing && editing.id === b.id && !ta.isConnected) return; if (editing && editing.id === b.id && document.activeElement !== ta) stopEdit(false); }, 0));
      const help = h('p', { class: 'av-nb-help' }, [
        h('code', { text: '**' + T.help_bold + '**' }), h('code', { text: '*' + T.help_italic + '*' }),
        h('code', { text: '`' + T.help_code + '`' }), h('code', { text: '- ' + T.help_list }), h('code', { text: '$x^2$' })
      ]);
      const wrap = h('div', { class: 'av-nb-text-edit' }, [ta, help]);
      setTimeout(() => autosize(ta), 0);
      return wrap;
    }
    function mathView(b) {
      const m = renderMath(b.data.latex, true);
      let div;
      if (m.ok) div = h('div', { class: 'av-nb-math av-nb-focus', tabindex: '0', role: 'button', 'aria-label': T.add_math + ': ' + b.data.latex }, [m.node]);
      else div = h('div', { class: 'av-nb-fallback av-nb-focus', tabindex: '0', role: 'button', title: T.math_error, 'aria-label': T.math_error + ' ' + b.data.latex, text: b.data.latex });
      div.addEventListener('click', () => startEdit(b.id));
      return div;
    }
    function mathEditor(b) {
      const preview = h('div', { class: 'av-nb-math', 'aria-hidden': 'true' });
      const ta = h('textarea', { class: 'av-nb-input av-nb-math-source av-nb-focus', rows: '2', spellcheck: 'false', maxlength: String(LIMIT.latex), 'aria-label': T.math_source });
      ta.value = b.data.latex;
      const msg = h('p', { class: 'av-nb-error-msg', id: 'av-nb-err-' + b.id, hidden: true });
      const box = h('div', { class: 'av-nb-math-edit' }, [preview, ta, msg]);
      function update() {
        preview.replaceChildren();
        const src = ta.value;
        if (!src.trim()) { box.classList.remove('av-nb-math-error'); msg.hidden = true; ta.removeAttribute('aria-invalid'); return; }
        const m = renderMath(src, true);
        if (m.ok) {
          preview.appendChild(m.node);
          box.classList.remove('av-nb-math-error');
          msg.hidden = true;
          ta.removeAttribute('aria-invalid');
          ta.removeAttribute('aria-describedby');
        } else {
          box.classList.add('av-nb-math-error');
          msg.hidden = false;
          msg.replaceChildren(icon('alert'), h('span', {}, [T.math_error, h('br'), h('code', { text: m.message })]));
          ta.setAttribute('aria-invalid', 'true');
          ta.setAttribute('aria-describedby', msg.id);
        }
      }
      ta.addEventListener('input', () => { b.data.latex = ta.value; update(); autosize(ta); blockChanged(b); });
      ta.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); stopEdit(true); } });
      ta.addEventListener('blur', () => setTimeout(() => { if (editing && editing.id === b.id && document.activeElement !== ta) stopEdit(false); }, 0));
      update();
      setTimeout(() => autosize(ta), 0);
      return box;
    }
    function canvasView(b) {
      let ed = editors[b.id];
      // A note loaded from the server or a file has new block objects: the editor must hold the current one.
      if (ed && ed.block !== b) ed = null;
      if (!ed) {
        ed = CanvasEditor(b, { T, changed: () => blockChanged(b) });
        editors[b.id] = ed;
        ed.el.classList.add('av-nb-focus');
        ed.el.addEventListener('keydown', (ev) => {
          if (ev.target.closest('.av-nb-colors')) { if (ev.key === 'Escape') { ev.stopPropagation(); ed.onKey(ev); } return; }
          if (ev.target.closest('.av-nb-tools') && (ev.key === 'Enter' || ev.key === ' ')) return;
          if (ed.onKey(ev)) { ev.preventDefault(); ev.stopPropagation(); }
        });
      } else {
        ed.refresh();
      }
      return ed.el;
    }
    function startEdit(id) {
      const b = findBlock(id);
      if (!b || b.type === 'canvas') return;
      editing = { id };
      activeId = id;
      rerender(id);
      const ta = list.querySelector('[data-id="' + CSS.escape(id) + '"] textarea');
      if (ta) { ta.focus({ preventScroll: true }); ta.setSelectionRange(ta.value.length, ta.value.length); }
    }
    // A drawing with no box, arrow or stroke goes away with no undo row when the learner leaves it,
    // like an empty text or formula.
    function dropEmptyCanvas(id) {
      const b = findBlock(id);
      if (!b || b.type !== 'canvas' || b.data.nodes.length || b.data.edges.length || b.data.strokes.length) return;
      const li = list.querySelector('[data-id="' + CSS.escape(id) + '"]');
      if (li && li.contains(document.activeElement)) return;
      note.blocks.splice(indexOf(id), 1);
      delete editors[id];
      if (activeId === id) activeId = null;
      changed();
      renderAll();
    }
    // Leave edit mode. An empty text or formula goes away with no undo row.
    function stopEdit(keepFocus) {
      if (!editing) return;
      const id = editing.id;
      editing = null;
      const b = findBlock(id);
      if (!b) return;
      const isEmpty = b.type === 'text' ? !b.data.text.trim() : b.type === 'math' ? !b.data.latex.trim() : false;
      if (isEmpty) {
        note.blocks.splice(indexOf(id), 1);
        if (activeId === id) activeId = null;
        changed();
        renderAll();
        if (keepFocus) addBts[0].focus({ preventScroll: true });
        return;
      }
      rerender(id);
      if (keepFocus) focusBlock(id);
    }
    function rerender(id) {
      const old = list.querySelector('[data-id="' + CSS.escape(id) + '"]');
      const b = findBlock(id);
      if (!old || !b) { renderAll(); return; }
      old.replaceWith(renderBlock(b));
    }
    function focusBlock(id) {
      const el = list.querySelector('[data-id="' + CSS.escape(id) + '"] .av-nb-focus');
      if (el) { el.focus({ preventScroll: true }); el.closest('.av-nb-block').scrollIntoView({ block: 'nearest' }); }
    }
    function newBlock(type) {
      const st = engine ? engine.state() : null;
      const scene = st && scenes[st.scene] ? scenes[st.scene].id : null;
      const t = now();
      const b = { id: 'b-' + rand(), type, scene, created_at: t, updated_at: t, data: null };
      while (findBlock(b.id)) b.id = 'b-' + rand();
      if (type === 'text') b.data = { text: '' };
      else if (type === 'math') b.data = { latex: '' };
      else b.data = { width: NEW_CANVAS.width, height: NEW_CANVAS.height, nodes: [], edges: [], strokes: [] };
      return b;
    }
    function addBlock(type) {
      if (editing) stopEdit(false);
      const b = newBlock(type);
      const at = activeId && indexOf(activeId) >= 0 ? indexOf(activeId) + 1 : note.blocks.length;
      note.blocks.splice(at, 0, b);
      dropUndoRow(true);
      activeId = b.id;
      if (type === 'canvas') {
        renderAll();
        changed();
        const ed = editors[b.id];
        ed.setTool('box');
        focusBlock(b.id);
      } else {
        // An empty text or formula is saved only when the learner writes in it.
        editing = { id: b.id };
        renderAll();
        updateCounts();
        const ta = list.querySelector('[data-id="' + CSS.escape(b.id) + '"] textarea');
        if (ta) { ta.focus({ preventScroll: true }); ta.closest('.av-nb-block').scrollIntoView({ block: 'nearest' }); }
      }
    }
    function moveBlock(id, dir) {
      const i = indexOf(id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= note.blocks.length) return;
      const [b] = note.blocks.splice(i, 1);
      note.blocks.splice(j, 0, b);
      blockChanged(b);
      renderAll();
      focusBlock(id);
    }
    function deleteBlock(id) {
      const i = indexOf(id);
      if (i < 0) return;
      dropUndoRow(true);
      if (editing && editing.id === id) editing = null;
      const [b] = note.blocks.splice(i, 1);
      if (activeId === id) activeId = null;
      deleted = { kind: 'delete', block: b, index: i, timer: setTimeout(() => dropUndoRow(true), UNDO_ROW_MS) };
      changed();
      flush();
      renderAll();
      const row = list.querySelector('[data-type="deleted"] button');
      if (row) row.focus({ preventScroll: true });
    }
    function undoDelete() {
      if (!deleted) return;
      const d = deleted;
      clearTimeout(d.timer);
      deleted = null;
      if (d.kind === 'import') {
        note.blocks = note.blocks.filter((b) => d.ids.indexOf(b.id) < 0);
        if (d.ids.indexOf(activeId) >= 0) activeId = null;
        changed();
        flush();
        renderAll();
        const bt = foot.querySelector('[data-file="import"]');
        if (bt) bt.focus({ preventScroll: true });
        return;
      }
      note.blocks.splice(Math.min(d.index, note.blocks.length), 0, d.block);
      changed();
      flush();
      activeId = d.block.id;
      renderAll();
      focusBlock(d.block.id);
    }
    // The undo row goes after 8 s or at the next change.
    function dropUndoRow(render) {
      if (!deleted) return;
      clearTimeout(deleted.timer);
      deleted = null;
      if (render) {
        const row = list.querySelector('[data-type="deleted"]');
        if (row) row.remove();
        renderEmpty();
      } else {
        const row = list.querySelector('[data-type="deleted"]');
        if (row) row.remove();
      }
    }

    // ---------- Keyboard ----------
    // Keys of a focused block (not in edit): Enter edits, Alt+arrows move, Delete removes.
    list.addEventListener('keydown', (ev) => {
      const focusEl = ev.target.classList && ev.target.classList.contains('av-nb-focus') ? ev.target : null;
      if (!focusEl || focusEl.tagName === 'TEXTAREA') return;
      const li = focusEl.closest('.av-nb-block');
      const id = li && li.dataset.id;
      if (!id) return;
      if (ev.altKey && (ev.key === 'ArrowUp' || ev.key === 'ArrowDown')) { ev.preventDefault(); moveBlock(id, ev.key === 'ArrowUp' ? -1 : 1); return; }
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if (ev.key === 'Enter' && !focusEl.classList.contains('av-nb-canvas')) { ev.preventDefault(); startEdit(id); return; }
      if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); deleteBlock(id); }
    });
    aside.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Escape' || ev.defaultPrevented) return;
      ev.preventDefault();
      setOpen(false);
    });
    // N opens and closes, with the same exception as the engine keys.
    document.addEventListener('keydown', (ev) => {
      if (ev.altKey || ev.ctrlKey || ev.metaKey) return;
      const t = ev.target;
      const tag = t && t.tagName;
      const inField = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'CANVAS' || (t && t.isContentEditable);
      if (document.querySelector('dialog[open]')) return;
      if (ev.key === 'Escape' && aside.dataset.open === 'true' && !docked() && !aside.contains(t)) { setOpen(false); return; }
      if (inField || (t && t.closest && t.closest('.av-nb'))) return;
      if (ev.key === 'n' || ev.key === 'N') { ev.preventDefault(); setOpen(aside.dataset.open !== 'true'); }
    });

    // ---------- File mode: export and import ----------
    function fileName() {
      const study = note.study || String(phase.id).split('/')[0] || 'study';
      return 'notes-' + study + '-phase-' + (note.phase != null ? note.phase : 'x') + '.json';
    }
    function exportNotes() {
      const blob = new Blob([JSON.stringify(note, null, 1)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = h('a', { href: url, download: fileName() });
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    // Import adds the blocks of the file after the blocks of the page. It never replaces them.
    // A file of another study or phase needs a yes from the learner. The undo row takes the import back.
    function importNotes() {
      const f = fileInput.files && fileInput.files[0];
      fileInput.value = '';
      if (!f) return;
      f.text().then((txt) => {
        let raw;
        try { raw = JSON.parse(txt); } catch (e) { raw = null; }
        const incoming = raw && typeof raw === 'object' && Array.isArray(raw.blocks) ? cleanNote(raw).blocks : [];
        if (!incoming.length) { fileError.textContent = T.import_failed; fileError.hidden = false; return; }
        fileError.hidden = true;
        const otherStudy = note.study != null && typeof raw.study === 'string' && raw.study !== note.study;
        const otherPhase = note.phase != null && raw.phase != null && raw.phase !== note.phase;
        if (otherStudy || otherPhase) {
          const question = T.import_other_phase.replace('{study}', typeof raw.study === 'string' ? raw.study : '?').replace('{phase}', raw.phase != null ? String(raw.phase) : '?');
          if (!root.confirm(question)) return;
        }
        if (editing) stopEdit(false);
        dropUndoRow(true);
        const used = new Set(note.blocks.map((b) => b.id));
        incoming.forEach((b) => { b.id = uniqueId(b.id, 'b-', used); });
        const at = note.blocks.length;
        note.blocks = note.blocks.concat(incoming);
        activeId = null;
        deleted = { kind: 'import', ids: incoming.map((b) => b.id), index: at, timer: setTimeout(() => dropUndoRow(true), UNDO_ROW_MS) };
        changed();
        renderAll();
        const row = list.querySelector('[data-type="deleted"] button');
        if (row) row.focus({ preventScroll: true });
      });
    }

    // ---------- Start ----------
    renderAll();
    setStatus(served ? 'saved' : 'saved_local');
    let wasOpen = false;
    try { wasOpen = localStorage.getItem(openKey) === '1'; } catch (e) { /* ignore */ }
    setOpen(wasOpen, true);

    // Served mode: the server copy wins unless the local copy is newer (a write that failed before).
    if (served) {
      api.get('notes').then((remote) => {
        const r = cleanNote(remote, note.study, note.phase);
        const localTime = note.updated_at || '';
        const remoteTime = r.updated_at || '';
        if (editing || deleted) return;
        if (remoteTime >= localTime && (r.blocks.length || remoteTime)) {
          note = r;
          writeLocal();
          renderAll();
        } else if (localTime > remoteTime && note.blocks.length) {
          scheduleSave(0);
        }
      }).catch(() => { lastFailed = true; setStatus('saved_local'); });
    }

    return {
      sceneChanged() {
        list.querySelectorAll('.av-nb-block[data-id]').forEach((li) => {
          const b = findBlock(li.dataset.id);
          const old = li.querySelector('.av-nb-scene');
          const chip = b ? sceneChip(b, ctx) : null;
          if (old && chip) old.replaceWith(chip);
        });
      },
      open: () => setOpen(true),
      close: () => setOpen(false),
      note: () => note,
      flush
    };
  }

  root.Notebook = { mount, renderReadOnly, cleanNote, renderMarkdown };
})(window);
