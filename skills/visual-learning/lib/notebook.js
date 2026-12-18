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
  const NEW_CANVAS = { width: 320, height: 200 };
  const MAX_ELEMENTS = 5000;
  const DRAW_SAVE_DELAY = 300;
  const SAVE_DELAY = 800;
  const MIN_SAVING = 400;
  const UNDO_ROW_MS = 8000;
  const RO_MAX_SCALE = 1.25;

  // Texts the read-only view needs when it runs without the engine (dashboard).
  // The phase page gets the full table from the engine (lib/engine.js, INTERFACE_TEXT).
  const RO_TEXT = {
    'pt-BR': { scene: 'Cena', from_scene: 'Escrito na cena', this_scene: 'esta cena', add_canvas: 'Desenho', add_math: 'Fórmula', math_error: 'Erro na fórmula. O texto fica salvo como está.', drawing_unavailable: 'O desenho não carregou. Recarregue a página.' },
    en: { scene: 'Scene', from_scene: 'Written in scene', this_scene: 'this scene', add_canvas: 'Drawing', add_math: 'Formula', math_error: 'Formula error. The text is saved as it is.', drawing_unavailable: 'The drawing did not load. Reload the page.' }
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
    undo: '<path d="M9 5L4.5 9.5 9 14"/><path d="M4.5 9.5H14a5 5 0 0 1 0 10h-3"/>',
    expand: '<path d="M14 4.5h5.5V10M10 19.5H4.5V14M19.5 4.5L13.5 10.5M4.5 19.5l6-6"/>',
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
  const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);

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
  // Excalidraw elements: plain objects with a short id and a type. The rest is Excalidraw's own format.
  function cleanElements(list) {
    const ids = new Set();
    return list.filter((e) => e && typeof e === 'object' && !Array.isArray(e) && typeof e.id === 'string' && ID_RE.test(e.id) && !ids.has(e.id)
      && typeof e.type === 'string' && e.type.length <= 32 && !e.isDeleted && ids.add(e.id)).slice(0, MAX_ELEMENTS)
      .map((e) => JSON.parse(JSON.stringify(e)));
  }
  function cleanCanvas(d) {
    d = d && typeof d === 'object' ? d : {};
    if (Array.isArray(d.elements)) return { elements: cleanElements(d.elements) };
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

  // ---------- Drawing (Excalidraw, lib/vendor/excalidraw) ----------
  // A drawing block holds Excalidraw elements: data = {elements: [...]}. Notes written before
  // Excalidraw hold {width, height, nodes, edges, strokes}: they show and open as Excalidraw
  // elements, and they keep the old format until the learner changes them.
  // The bundle is large. The phase page keeps it as text in <script type="text/plain" id="vl-excalidraw">
  // and runs it only when a drawing must show. Without that tag (dashboard) it loads /assets/excalidraw.js.
  let xdPromise = null;
  function loadExcalidraw() {
    if (root.VLExcalidraw) return Promise.resolve(root.VLExcalidraw);
    if (xdPromise) return xdPromise;
    xdPromise = new Promise((resolve, reject) => {
      const done = () => (root.VLExcalidraw ? resolve(root.VLExcalidraw) : reject(new Error('Excalidraw did not load')));
      const inline = document.getElementById('vl-excalidraw');
      const sc = document.createElement('script');
      if (inline) { sc.textContent = inline.textContent; document.head.appendChild(sc); done(); return; }
      sc.src = root.VL_EXCALIDRAW_SRC || '/assets/excalidraw.js';
      sc.onload = done;
      sc.onerror = () => reject(new Error('Excalidraw did not load'));
      document.head.appendChild(sc);
    });
    xdPromise.catch(() => { xdPromise = null; });
    return xdPromise;
  }
  const isLegacy = (d) => !Array.isArray(d.elements);
  const liveElements = (d) => d.elements.filter((e) => !e.isDeleted);
  function drawingElements(xd, data) { return isLegacy(data) ? xd.fromLegacy(data) : liveElements(data); }
  function drawingEmpty(data) {
    return isLegacy(data) ? !(data.nodes.length || data.edges.length || data.strokes.length) : liveElements(data).length === 0;
  }
  // The words of a drawing, for its accessible name.
  function drawingNames(data) {
    if (isLegacy(data)) return data.nodes.map((n) => String(n.label || '').split('\n')[0]).filter(Boolean);
    return liveElements(data).filter((e) => e.type === 'text' && typeof e.text === 'string').map((e) => e.text.replace(/\s+/g, ' ').trim()).filter(Boolean);
  }
  function canvasSummary(data, word) {
    const names = drawingNames(data);
    return word + (names.length ? ': ' + names.join(', ') : '');
  }
  const darkMode = () => !!(root.matchMedia && root.matchMedia('(prefers-color-scheme: dark)').matches);
  // Puts an SVG of the drawing in frame. Text, never markup, on error.
  // maxScale: screen px per drawing unit at most.
  function drawPreview(frame, data, T, maxScale) {
    frame.setAttribute('aria-busy', 'true');
    return loadExcalidraw()
      .then((xd) => xd.toSvg(drawingElements(xd, data), { dark: darkMode() }))
      .then((svg) => {
        const w = parseFloat(svg.getAttribute('width'));
        svg.removeAttribute('width');
        svg.removeAttribute('height');
        svg.setAttribute('class', 'av-nb-svg');
        svg.setAttribute('aria-hidden', 'true');
        if (w > 0) svg.style.maxWidth = Math.round(w * (maxScale || 1)) + 'px';
        frame.replaceChildren(svg);
        frame.removeAttribute('aria-busy');
      })
      .catch(() => {
        frame.removeAttribute('aria-busy');
        frame.replaceChildren(h('p', { class: 'av-nb-xd-error', text: T.drawing_unavailable }));
      });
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
    const wrap = h('div', { class: 'av-nb-ro' });
    const list = h('ol', { class: 'av-nb-blocks' });
    clean.blocks.forEach((b) => {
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
        const frame = h('div', { class: 'av-nb-frame', role: 'img', 'aria-label': canvasSummary(b.data, T.add_canvas) });
        drawPreview(frame, b.data, T, scale);
        li.appendChild(h('div', { class: 'av-nb-canvas' }, [frame]));
      }
      list.appendChild(li);
    });
    wrap.appendChild(list);
    container.innerHTML = '';
    container.appendChild(wrap);
    return wrap;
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
    let drawing = null; // the open drawing: {id, overlay, ed, timer, dirty}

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
      pullDrawing();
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
    // In the panel a drawing is a preview. A click opens it in the editor over the page.
    function canvasView(b) {
      const frame = h('div', { class: 'av-nb-frame' });
      const bt = h('button', { class: 'av-nb-canvas av-nb-focus', type: 'button', title: T.drawing_open,
        'aria-label': T.drawing_open + '. ' + canvasSummary(b.data, T.add_canvas), onclick: () => openDrawing(b.id, false) },
      [frame, h('span', { class: 'av-nb-canvas-open', 'aria-hidden': 'true' }, [icon('expand')])]);
      drawPreview(frame, b.data, T, 1);
      return bt;
    }

    // ---------- Drawing editor (Excalidraw over the page) ----------
    // The page under the editor is inert. Escape closes the editor only when Excalidraw has nothing
    // to cancel (no selection, no text in edit, no menu). The note gets the elements 300 ms after
    // the last change, when the editor closes and at pagehide.
    function openDrawing(id, isNew) {
      const b = findBlock(id);
      if (!b || drawing) return;
      if (editing) stopEdit(false);
      setActive(id);
      const host = h('div', { class: 'av-nb-xd' });
      const doneBt = h('button', { class: 'av-bt av-bt-strong av-nb-xd-done', type: 'button', onclick: () => closeDrawing() }, [icon('check'), T.drawing_done]);
      const overlay = h('div', { class: 'av-nb-overlay', role: 'dialog', 'aria-modal': 'true', 'aria-label': T.add_canvas }, [
        h('div', { class: 'av-nb-xd-bar' }, [h('strong', { text: T.add_canvas }), h('span', { class: 'av-nb-xd-hint', text: T.drawing_hint }), doneBt]),
        host
      ]);
      // On the document: the focus can be on the body or in an Excalidraw dialog outside the overlay.
      const onKey = (ev) => {
        if (ev.key !== 'Escape' || !drawing || drawing.overlay !== overlay) return;
        const api = drawing.ed && drawing.ed.api();
        const st = api && api.getAppState();
        const busy = st && (st.editingTextElement || st.newElement || st.editingLinearElement || st.openMenu || st.openDialog || st.openPopup || st.contextMenu || st.openSidebar);
        if (busy) return;
        // Excalidraw keeps the selection on Escape. Here the first Escape clears it, and the next one closes.
        if (st && st.activeTool.type === 'selection' && Object.keys(st.selectedElementIds || {}).length) {
          ev.preventDefault();
          ev.stopPropagation();
          api.updateScene({ appState: { selectedElementIds: {}, selectedGroupIds: {} } });
          return;
        }
        if (st && st.activeTool.type !== 'selection') return;
        ev.preventDefault();
        ev.stopPropagation();
        closeDrawing();
      };
      document.addEventListener('keydown', onKey, true);
      drawing = { id, overlay, ed: null, timer: null, dirty: false, onKey };
      // For checks and debugging: the Excalidraw API of the open editor.
      overlay.excalidrawAPI = () => (drawing && drawing.overlay === overlay && drawing.ed ? drawing.ed.api() : null);
      document.body.appendChild(overlay);
      shell.inert = true;
      document.documentElement.classList.add('av-nb-xd-open');
      loadExcalidraw().then((xd) => {
        if (!drawing || drawing.overlay !== overlay) return;
        host.replaceChildren();
        drawing.ed = xd.mount(host, {
          elements: drawingElements(xd, b.data), dark: darkMode(), language: phase.language, startTool: isNew ? 'rectangle' : null,
          onChange: () => {
            if (!drawing || drawing.overlay !== overlay) return;
            drawing.dirty = true;
            clearTimeout(drawing.timer);
            drawing.timer = setTimeout(pullDrawing, DRAW_SAVE_DELAY);
          }
        });
      }).catch(() => {
        host.replaceChildren(h('p', { class: 'av-nb-xd-error', text: T.drawing_unavailable }));
        doneBt.focus();
      });
    }
    // Copies the elements of the open editor into its block.
    function pullDrawing() {
      if (!drawing || !drawing.ed) return;
      clearTimeout(drawing.timer);
      drawing.timer = null;
      if (!drawing.dirty) return;
      drawing.dirty = false;
      const b = findBlock(drawing.id);
      if (!b) return;
      b.data = { elements: drawing.ed.elements() };
      blockChanged(b);
    }
    // A drawing with nothing in it goes away with no undo row, like an empty text or formula.
    function closeDrawing() {
      if (!drawing) return;
      pullDrawing();
      const d = drawing;
      drawing = null;
      document.removeEventListener('keydown', d.onKey, true);
      if (d.ed) d.ed.unmount();
      d.overlay.remove();
      shell.inert = false;
      document.documentElement.classList.remove('av-nb-xd-open');
      const b = findBlock(d.id);
      if (b && drawingEmpty(b.data)) {
        note.blocks.splice(indexOf(d.id), 1);
        if (activeId === d.id) activeId = null;
        changed();
        renderAll();
        addBts[2].focus({ preventScroll: true });
        return;
      }
      rerender(d.id);
      focusBlock(d.id);
    }
    root.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
      if (drawing && drawing.ed) drawing.ed.setDark(darkMode());
      list.querySelectorAll('.av-nb-block[data-type="canvas"]').forEach((li) => { const b = findBlock(li.dataset.id); if (b) li.replaceWith(renderBlock(b)); });
    });
    function startEdit(id) {
      const b = findBlock(id);
      if (!b || b.type === 'canvas') return;
      editing = { id };
      activeId = id;
      rerender(id);
      const ta = list.querySelector('[data-id="' + CSS.escape(id) + '"] textarea');
      if (ta) { ta.focus({ preventScroll: true }); ta.setSelectionRange(ta.value.length, ta.value.length); }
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
      else b.data = { elements: [] };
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
        // Saved only when the learner draws something.
        renderAll();
        openDrawing(b.id, true);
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
      if (document.querySelector('dialog[open], .av-nb-overlay')) return;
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
        if (editing || deleted || drawing) return;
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
