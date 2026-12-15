/* Interactive video engine: one scene at a time, the learner controls the pace.
 * Knows nothing of the topic. Receives the phase (data) and builds the blocks with the registered components. */
(function (root) {
  'use strict';

  const components = {};
  function register(name, factory) { components[name] = factory; }

  function el(tag, attrs, children) {
    const e = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach((k) => {
        const v = attrs[k];
        if (v == null || v === false) return;
        if (k === 'class') e.className = v;
        else if (k === 'text') e.textContent = v;
        else if (k === 'html') e.innerHTML = v;
        else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
        else e.setAttribute(k, v === true ? '' : v);
      });
    }
    (children || []).forEach((c) => { if (c != null) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }

  // C11: one-stroke icons (24 grid), drawn inline so the page needs no sprite.
  const ICONS = {
    left: 'M19 12H5M11 6l-6 6 6 6',
    right: 'M5 12h14M13 6l6 6-6 6',
    replay: 'M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 9M4.5 4.5V9H9',
    pause: 'M9 6v12M15 6v12',
    play: 'M7.5 5.5v13l11-6.5z'
  };
  function icon(name) {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'av-svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('d', ICONS[name]);
    svg.appendChild(path);
    return svg;
  }

  const reducedMotion = () => root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Built-in interface text, picked by phase.language. phase.interface_text overrides single keys.
  const INTERFACE_TEXT = {
    'pt-BR': {
      previous: 'Anterior', next: 'Próxima', replay: 'Repetir', pause: 'Pausar', resume: 'Continuar',
      locked: 'Responda para seguir', scene: 'Cena', of: 'de', sources: 'Fontes', close: 'Fechar',
      correct: 'Certo.', wrong: 'Não foi dessa vez.', restart: 'Recomeçar a fase',
      copy: 'Copiar respostas', copied: 'Respostas copiadas. Cole na conversa.', copy_failed: 'Copie o texto abaixo e cole na conversa.',
      your_answer: 'sua resposta', options: 'Opções', scene_list: 'Cenas da fase', per: 'por',
      notebook: 'Caderno', notebook_open: 'Abrir o caderno', notebook_close: 'Fechar o caderno',
      add_text: 'Texto', add_math: 'Fórmula', add_canvas: 'Desenho', new_block: 'Novo bloco',
      delete_block: 'Apagar o bloco', move_up: 'Subir o bloco', move_down: 'Descer o bloco',
      block_deleted: 'Bloco apagado.', undo: 'Desfazer', redo: 'Refazer', retry: 'Tentar de novo',
      saving: 'Salvando…', saved: 'Salvo', saved_local: 'Salvo só neste dispositivo',
      export_notes: 'Exportar notas', import_notes: 'Importar notas', import_failed: 'Este arquivo não tem notas do caderno.',
      notes_imported: 'Notas importadas.', import_other_phase: 'Este arquivo é do estudo "{study}", fase {phase}. Esta página é de outra fase. Importar as notas mesmo assim?',
      tool_select: 'Selecionar', tool_box: 'Caixa', tool_arrow: 'Seta', tool_label: 'Texto solto', tool_pen: 'Caneta', tool_eraser: 'Borracha',
      canvas_tools: 'Ferramentas do desenho', expand: 'Ampliar', color: 'Cor',
      color_ink: 'Tinta', color_blue: 'Azul', color_orange: 'Laranja', color_green: 'Verde', color_violet: 'Violeta', color_gray: 'Cinza',
      notebook_empty: 'Nada escrito nesta fase ainda',
      notebook_empty_hint: 'Antes de responder, escreva o que você acha. O caderno guarda a cena em que você escreveu.',
      notebook_key_toggle: 'abre e fecha', notebook_key_back: 'volta para a cena',
      from_scene: 'Escrito na cena', this_scene: 'esta cena', blocks: 'blocos',
      math_error: 'Erro na fórmula. O texto fica salvo como está.', math_source: 'Fonte LaTeX',
      help_bold: 'negrito', help_italic: 'itálico', help_code: 'código', help_list: 'lista'
    },
    en: {
      previous: 'Previous', next: 'Next', replay: 'Replay', pause: 'Pause', resume: 'Resume',
      locked: 'Answer to continue', scene: 'Scene', of: 'of', sources: 'Sources', close: 'Close',
      correct: 'Correct.', wrong: 'Not this time.', restart: 'Restart the phase',
      copy: 'Copy answers', copied: 'Answers copied. Paste them in the chat.', copy_failed: 'Copy the text below and paste it in the chat.',
      your_answer: 'your answer', options: 'Options', scene_list: 'Scenes of the phase', per: 'per',
      notebook: 'Notebook', notebook_open: 'Open the notebook', notebook_close: 'Close the notebook',
      add_text: 'Text', add_math: 'Formula', add_canvas: 'Drawing', new_block: 'New block',
      delete_block: 'Delete the block', move_up: 'Move the block up', move_down: 'Move the block down',
      block_deleted: 'Block deleted.', undo: 'Undo', redo: 'Redo', retry: 'Try again',
      saving: 'Saving…', saved: 'Saved', saved_local: 'Saved on this device only',
      export_notes: 'Export notes', import_notes: 'Import notes', import_failed: 'This file has no notebook notes.',
      notes_imported: 'Notes imported.', import_other_phase: 'This file is from study "{study}", phase {phase}. This page is another phase. Import the notes anyway?',
      tool_select: 'Select', tool_box: 'Box', tool_arrow: 'Arrow', tool_label: 'Free text', tool_pen: 'Pen', tool_eraser: 'Eraser',
      canvas_tools: 'Drawing tools', expand: 'Expand', color: 'Color',
      color_ink: 'Ink', color_blue: 'Blue', color_orange: 'Orange', color_green: 'Green', color_violet: 'Violet', color_gray: 'Gray',
      notebook_empty: 'Nothing written in this phase yet',
      notebook_empty_hint: 'Before you answer, write what you think. The notebook keeps the scene where you wrote it.',
      notebook_key_toggle: 'opens and closes', notebook_key_back: 'goes back to the scene',
      from_scene: 'Written in scene', this_scene: 'this scene', blocks: 'blocks',
      math_error: 'Formula error. The text is saved as it is.', math_source: 'LaTeX source',
      help_bold: 'bold', help_italic: 'italic', help_code: 'code', help_list: 'list'
    }
  };
  function interfaceText(language) {
    if (INTERFACE_TEXT[language]) return INTERFACE_TEXT[language];
    const base = String(language || '').split('-')[0];
    const match = Object.keys(INTERFACE_TEXT).find((k) => k.split('-')[0] === base);
    return INTERFACE_TEXT[match || 'en'];
  }

  const STORAGE_PREFIX = 'visual-learning:';
  const LEGACY_PREFIX = 'aprender-visual:';
  // When the progress in localStorage last changed (ISO 8601). The state object keeps its shape,
  // so the date lives under its own key. Boot compares it with updated_at of the server copy.
  const UPDATED_PREFIX = 'visual-learning:progress-updated:';

  // Translates the state saved by the old Portuguese engine to the current shape.
  function fromLegacy(old) {
    const extras = {};
    Object.keys(old.extras || {}).forEach((sceneId) => {
      const o = old.extras[sceneId] || {};
      const n = {};
      Object.keys(o).forEach((k) => {
        const v = o[k];
        if (k === 'escolha' && v) n.choice = { label: v.rotulo, correct: v.certa, correct_was: v.certa_era };
        else if (k === 'texto') n.text = v;
        else if (k === 'colocados') n.placed = v;
        else if (k === 'passagens') n.passes = v;
        else if (k === 'passos') n.steps = v;
        else n[k] = v;
      });
      extras[sceneId] = n;
    });
    return { scene: old.cena | 0, answers: old.respostas || {}, extras };
  }

  // hooks (optional): onSave(state) after each save, onScene(index) after a scene is built,
  // onCopy(exportedAnswers) when the learner copies the answers.
  function start(phase, target, hooks) {
    hooks = hooks || {};
    const T = Object.assign({}, interfaceText(phase.language), phase.interface_text || {});
    const key = STORAGE_PREFIX + phase.id;
    const scope = root.Calc.createScope(phase);
    const formats = phase.formats || {};
    const fill = (txt, sc) => root.Calc.fill(txt, sc || scope, formats);

    // ---------- Saved state ----------
    let state = { scene: 0, answers: {}, extras: {} };
    let savedJson = null;
    // Writes the state and its date only when the state changed, so the date tells when the
    // learner last did something.
    const save = () => {
      const json = JSON.stringify(state);
      if (json !== savedJson) {
        savedJson = json;
        try {
          localStorage.setItem(key, json);
          localStorage.setItem(UPDATED_PREFIX + phase.id, new Date().toISOString());
        } catch (e) { /* ignore */ }
      }
      if (hooks.onSave) hooks.onSave(state);
    };
    try {
      const saved = JSON.parse(localStorage.getItem(key) || 'null');
      if (saved && typeof saved === 'object') {
        state = Object.assign(state, saved);
        savedJson = JSON.stringify(state);
      } else {
        // Once: progress saved by the old engine under the old prefix moves to the new key.
        const legacy = JSON.parse(localStorage.getItem(LEGACY_PREFIX + phase.id) || 'null');
        if (legacy && typeof legacy === 'object') { state = Object.assign(state, fromLegacy(legacy)); save(); }
      }
    } catch (e) { /* no localStorage: continue without saving */ }

    const scenes = phase.scenes;
    const locked = (i) => scenes[i].lock && !(scenes[i].id in state.answers);
    // Last scene the learner can open: the first locked scene without an answer.
    function reach() {
      for (let i = 0; i < scenes.length; i++) if (locked(i)) return i;
      return scenes.length - 1;
    }
    state.scene = Math.max(0, Math.min(state.scene | 0, reach()));

    // ---------- Page structure ----------
    target.innerHTML = '';
    target.classList.add('av-root');
    const progress = el('ol', { class: 'av-progress', 'aria-label': T.scene_list });
    const btSources = el('button', { class: 'av-bt av-bt-light', type: 'button', text: T.sources });
    const top = el('header', { class: 'av-top' }, [
      el('div', { class: 'av-brand' }, [
        el('span', { class: 'av-study', text: phase.study || '' }),
        el('span', { class: 'av-phase', text: phase.title })
      ]),
      progress,
      btSources
    ]);
    const stage = el('main', { class: 'av-stage', 'aria-live': 'polite' });
    const btPrev = el('button', { class: 'av-bt', type: 'button', 'aria-keyshortcuts': 'ArrowLeft' }, [el('span', { class: 'av-arrow', 'aria-hidden': 'true' }, [icon('left')]), el('span', { class: 'av-label', text: T.previous })]);
    const btReplay = el('button', { class: 'av-bt av-bt-light', type: 'button', 'aria-keyshortcuts': 'R' }, [el('span', { class: 'av-icon', 'aria-hidden': 'true' }, [icon('replay')]), el('span', { class: 'av-label', text: T.replay })]);
    const btPause = el('button', { class: 'av-bt av-bt-light', type: 'button', 'aria-keyshortcuts': 'P' });
    const btNext = el('button', { class: 'av-bt av-bt-strong', type: 'button', 'aria-keyshortcuts': 'ArrowRight Space' });
    const counter = el('span', { class: 'av-counter' });
    const footer = el('footer', { class: 'av-controls' }, [btPrev, el('div', { class: 'av-middle' }, [btReplay, btPause, counter]), btNext]);
    target.appendChild(top);
    target.appendChild(stage);
    target.appendChild(footer);

    // ---------- Export answers ----------
    // The learner copies the answers and pastes them in the chat. The skill saves them in answers/phase-N.json.
    function exportedAnswers() {
      return {
        phase: phase.id,
        copied_at: new Date().toISOString(),
        scenes: scenes.map((c) => ({
          id: c.id,
          title: fill(c.title),
          answer: state.answers[c.id],
          extras: state.extras[c.id]
        })).filter((c) => c.answer != null || c.extras)
      };
    }
    function copyAnswers() {
      const exported = exportedAnswers();
      if (hooks.onCopy) hooks.onCopy(exported);
      const text = JSON.stringify(exported, null, 1);
      const notice = (msg) => { counter.textContent = msg; };
      const manual = () => {
        dlg.innerHTML = '';
        dlg.appendChild(el('h2', { text: T.copy }));
        dlg.appendChild(el('p', { text: T.copy_failed }));
        const ta = el('textarea', { rows: 10, class: 'av-export' });
        ta.value = text;
        dlg.appendChild(ta);
        dlg.appendChild(el('div', { class: 'av-dialog-actions' }, [el('button', { class: 'av-bt', type: 'button', text: T.close, onclick: () => dlg.close() })]));
        dlg.showModal();
        ta.select();
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => notice(T.copied), manual);
      } else {
        manual();
      }
    }

    // Sources dialog
    const dlg = el('dialog', { class: 'av-dialog' });
    function buildSources() {
      dlg.innerHTML = '';
      const f = phase.sources || {};
      dlg.appendChild(el('h2', { text: f.title || T.sources }));
      (f.paragraphs || []).forEach((p) => dlg.appendChild(el('p', { text: fill(p) })));
      const ul = el('ul');
      (f.list || []).forEach((it) => ul.appendChild(el('li', {}, [
        it.url ? el('a', { href: it.url, target: '_blank', rel: 'noopener', text: it.title }) : el('span', { text: it.title }),
        it.note ? el('span', { class: 'av-source-note', text: ' ' + fill(it.note) }) : null
      ])));
      dlg.appendChild(ul);
      const close = el('button', { class: 'av-bt', type: 'button', text: T.close, onclick: () => dlg.close() });
      const reset = el('button', {
        class: 'av-bt av-bt-light', type: 'button', text: T.restart,
        onclick: () => { state = { scene: 0, answers: {}, extras: {} }; save(); dlg.close(); goTo(0); }
      });
      const copy = el('button', { class: 'av-bt av-bt-light', type: 'button', text: T.copy, onclick: () => { dlg.close(); copyAnswers(); } });
      dlg.appendChild(el('div', { class: 'av-dialog-actions' }, [reset, copy, close]));
    }
    target.appendChild(dlg);
    btSources.addEventListener('click', () => { buildSources(); dlg.showModal(); });

    // ---------- Animation clock (pause and replay) ----------
    let animations = [];
    let paused = false;
    let last = null;
    let rafId = null;
    function tick(now) {
      const dt = last == null ? 0 : Math.min(64, now - last);
      last = now;
      if (!paused) {
        animations.slice().forEach((a) => {
          if (a.delay > 0) { a.delay -= dt; if (a.delay > 0) return; }
          a.t += dt;
          const p = Math.min(1, a.t / a.dur);
          a.frame(a.ease ? easeInOut(p) : p, p);
          if (p >= 1) { animations.splice(animations.indexOf(a), 1); if (a.done) a.done(); }
        });
      }
      updatePause();
      rafId = animations.length ? requestAnimationFrame(tick) : null;
      if (!rafId) last = null;
    }
    function easeInOut(p) { return p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; }
    // op: {dur, delay, frame(p), done(), ease}
    function animate(op) {
      const a = { dur: Math.max(1, op.dur || 600), delay: op.delay || 0, t: 0, frame: op.frame || function () {}, done: op.done, ease: op.ease !== false };
      if (reducedMotion()) { a.frame(1, 1); if (a.done) a.done(); return { stop() {} }; }
      animations.push(a);
      if (!rafId) rafId = requestAnimationFrame(tick);
      return { stop() { const i = animations.indexOf(a); if (i >= 0) animations.splice(i, 1); } };
    }
    function stopAll() { animations = []; if (rafId) cancelAnimationFrame(rafId); rafId = null; last = null; }
    function updatePause() {
      const active = animations.length > 0;
      btPause.disabled = !active;
      btPause.innerHTML = '';
      btPause.appendChild(el('span', { class: 'av-icon', 'aria-hidden': 'true' }, [icon(paused ? 'play' : 'pause')]));
      btPause.appendChild(el('span', { class: 'av-label', text: paused ? T.resume : T.pause }));
      target.classList.toggle('av-paused', paused);
    }

    // ---------- Scene ----------
    let mounted = [];
    function unmount() {
      stopAll();
      mounted.forEach((m) => m && m.destroy && m.destroy());
      mounted = [];
    }

    function context(scene) {
      return {
        el, animate, fill, scope, formats, texts: T,
        reduced: reducedMotion(),
        color: (name) => 'var(--av-' + (name || 'ink') + ')',
        answer: () => state.answers[scene.id],
        setAnswer(value) {
          state.answers[scene.id] = value; save(); updateNavigation();
        },
        getExtra: (k) => (state.extras[scene.id] || {})[k],
        setExtra(k, v) { state.extras[scene.id] = state.extras[scene.id] || {}; state.extras[scene.id][k] = v; save(); },
        answerOf: (sceneId) => state.answers[sceneId]
      };
    }

    function buildScene(i) {
      unmount();
      paused = false;
      const scene = scenes[i];
      stage.innerHTML = '';
      const ctx = context(scene);
      const art = el('article', { class: 'av-scene av-scene-' + (scene.type || 'evidence'), 'data-scene': scene.id });
      const head = el('div', { class: 'av-head' }, [
        el('p', { class: 'av-kicker', text: (scene.label || '') }),
        el('h1', { class: 'av-title', text: fill(scene.title) }),
        scene.lead ? el('p', { class: 'av-lead', text: fill(scene.lead) }) : null
      ]);
      art.appendChild(head);
      const body = el('div', { class: 'av-body' });
      art.appendChild(body);
      (scene.blocks || []).forEach((b) => {
        const factory = components[b.type];
        const box = el('section', { class: 'av-block av-block-' + b.type, 'data-type': b.type });
        body.appendChild(box);
        if (!factory) { box.textContent = 'Missing component: ' + b.type; return; }
        mounted.push(factory(box, b, ctx));
      });
      if (scene.bridge) art.appendChild(el('p', { class: 'av-bridge' }, [el('span', { class: 'av-bridge-arrow', 'aria-hidden': 'true', text: '→' }), el('span', { text: fill(scene.bridge) })]));
      if (scene.note) art.appendChild(el('p', { class: 'av-note', text: fill(scene.note) }));
      stage.appendChild(art);
      updateNavigation();
      updatePause();
      if (hooks.onScene) hooks.onScene(i);
    }

    function goTo(i) {
      i = Math.max(0, Math.min(i, reach()));
      state.scene = i; save();
      buildScene(i);
      stage.focus({ preventScroll: true });
    }

    function updateNavigation() {
      const i = state.scene;
      const max = reach();
      btPrev.disabled = i === 0;
      const isLocked = locked(i);
      const isLast = i === scenes.length - 1;
      btNext.disabled = isLocked;
      btNext.innerHTML = '';
      btNext.appendChild(el('span', { class: 'av-label', text: isLocked ? T.locked : (isLast ? T.copy : T.next) }));
      if (!isLocked && !isLast) btNext.appendChild(el('span', { class: 'av-arrow', 'aria-hidden': 'true' }, [icon('right')]));
      counter.textContent = T.scene + ' ' + (i + 1) + ' ' + T.of + ' ' + scenes.length;
      progress.innerHTML = '';
      scenes.forEach((c, k) => {
        const segState = k === i ? 'current' : (k < i ? 'done' : (k <= max ? 'open' : 'closed'));
        const li = el('li', { class: 'av-seg av-seg-' + segState + (c.lock ? ' av-seg-prediction' : '') });
        const b = el('button', {
          type: 'button', title: (k + 1) + '. ' + fill(c.title),
          'aria-label': T.scene + ' ' + (k + 1) + ': ' + fill(c.title),
          'aria-current': k === i ? 'step' : null,
          disabled: k > max,
          onclick: () => goTo(k)
        });
        li.appendChild(b);
        progress.appendChild(li);
      });
    }

    btPrev.addEventListener('click', () => goTo(state.scene - 1));
    btNext.addEventListener('click', () => {
      if (locked(state.scene)) return;
      if (state.scene === scenes.length - 1) copyAnswers(); else goTo(state.scene + 1);
    });
    btReplay.addEventListener('click', () => buildScene(state.scene));
    btPause.addEventListener('click', () => { paused = !paused; updatePause(); });

    document.addEventListener('keydown', (ev) => {
      if (dlg.open) return;
      if (ev.altKey || ev.ctrlKey || ev.metaKey) return;
      const keyTarget = ev.target;
      const tag = keyTarget && keyTarget.tagName;
      const editing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'CANVAS' || (keyTarget && keyTarget.isContentEditable);
      if (editing) return;
      // The notebook and any drawing surface keep their keys (NOTEBOOK.md section 8, P9).
      // An SVG of the scene does not keep keys: only the notebook does (its drawing surface is inside .av-nb).
      if (keyTarget && keyTarget.closest && keyTarget.closest('.av-nb, .av-nb-overlay')) return;
      if (ev.key === 'ArrowRight' || (ev.key === ' ' && tag !== 'BUTTON' && tag !== 'A')) {
        ev.preventDefault();
        if (!locked(state.scene)) goTo(state.scene + 1);
        else stage.querySelector('.av-option:not([disabled])') && stage.querySelector('.av-option:not([disabled])').focus();
      } else if (ev.key === 'ArrowLeft') {
        ev.preventDefault(); goTo(state.scene - 1);
      } else if (ev.key === 'r' || ev.key === 'R') {
        buildScene(state.scene);
      } else if (ev.key === 'p' || ev.key === 'P') {
        paused = !paused; updatePause();
      }
    });

    stage.setAttribute('tabindex', '-1');
    buildScene(state.scene);
    return { goTo, state: () => state, answers: exportedAnswers, texts: T, sceneTitles: () => scenes.map((c) => fill(c.title)) };
  }

  // ---------- Boot: mode detection, server sync and the notebook ----------
  // Served mode: the page comes from scripts/serve.py (http). File mode: the page is a file (file://).
  // In file mode everything stays synchronous and local, as before.
  function servedPage(page) {
    const m = /\/studies\/([a-z0-9]+(?:-[a-z0-9]+)*)\/phase-(\d+)\/?$/.exec(root.location.pathname);
    if (m) return { study: m[1], phase: parseInt(m[2], 10) };
    return page && page.study ? { study: page.study, phase: page.phase } : null;
  }

  function serverApi(where) {
    const base = '/api/studies/' + encodeURIComponent(where.study);
    function request(method, path, body, keepalive) {
      return fetch(base + path, {
        method, keepalive: !!keepalive,
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined
      }).then((r) => {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.status === 204 ? null : r.json();
      });
    }
    return {
      mode: 'served', study: where.study, phase: where.phase,
      get: (kind) => request('GET', '/' + kind + '/' + where.phase),
      put: (kind, body, keepalive) => request('PUT', '/' + kind + '/' + where.phase, body, keepalive)
    };
  }

  function debounce(fn, ms) {
    let timer = null;
    let lastArgs = null;
    function run() { timer = null; const a = lastArgs; lastArgs = null; fn.apply(null, a); }
    const d = function () { lastArgs = arguments; clearTimeout(timer); timer = setTimeout(run, ms); };
    d.flush = () => { if (timer) { clearTimeout(timer); run(); } };
    return d;
  }

  function boot(phase, target, page) {
    page = page || {};
    const key = STORAGE_PREFIX + phase.id;
    let api = null;
    let notebook = null;
    const hooks = {
      onScene: (i) => { if (notebook) notebook.sceneChanged(i); }
    };

    function run() {
      const engine = start(phase, target, hooks);
      root.ENGINE = engine;
      if (root.Notebook) {
        notebook = root.Notebook.mount({
          app: target, phase, engine, texts: engine.texts, api,
          study: (api && api.study) || page.study || null,
          phaseNumber: (api && api.phase) || page.phase || null
        });
      }
      return engine;
    }

    // The JSON of the state that the server has, as far as this page knows. null: unknown.
    let lastSynced = null;
    function sendProgress(json, keepalive) {
      if (json === lastSynced) return Promise.resolve();
      const body = { version: 1, phase_id: phase.id, updated_at: new Date().toISOString(), state: JSON.parse(json) };
      return api.put('progress', body, keepalive).then(() => { lastSynced = json; }).catch(() => null);
    }
    function readLocalProgress() {
      try {
        const st = JSON.parse(localStorage.getItem(key) || 'null');
        return { state: st && typeof st === 'object' ? st : null, at: Date.parse(localStorage.getItem(UPDATED_PREFIX + phase.id) || '') };
      } catch (e) { return { state: null, at: NaN }; }
    }
    // The newer copy wins. The local copy wins only with a date later than the server copy (or when
    // the server has none), and then it goes back to the server. A local copy with no date (saved
    // before the date existed) loses to a server copy. Dates compare as times, not as text, because
    // the server writes whole seconds and the page writes milliseconds.
    function mergeProgress(p) {
      const local = readLocalProgress();
      const remote = p && p.state && typeof p.state === 'object' ? p.state : null;
      const remoteAt = remote ? Date.parse(p.updated_at || '') : NaN;
      const localWins = local.state && (!remote || (!isNaN(local.at) && (isNaN(remoteAt) || local.at > remoteAt)));
      if (localWins) {
        const json = JSON.stringify(local.state);
        if (remote && JSON.stringify(remote) === json) { lastSynced = json; return null; }
        return sendProgress(json, false);
      }
      if (remote) {
        const json = JSON.stringify(remote);
        try {
          localStorage.setItem(key, json);
          localStorage.setItem(UPDATED_PREFIX + phase.id, isNaN(remoteAt) ? new Date().toISOString() : new Date(remoteAt).toISOString());
        } catch (e) { /* ignore */ }
        lastSynced = json;
      }
      return null;
    }

    const where = /^https?:$/.test(root.location.protocol) ? servedPage(page) : null;
    if (!where || !root.fetch) return Promise.resolve(run());

    const ctrl = root.AbortController ? new AbortController() : null;
    const timer = setTimeout(() => ctrl && ctrl.abort(), 2000);
    return fetch('/api/health', { signal: ctrl ? ctrl.signal : undefined })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
      .then((health) => {
        clearTimeout(timer);
        if (!health || !health.ok) return null;
        api = serverApi(where);
        return api.get('progress').then(mergeProgress).catch(() => null);
      })
      .then(() => {
        if (api) {
          const push = debounce((json) => sendProgress(json, false), 800);
          // pagehide sends only a change made on this page that the server does not have yet.
          let startJson = null;
          let changedHere = false;
          hooks.onSave = (state) => {
            const json = JSON.stringify(state);
            if (startJson !== null && json !== startJson) changedHere = true;
            push(json);
          };
          hooks.onCopy = (answers) => { api.put('answers', answers).catch(() => null); };
          // Send the progress once more when the page goes, but only when the server does not have it yet.
          root.addEventListener('pagehide', () => {
            if (root.ENGINE && changedHere) sendProgress(JSON.stringify(root.ENGINE.state()), true);
          });
          const engine = run();
          startJson = JSON.stringify(engine.state());
          return engine;
        }
        return run();
      });
  }

  root.Engine = { start, boot, register, el, interfaceText };
})(window);
