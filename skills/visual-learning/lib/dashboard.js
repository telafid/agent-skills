/* Study dashboard (lib/dashboard.js). Served by scripts/serve.py at "/".
 * Reads the JSON API, renders the study list and the study view, and keeps the view in the
 * URL hash so a reload shows the same view:
 *   #/                     study list
 *   #/s/<study>            study view, the phase where the learner is
 *   #/s/<study>/<N>        study view, phase N selected
 * Notes render through window.Notebook.renderReadOnly when lib/notebook.js is loaded,
 * else through the small fallback renderer at the end of this file.
 * All learner and plan text goes into the DOM as text nodes, never as HTML.
 */
(function () {
  'use strict';

  // ---------- Interface text (DESIGN.md 6.4) ----------
  const TEXT = {
    'pt-BR': {
      brand: 'visual-learning', studies: 'Estudos', server: 'Servidor local',
      open_study: 'Abrir o estudo', open_phase_n: 'Abrir a fase {n}', open_phase: 'Abrir a fase',
      ready: 'pronta', planned: 'planejada',
      phases_ready_1: '{a} de {b} fases pronta', phases_ready: '{a} de {b} fases prontas',
      study_count_1: '{n} estudo', study_count: '{n} estudos',
      phase_done_on: 'Fase {n} terminada em {d}', phase_started_on: 'Fase {n} aberta em {d}',
      created_on: 'Criado em {d}', request: 'Pedido:',
      phases_label: 'Fases', phase_of: 'Fase {n} de {t}',
      scenes_reached: '{a} de {b} cenas', scene_reached: 'Chegou à cena {a}',
      reached_line: 'Chegou à cena {a} de {b}', last_visit: 'última visita em {d}',
      not_started: 'Ainda não começou. Abra a fase para começar.',
      predictions_right: '{a} de {b} previsões certas', predictions_n_1: '{n} previsão', predictions_n: '{n} previsões',
      last_time: 'Da última vez', scene_n: 'cena {n}', scene_cap: 'Cena {n}', phase_n: 'Fase {n}',
      guess_for_next: 'Seu palpite para a pergunta da fase {n}: {q}', guess_in_scene: 'Seu palpite na cena {n}: {q}',
      note_in_scene: 'Sua nota na cena {n}.', note_plain: 'Sua nota nesta fase.',
      answers: 'Respostas', correct_was: 'A certa era',
      errors: 'Erros registrados', why_not: 'Por que não:',
      error_recorded: 'Registrado como erro em {d}.',
      error_hidden: 'Registrado como erro em {d}. A fase {n} começa por ele. A explicação aparece aqui depois que você fizer a fase {n}.',
      errors_to_review_1: '{n} erro para rever', errors_to_review: '{n} erros para rever',
      errors_waiting: 'Erros que esta fase vai tratar',
      notes: 'Notas', notes_n_1: '{n} nota', notes_n: '{n} notas', blocks_n_1: '{n} bloco', blocks_n: '{n} blocos', no_notes_short: 'sem notas',
      no_notes: 'Sem notas nesta fase. Abra a fase e aperte {k} para escrever.',
      no_studies: 'Nenhum estudo ainda',
      no_studies_hint: 'Peça um estudo na conversa com o agente, por exemplo: {q}. O agente monta o plano e a primeira fase. O estudo aparece aqui.',
      no_studies_example: 'Quero aprender como funciona o KV cache',
      folder_empty: '{p} está vazia',
      new_study_hint: 'Para um estudo novo, peça na conversa: {q}', new_study_example: 'Quero aprender sobre …',
      next_not_built: 'A fase {n} ainda não foi montada. Peça na conversa.',
      not_built: 'Ainda não montada. Peça na conversa.',
      all_done: 'Todas as fases montadas estão feitas.',
      not_found: 'Estudo não encontrado', not_found_hint: 'Não existe estudo com o nome {s}.',
      load_error: 'O painel não conseguiu ler os dados', load_error_hint: 'O servidor respondeu: {m}',
      right: 'certa', wrong: 'errada', drawing: 'Desenho', box: 'Caixa',
    },
    en: {
      brand: 'visual-learning', studies: 'Studies', server: 'Local server',
      open_study: 'Open the study', open_phase_n: 'Open phase {n}', open_phase: 'Open the phase',
      ready: 'ready', planned: 'planned',
      phases_ready_1: '{a} of {b} phases ready', phases_ready: '{a} of {b} phases ready',
      study_count_1: '{n} study', study_count: '{n} studies',
      phase_done_on: 'Phase {n} finished on {d}', phase_started_on: 'Phase {n} opened on {d}',
      created_on: 'Created on {d}', request: 'Request:',
      phases_label: 'Phases', phase_of: 'Phase {n} of {t}',
      scenes_reached: '{a} of {b} scenes', scene_reached: 'Reached scene {a}',
      reached_line: 'Reached scene {a} of {b}', last_visit: 'last visit on {d}',
      not_started: 'Not started yet. Open the phase to start.',
      predictions_right: '{a} of {b} predictions right', predictions_n_1: '{n} prediction', predictions_n: '{n} predictions',
      last_time: 'Last time', scene_n: 'scene {n}', scene_cap: 'Scene {n}', phase_n: 'Phase {n}',
      guess_for_next: 'Your guess for the question of phase {n}: {q}', guess_in_scene: 'Your guess in scene {n}: {q}',
      note_in_scene: 'Your note in scene {n}.', note_plain: 'Your note in this phase.',
      answers: 'Answers', correct_was: 'The right one was',
      errors: 'Recorded errors', why_not: 'Why not:',
      error_recorded: 'Recorded as an error on {d}.',
      error_hidden: 'Recorded as an error on {d}. Phase {n} starts with it. The explanation shows here after you do phase {n}.',
      errors_to_review_1: '{n} error to review', errors_to_review: '{n} errors to review',
      errors_waiting: 'Errors this phase will treat',
      notes: 'Notes', notes_n_1: '{n} note', notes_n: '{n} notes', blocks_n_1: '{n} block', blocks_n: '{n} blocks', no_notes_short: 'no notes',
      no_notes: 'No notes in this phase. Open the phase and press {k} to write.',
      no_studies: 'No studies yet',
      no_studies_hint: 'Ask the agent for a study in the chat, for example: {q}. The agent writes the plan and the first phase. The study shows here.',
      no_studies_example: 'I want to learn how the KV cache works',
      folder_empty: '{p} is empty',
      new_study_hint: 'For a new study, ask in the chat: {q}', new_study_example: 'I want to learn about …',
      next_not_built: 'Phase {n} is not built yet. Ask in the chat.',
      not_built: 'Not built yet. Ask in the chat.',
      all_done: 'All built phases are done.',
      not_found: 'Study not found', not_found_hint: 'There is no study named {s}.',
      load_error: 'The dashboard could not read the data', load_error_hint: 'The server answered: {m}',
      right: 'right', wrong: 'wrong', drawing: 'Drawing', box: 'Box',
    },
  };

  // BCP 47 tag -> a built-in text set. "pt", "pt-PT" -> pt-BR; anything else -> en.
  function pickLanguage(tag) {
    if (tag && TEXT[tag]) return tag;
    const base = String(tag || '').split('-')[0].toLowerCase();
    return base === 'pt' ? 'pt-BR' : 'en';
  }
  let LANG = 'en';
  let T = TEXT.en;
  function setLanguage(tag) {
    LANG = pickLanguage(tag);
    T = TEXT[LANG];
    document.documentElement.lang = tag || LANG;
  }
  // Fills {name} placeholders. Values are plain text.
  function t(key, vars) {
    return String(T[key] || TEXT.en[key] || key).replace(/\{(\w+)\}/g, (m, k) => (vars && k in vars ? String(vars[k]) : m));
  }
  // Singular for 1, else plural: keys "<key>_1" and "<key>".
  function tn(key, n, vars) {
    return t(n === 1 ? key + '_1' : key, Object.assign({ n }, vars || {}));
  }

  // ---------- DOM helpers ----------
  const SVG_NS = 'http://www.w3.org/2000/svg';
  function el(tag, attrs, children) {
    const e = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach((k) => {
        const v = attrs[k];
        if (v == null || v === false) return;
        if (k === 'text') e.textContent = v;
        else if (k === 'class') e.className = v;
        else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
        else e.setAttribute(k, v === true ? '' : v);
      });
    }
    append(e, children);
    return e;
  }
  function append(parent, children) {
    (Array.isArray(children) ? children : [children]).forEach((c) => {
      if (c == null || c === false) return;
      parent.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
    });
    return parent;
  }
  function svgEl(tag, attrs) {
    const e = document.createElementNS(SVG_NS, tag);
    Object.keys(attrs || {}).forEach((k) => { if (attrs[k] != null) e.setAttribute(k, attrs[k]); });
    return e;
  }
  function icon(name) {
    const s = svgEl('svg', { class: 'av-svg', 'aria-hidden': 'true' });
    const u = svgEl('use', { href: '#i-' + name });
    s.appendChild(u);
    return s;
  }
  // Text with {q} replaced by a <q> element, for the example requests.
  function withQuote(key, quote, vars) {
    const parts = t(key, Object.assign({ q: '\u0000' }, vars || {})).split('\u0000');
    return [parts[0], el('q', { text: quote }), parts[1] || ''];
  }

  // ---------- Dates ----------
  function parseDate(s) {
    if (!s || typeof s !== 'string') return null;
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    const d = m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(s);
    return isNaN(d.getTime()) ? null : d;
  }
  function fmtDate(s) {
    const d = parseDate(s);
    return d ? d.toLocaleDateString(LANG, { day: '2-digit', month: '2-digit', year: 'numeric' }) : '';
  }
  function fmtTime(d) { return d.toLocaleTimeString(LANG, { hour: '2-digit', minute: '2-digit' }); }
  function fmtDateTime(s) { const d = parseDate(s); return d ? fmtDate(s) + ', ' + fmtTime(d) : ''; }
  function fmtShort(s) {
    const d = parseDate(s);
    return d ? d.toLocaleDateString(LANG, { day: '2-digit', month: '2-digit' }) + ', ' + fmtTime(d) : '';
  }
  const newest = (a, b) => ((parseDate(a) || 0) >= (parseDate(b) || 0) ? a : b);

  // ---------- API ----------
  async function api(path) {
    const r = await fetch(path, { cache: 'no-store', headers: { Accept: 'application/json' } });
    let body = null;
    try { body = await r.json(); } catch (e) { /* not JSON */ }
    if (!r.ok) {
      const err = new Error((body && body.error) || 'HTTP ' + r.status);
      err.status = r.status;
      throw err;
    }
    return body;
  }

  // ---------- Phase model ----------
  // Titles in phase.js can hold templates such as "{ratio|c1}". The answer export has the filled
  // title; scenes.json may not. Show a template as an ellipsis rather than as code.
  const cleanTitle = (s) => String(s || '').replace(/\{[^{}]*\}/g, '…');
  const isObj = (o) => o && typeof o === 'object' && !Array.isArray(o);

  // Everything the views need about one phase, from plan.json and the files of the phase.
  function phaseModel(plan, files, number) {
    const ph = (plan.phases || []).find((p) => p && p.number === number) || { number };
    const f = files.find((x) => x.number === number) || {};
    const scenes = Array.isArray(f.scenes) ? f.scenes : null;
    const progress = isObj(f.progress) ? f.progress : null;
    const state = progress && isObj(progress.state) ? progress.state : null;
    const exp = isObj(f.answers) && Array.isArray(f.answers.scenes) ? f.answers : null;
    const notes = isObj(f.notes) && Array.isArray(f.notes.blocks) ? f.notes : null;
    const built = !!f.built;

    // Scene titles and positions: scenes.json first, then the answer export (filled titles).
    const titles = {};
    const order = {};
    if (scenes) scenes.forEach((s, i) => { if (s && s.id) { order[s.id] = i; titles[s.id] = cleanTitle(s.title); } });
    if (exp) exp.scenes.forEach((s, i) => {
      if (!s || !s.id) return;
      if (s.title) titles[s.id] = s.title;
      if (!(s.id in order) && !scenes) order[s.id] = null;
    });
    const sceneNo = (id) => (id in order && order[id] != null ? order[id] + 1 : null);

    // Predictions: choices from the progress state (newest), else from the export.
    const extrasOf = (id) => {
      const fromState = state && isObj(state.extras) && isObj(state.extras[id]) ? state.extras[id] : null;
      const fromExp = exp ? (exp.scenes.find((s) => s && s.id === id) || {}).extras : null;
      return fromState || (isObj(fromExp) ? fromExp : null);
    };
    const ids = [];
    const addId = (id) => { if (id && ids.indexOf(id) < 0) ids.push(id); };
    if (scenes) scenes.forEach((s) => addId(s && s.id));
    if (exp) exp.scenes.forEach((s) => addId(s && s.id));
    if (state && isObj(state.extras)) Object.keys(state.extras).forEach(addId);
    const choices = [];
    const guesses = [];
    ids.forEach((id) => {
      const x = extrasOf(id);
      if (!x) return;
      if (isObj(x.choice)) choices.push({ id, n: sceneNo(id), title: titles[id] || id, label: x.choice.label, correct: x.choice.correct, correct_was: x.choice.correct_was });
      if (typeof x.text === 'string' && x.text.trim()) guesses.push({ id, n: sceneNo(id), title: titles[id] || id, text: x.text.trim() });
    });
    choices.sort((a, b) => (a.n || 999) - (b.n || 999));
    const lockCount = scenes ? scenes.filter((s) => s && s.lock).length : 0;

    const total = scenes ? scenes.length : null;
    const sceneIdx = state && Number.isInteger(state.scene) ? state.scene : null;
    const answered = state && isObj(state.answers) ? Object.keys(state.answers).length : 0;
    const started = !!state && ((sceneIdx || 0) > 0 || answered > 0);
    const finished = total ? sceneIdx != null && sceneIdx >= total - 1 : !!exp;
    const activity = [progress && progress.updated_at, exp && exp.copied_at, notes && notes.updated_at].reduce(newest, null);

    return {
      number, plan: ph, title: ph.title || '', hook: ph.hook || '', built, ready: built,
      scenes, total, sceneIdx, state, progress, exp, notes, started, finished, activity,
      titles, sceneNo, choices, guesses,
      predictions: Math.max(lockCount, choices.length),
      right: choices.filter((c) => c.correct === true).length,
      errors: Array.isArray(ph.learner_errors) ? ph.learner_errors.filter(isObj) : [],
      blocks: notes ? notes.blocks.filter(isObj) : [],
    };
  }

  // The phase where the learner is: the first built phase that is not finished, else the last built one.
  function currentPhase(models) {
    const built = models.filter((m) => m.built);
    return built.find((m) => !m.finished) || built[built.length - 1] || null;
  }

  // "Da última vez": the newest learner text, a guess (extras.text) or a text note block.
  function lastTime(m, next) {
    const items = [];
    const guessDate = (m.progress && m.progress.updated_at) || (m.exp && m.exp.copied_at) || null;
    m.guesses.forEach((g) => items.push({ kind: 'guess', text: g.text, n: g.n, id: g.id, title: g.title, date: guessDate }));
    m.blocks.forEach((b) => {
      if (b.type !== 'text' || !isObj(b.data) || typeof b.data.text !== 'string' || !b.data.text.trim()) return;
      const plain = b.data.text.replace(/[*`$]/g, '').replace(/^\s*[-*]\s+/gm, '').replace(/\s+/g, ' ').trim();
      items.push({ kind: 'note', text: plain.length > 280 ? plain.slice(0, 277) + '…' : plain, n: m.sceneNo(b.scene || ''), id: b.scene, date: b.updated_at || b.created_at || null });
    });
    if (!items.length) return null;
    items.sort((a, b) => (parseDate(b.date) || 0) - (parseDate(a.date) || 0) || (a.kind === 'guess' ? -1 : 1));
    const it = items[0];
    if (it.kind === 'guess') {
      const sc = m.scenes ? m.scenes.find((s) => s && s.id === it.id) : null;
      const isLast = m.scenes ? m.scenes.indexOf(sc) === m.scenes.length - 1 : true;
      if (next && next.hook && ((sc && sc.type === 'hook') || isLast)) {
        const h = next.hook;
        const q = /^[A-ZÀ-Ý][a-zà-ÿ]/.test(h) ? h.charAt(0).toLowerCase() + h.slice(1) : h;
        it.caption = t('guess_for_next', { n: next.number, q });
      } else {
        it.caption = t('guess_in_scene', { n: it.n || it.id, q: it.title });
      }
    } else {
      it.caption = it.n || it.id ? t('note_in_scene', { n: it.n || it.id }) : t('note_plain');
    }
    return it;
  }

  // P13: the explanation of an error shows only after the phase that treats it has progress.
  const whyVisible = (treating) => !!(treating && treating.started);
  const same = (a, b) => String(a || '').replace(/\s+/g, ' ').trim().toLowerCase() === String(b || '').replace(/\s+/g, ' ').trim().toLowerCase();

  // ---------- Views ----------
  const top = document.getElementById('av-db-top');
  const main = document.getElementById('av-db-main');
  let cache = { list: null, health: null, studies: {} };

  function renderTop(study) {
    top.textContent = '';
    const brand = el('div', { class: 'av-db-brand' });
    if (study) {
      brand.appendChild(el('a', { class: 'av-db-back', href: '#/' }, [icon('left'), t('studies')]));
      brand.appendChild(el('strong', { text: study.topic || study.id, title: study.topic || study.id }));
    } else {
      brand.appendChild(el('small', { text: t('brand') }));
      brand.appendChild(el('strong', { text: t('studies') }));
    }
    top.appendChild(brand);
    top.appendChild(el('span', { class: 'av-db-server', title: t('server'), text: location.host }));
  }

  function renderMessage(title, text) {
    main.textContent = '';
    main.appendChild(el('div', { class: 'av-db-message', role: 'alert' }, [el('h1', { text: title }), el('p', { text }), el('p', {}, el('a', { href: '#/', class: 'av-bt' }, [icon('left'), t('studies')]))]));
  }

  function sketch() {
    const s = svgEl('svg', { viewBox: '0 0 220 90', 'aria-hidden': 'true' });
    const g = svgEl('g', { fill: 'none', stroke: 'currentColor', 'stroke-width': '1.5', 'stroke-linecap': 'round' });
    [['rect', { x: 2, y: 10, width: 70, height: 40, rx: 6, 'stroke-dasharray': '5 5' }], ['rect', { x: 146, y: 40, width: 70, height: 40, rx: 6, 'stroke-dasharray': '5 5' }],
      ['path', { d: 'M72 30 C 110 30, 110 60, 142 60', 'stroke-dasharray': '5 5' }], ['path', { d: 'M136 54l7 6-7 6' }]].forEach(([tag, a]) => g.appendChild(svgEl(tag, a)));
    s.appendChild(g);
    return s;
  }

  // Study list summary from GET /api/studies (one row per study).
  function listSummary(s) {
    const phases = Array.isArray(s.phases) ? s.phases : [];
    const ready = phases.filter((p) => p.built);
    const finished = (p) => (Array.isArray(p.scenes) && p.scenes.length ? p.progress_scene != null && p.progress_scene >= p.scenes.length - 1 : p.has_answers);
    const done = ready.filter(finished);
    const lastDone = done[done.length - 1];
    const lastOpen = ready.filter((p) => p.has_progress).pop();
    const activity = phases.map((p) => p.updated_at).reduce(newest, null);
    return { phases, ready, lastDone, lastOpen, activity };
  }

  function sortStudies(list) {
    return list.slice().sort((a, b) => {
      const d = (parseDate(b.created) || 0) - (parseDate(a.created) || 0);
      if (d) return d;
      return (parseDate(listSummary(b).activity) || 0) - (parseDate(listSummary(a).activity) || 0) || String(a.id).localeCompare(String(b.id));
    });
  }

  function renderList(list, health) {
    const studies = sortStudies(list);
    setLanguage(studies.length ? studies[0].language : navigator.language);
    document.title = t('studies') + ' · visual-learning';
    renderTop(null);
    main.textContent = '';
    if (!studies.length) {
      main.appendChild(el('div', { class: 'av-db-zero' }, [
        sketch(),
        el('h1', { text: t('no_studies') }),
        el('p', {}, withQuote('no_studies_hint', t('no_studies_example'))),
        el('code', { text: t('folder_empty', { p: (health && health.studies_dir ? health.studies_dir : '~/.visual-learning/studies') + '/' }) }),
      ]));
      return;
    }
    main.appendChild(el('div', { class: 'av-db-list-head' }, [el('h1', { class: 'av-db-h1', text: t('studies') }), el('p', { text: tn('study_count', studies.length) })]));
    const ul = el('ul', { class: 'av-db-studies' });
    studies.forEach((s) => {
      const sum = listSummary(s);
      const href = '#/s/' + encodeURIComponent(s.id);
      const strip = el('ol', { class: 'av-db-strip', 'aria-label': t('phases_label') + ': ' + t(sum.ready.length === 1 ? 'phases_ready_1' : 'phases_ready', { a: sum.ready.length, b: sum.phases.length }) });
      sum.phases.forEach((p) => strip.appendChild(el('li', { class: p.built ? 'av-db-strip-ready' : null, text: p.number, title: p.title || null })));
      const meta = el('p', { class: 'av-db-meta' }, [el('span', { text: t(sum.ready.length === 1 ? 'phases_ready_1' : 'phases_ready', { a: sum.ready.length, b: sum.phases.length }) })]);
      if (sum.lastDone && sum.lastDone.updated_at) meta.appendChild(el('span', { text: t('phase_done_on', { n: sum.lastDone.number, d: fmtDate(sum.lastDone.updated_at) }) }));
      else if (sum.lastOpen && sum.lastOpen.updated_at) meta.appendChild(el('span', { text: t('phase_started_on', { n: sum.lastOpen.number, d: fmtDate(sum.lastOpen.updated_at) }) }));
      if (s.language) meta.appendChild(el('span', { text: s.language }));
      ul.appendChild(el('li', { class: 'av-db-study', lang: s.language || null }, [
        el('div', {}, [
          el('h2', {}, el('a', { href, text: s.topic || s.id })),
          s.learner_request ? el('p', { class: 'av-db-request' }, el('q', { text: s.learner_request })) : null,
          sum.phases.length ? strip : null,
          meta,
        ]),
        el('a', { class: 'av-bt av-bt-strong', href }, [t('open_study'), icon('right')]),
      ]));
    });
    main.appendChild(ul);
    main.appendChild(el('p', { class: 'av-db-hint' }, withQuote('new_study_hint', t('new_study_example'))));
  }

  const pageHref = (slug, n) => '/studies/' + encodeURIComponent(slug) + '/phase-' + n;

  function segs(m, large) {
    if (!m.total) return null;
    const ol = el('ol', { class: 'av-db-segs' + (large ? ' av-db-segs-lg' : ''), 'aria-label': m.sceneIdx != null ? t('scenes_reached', { a: m.sceneIdx + 1, b: m.total }) : t('scenes_reached', { a: 0, b: m.total }) });
    m.scenes.forEach((s, i) => {
      const cls = [];
      if (m.sceneIdx != null && i < m.sceneIdx) cls.push('av-db-seg-done');
      if (m.sceneIdx != null && i === m.sceneIdx) cls.push('av-db-seg-current');
      if (s && s.lock) cls.push('av-db-seg-prediction');
      const c = m.choices.find((x) => x.id === (s && s.id));
      // Red marks only on the large bar of the detail, as in the mockup.
      if (large && c && c.correct === false) cls.push('av-db-seg-wrong');
      const title = large ? t('scene_cap', { n: i + 1 }) + ': ' + (m.titles[s && s.id] || '') + (c ? ' (' + (c.correct ? t('right') : t('wrong')) + ')' : '') : null;
      ol.appendChild(el('li', { class: cls.join(' ') || null, title }));
    });
    return ol;
  }

  function phaseRow(m, slug, selected, next) {
    const cls = ['av-db-phase', m.built ? (m.finished ? 'av-db-done' : 'av-db-ready') : 'av-db-planned'];
    const meta = el('span', { class: 'av-db-row-meta' });
    if (m.built) {
      if (m.total && m.sceneIdx != null) meta.appendChild(el('span', { text: t('scenes_reached', { a: m.sceneIdx + 1, b: m.total }) }));
      else if (m.sceneIdx != null) meta.appendChild(el('span', { text: t('scene_reached', { a: m.sceneIdx + 1 }) }));
      if (m.choices.length) meta.appendChild(el('span', { text: t('predictions_right', { a: m.right, b: m.predictions }) }));
      if (m.started || m.blocks.length) meta.appendChild(el('span', { text: m.blocks.length ? tn('notes_n', m.blocks.length) : t('no_notes_short') }));
    }
    if (m.errors.length) meta.appendChild(el('span', { class: 'av-db-flag', text: tn('errors_to_review', m.errors.length) }));
    const bt = el('button', {
      class: 'av-db-phase-bt', type: 'button', 'aria-current': selected ? 'true' : null, 'aria-controls': selected ? 'av-db-detail' : null,
      'aria-expanded': selected ? 'true' : 'false', 'data-phase': m.number,
      onclick: () => { location.hash = '#/s/' + encodeURIComponent(slug) + '/' + m.number; },
    }, [
      el('span', { class: 'av-db-num', text: m.number }),
      el('span', { class: 'av-db-phase-main' }, [
        el('span', { class: 'av-db-phase-title' }, [el('strong', { text: m.title || t('phase_n', { n: m.number }) }), el('span', { class: 'av-db-tag', text: m.built ? t('ready') : t('planned') })]),
        m.hook ? el('span', { class: 'av-db-hook', text: m.hook }) : null,
        m.built ? segs(m, false) : null,
        meta.childNodes.length ? meta : null,
      ]),
    ]);
    return el('li', { class: cls.join(' ') }, bt);
  }

  function errorCard(err, treating, n, quoteFlagOnly) {
    const show = whyVisible(treating);
    const card = el('li', { class: 'av-db-error' }, [
      el('div', { class: 'av-db-error-head' }, [el('strong', {}, [icon('alert'), show ? t('error_recorded', { d: fmtDate(err.date) }) : t('error_hidden', { d: fmtDate(err.date), n })])]),
      quoteFlagOnly ? null : el('blockquote', { text: err.learner_answer || '' }),
      show && err.why_wrong ? el('p', { class: 'av-db-why' }, [el('b', { text: t('why_not') }), ' ', err.why_wrong]) : null,
    ]);
    return card;
  }

  function renderNotes(container, m, language) {
    const note = m.notes || { version: 1, blocks: [] };
    const opts = { language, scale: 1.25, scenes: m.scenes || null, titles: m.titles };
    if (window.Notebook && typeof window.Notebook.renderReadOnly === 'function') {
      try { window.Notebook.renderReadOnly(container, note, opts); return; } catch (e) {
        console.warn('Notebook.renderReadOnly failed, using the fallback renderer:', e);
        container.textContent = '';
      }
    }
    Fallback.render(container, note, Object.assign({ sceneLabel: (id) => sceneLabel(m, id) }, opts));
  }
  function sceneLabel(m, id) {
    if (!id) return null;
    const n = m.sceneNo(id);
    const title = m.titles[id];
    return n ? t('scene_cap', { n }) + (title ? ' · ' + title : '') : (title || id);
  }

  function detailView(m, models, slug, study) {
    const next = models.find((x) => x.number === m.number + 1) || null;
    const art = el('article', { class: 'av-db-detail', id: 'av-db-detail', 'aria-labelledby': 'av-db-d-title', lang: study.language || null });
    const open = m.built
      ? el('a', { class: 'av-bt', href: pageHref(slug, m.number) }, [t('open_phase'), icon('right')])
      : el('span', { class: 'av-bt', 'aria-disabled': 'true' }, t('open_phase'));
    art.appendChild(el('div', { class: 'av-db-detail-head' }, [
      el('div', {}, [el('small', { text: t('phase_of', { n: m.number, t: models.length }) }), el('h2', { class: 'av-db-h2', id: 'av-db-d-title', text: m.title || t('phase_n', { n: m.number }) })]),
      open,
    ]));

    if (!m.built) {
      if (m.hook) art.appendChild(el('p', { class: 'av-db-hook-full', text: m.hook }));
      art.appendChild(el('p', { class: 'av-db-detail-note', text: t('planned') + ' · ' + t('not_built') }));
      if (m.errors.length) {
        art.appendChild(el('section', { class: 'av-db-section' }, [
          el('h3', { class: 'av-db-h3' }, [t('errors_waiting'), el('span', { text: m.errors.length })]),
          append(el('ul', { class: 'av-db-errors' }), m.errors.map((e) => errorCard(e, m, m.number, false))),
        ]));
      }
      return art;
    }

    const bar = segs(m, true);
    if (bar) art.appendChild(bar);
    if (m.started || m.state) {
      const reach = m.total ? t('reached_line', { a: (m.sceneIdx || 0) + 1, b: m.total }) : t('scene_reached', { a: (m.sceneIdx || 0) + 1 });
      const when = m.progress && m.progress.updated_at ? ' · ' + t('last_visit', { d: fmtDateTime(m.progress.updated_at) }) : '';
      art.appendChild(el('p', { class: 'av-db-progress-line', text: reach + when }));
    } else {
      art.appendChild(el('p', { class: 'av-db-progress-line', text: t('not_started') }));
    }

    // Errors recorded from this phase live on the next phase (DESIGN.md 6.1.1).
    const errs = next ? next.errors : [];
    const last = lastTime(m, next);
    let merged = null;
    if (last) {
      merged = errs.find((e) => same(e.learner_answer, last.text)) || null;
      const box = el('div', { class: 'av-db-last' }, [
        el('div', { class: 'av-db-last-head' }, [icon('history'), el('strong', { text: t('last_time') }),
          el('span', { text: [last.n ? t('scene_n', { n: last.n }) : null, fmtShort(last.date)].filter(Boolean).join(' · ') })]),
        el('blockquote', { text: last.text }),
        el('p', { text: last.caption }),
      ]);
      if (merged) {
        const show = whyVisible(next);
        box.appendChild(el('p', { class: 'av-db-last-flag' }, [icon('alert'), show ? t('error_recorded', { d: fmtDate(merged.date) }) : t('error_hidden', { d: fmtDate(merged.date), n: next.number })]));
        if (show && merged.why_wrong) box.appendChild(el('p', { class: 'av-db-why' }, [el('b', { text: t('why_not') }), ' ', merged.why_wrong]));
      }
      art.appendChild(box);
    }

    if (m.choices.length) {
      const ol = el('ol', { class: 'av-db-answers' });
      m.choices.forEach((c) => {
        const label = String(c.label == null ? '' : c.label);
        const numeric = /^[-+−]?[\d.,\s]+(\s*\S{0,4})?$/.test(label) && /\d/.test(label);
        const right = c.correct === true;
        const wrong = c.correct === false;
        const li = el('li', { class: 'av-db-answer' }, [
          el('span', { class: 'av-db-scene-n', text: c.n || '' }),
          el('span', { class: 'av-db-q', text: c.title }),
          el('span', { class: 'av-db-a' + (right ? ' av-db-right' : wrong ? ' av-db-wrong' : '') }, [
            right ? icon('check') : wrong ? icon('x') : null,
            el('span', { class: 'av-db-sr', text: right ? t('right') + ': ' : wrong ? t('wrong') + ': ' : '' }),
            numeric ? el('span', { class: 'av-db-a-num', text: label }) : label,
          ]),
        ]);
        if (wrong && c.correct_was) {
          const mm = /^([-+−]?[\d][\d.,\s]*\d|\d)(\s+.*)?$/.exec(String(c.correct_was));
          li.appendChild(el('span', { class: 'av-db-correct' }, [t('correct_was') + ' ', el('b', { text: mm ? mm[1] : c.correct_was }), mm && mm[2] ? mm[2] : '']));
        }
        ol.appendChild(li);
      });
      art.appendChild(el('section', { class: 'av-db-section', 'aria-labelledby': 'av-db-h-ans' }, [
        el('h3', { class: 'av-db-h3', id: 'av-db-h-ans' }, [t('answers'), el('span', { text: tn('predictions_n', m.predictions) })]), ol]));
    }

    const rest = errs.filter((e) => e !== merged);
    if (rest.length) {
      art.appendChild(el('section', { class: 'av-db-section', 'aria-labelledby': 'av-db-h-err' }, [
        el('h3', { class: 'av-db-h3', id: 'av-db-h-err' }, [t('errors'), el('span', { text: rest.length })]),
        append(el('ul', { class: 'av-db-errors' }), rest.map((e) => errorCard(e, next, next.number, false))),
      ]));
    }

    const notesSection = el('section', { class: 'av-db-section', 'aria-labelledby': 'av-db-h-notes' }, [
      el('h3', { class: 'av-db-h3', id: 'av-db-h-notes' }, [t('notes'), el('span', { text: tn('blocks_n', m.blocks.length) })])]);
    if (m.blocks.length) {
      const box = el('div', { class: 'av-db-notes' });
      renderNotes(box, m, study.language);
      notesSection.appendChild(box);
    } else {
      const parts = t('no_notes', { k: '\u0000' }).split('\u0000');
      notesSection.appendChild(el('p', { class: 'av-db-notes-empty' }, [parts[0], el('span', { class: 'av-kbd', text: 'N' }), parts[1] || '']));
    }
    art.appendChild(notesSection);
    return art;
  }

  function renderStudy(slug, data, wanted) {
    const plan = data.plan || {};
    setLanguage(plan.language);
    const study = { id: slug, topic: plan.topic, language: plan.language };
    document.title = (plan.topic || slug) + ' · visual-learning';
    renderTop(study);
    const files = Array.isArray(data.phases) ? data.phases : [];
    const numbers = [];
    (plan.phases || []).forEach((p) => { if (p && Number.isInteger(p.number) && numbers.indexOf(p.number) < 0) numbers.push(p.number); });
    files.forEach((f) => { if (numbers.indexOf(f.number) < 0) numbers.push(f.number); });
    numbers.sort((a, b) => a - b);
    const models = numbers.map((n) => phaseModel(plan, files, n));
    const here = currentPhase(models);
    const selected = models.find((m) => m.number === wanted) || here || models[0] || null;

    main.textContent = '';
    const readyCount = models.filter((m) => m.built).length;
    const head = el('section', { class: 'av-db-head', 'aria-labelledby': 'av-db-title' });
    head.appendChild(el('div', {}, [
      el('h1', { class: 'av-db-h1', id: 'av-db-title', text: plan.topic || slug }),
      plan.learner_request ? el('p', { class: 'av-db-request' }, [t('request') + ' ', el('q', { text: plan.learner_request })]) : null,
      el('p', { class: 'av-db-meta' }, [
        plan.created ? el('span', { text: t('created_on', { d: fmtDate(plan.created) }) }) : null,
        el('span', { text: t(readyCount === 1 ? 'phases_ready_1' : 'phases_ready', { a: readyCount, b: models.length }) }),
        plan.language ? el('span', { text: plan.language }) : null,
      ]),
    ]));
    const cta = el('div', { class: 'av-db-cta' });
    const target = here || models[0];
    if (target) {
      cta.appendChild(here
        ? el('a', { class: 'av-bt av-bt-strong', href: pageHref(slug, here.number) }, [t('open_phase_n', { n: here.number }), icon('right')])
        : el('span', { class: 'av-bt av-bt-strong', 'aria-disabled': 'true' }, t('open_phase_n', { n: target.number })));
      const after = here ? models.find((m) => m.number > here.number && !m.built) : models.find((m) => !m.built);
      const nextUnbuilt = here && !here.finished ? null : after;
      if (nextUnbuilt) cta.appendChild(el('small', { text: t('next_not_built', { n: nextUnbuilt.number }) }));
      else if (here && here.finished && !after) cta.appendChild(el('small', { text: t('all_done') }));
    }
    head.appendChild(cta);
    main.appendChild(head);

    const layout = el('div', { class: 'av-db-layout' });
    // The detail spans the rows of all phases in column 2 (the design CSS assumed eight phases).
    layout.style.gridTemplateRows = 'repeat(' + (models.length + 1) + ', auto) 1fr';
    if (plan.thread) layout.appendChild(el('p', { class: 'av-db-thread', text: plan.thread }));
    const ol = el('ol', { class: 'av-db-phases', 'aria-label': t('phases_label') });
    models.forEach((m, i) => {
      const isSel = selected && m.number === selected.number;
      const row = phaseRow(m, slug, isSel, models[i + 1]);
      // The thread line runs down to the next phase; the last phase has none.
      if (i === models.length - 1) row.classList.add('av-db-phase-last');
      ol.appendChild(row);
      if (isSel) {
        const slot = el('li', { class: 'av-db-detail-slot' }, detailView(m, models, slug, study));
        // Without a thread caption the phases start on row 1, so the detail does too.
        if (!plan.thread) slot.style.gridRow = '1 / -1';
        ol.appendChild(slot);
      }
    });
    layout.appendChild(ol);
    main.appendChild(layout);
  }

  // ---------- Router ----------
  function parseHash() {
    const h = location.hash.replace(/^#\/?/, '');
    const parts = h.split('/').filter(Boolean).map((p) => { try { return decodeURIComponent(p); } catch (e) { return p; } });
    if (parts[0] === 's' && parts[1]) return { view: 'study', slug: parts[1], phase: /^\d+$/.test(parts[2] || '') ? +parts[2] : null };
    return { view: 'list' };
  }

  let lastRoute = null;
  async function render() {
    const r = parseHash();
    const sameStudy = lastRoute && lastRoute.view === 'study' && r.view === 'study' && lastRoute.slug === r.slug;
    lastRoute = r;
    try {
      if (r.view === 'list') {
        const [list, health] = await Promise.all([api('/api/studies'), cache.health ? cache.health : api('/api/health')]);
        cache.health = health;
        renderList(Array.isArray(list) ? list : [], health);
        window.scrollTo(0, 0);
      } else {
        let data = sameStudy ? cache.studies[r.slug] : null;
        if (!data) data = cache.studies[r.slug] = await api('/api/studies/' + encodeURIComponent(r.slug));
        const y = window.scrollY;
        renderStudy(r.slug, data, r.phase);
        if (sameStudy) {
          window.scrollTo(0, y);
          const bt = main.querySelector('.av-db-phase-bt[aria-current="true"]');
          if (bt) {
            bt.focus({ preventScroll: true });
            if (window.matchMedia('(max-width: 960px)').matches) bt.scrollIntoView({ block: 'nearest' });
          }
        } else {
          window.scrollTo(0, 0);
        }
      }
      document.body.dataset.view = r.view;
      document.body.dataset.ready = '1';
    } catch (e) {
      renderTop(null);
      if (e.status === 404) renderMessage(t('not_found'), t('not_found_hint', { s: r.slug || '' }));
      else renderMessage(t('load_error'), t('load_error_hint', { m: e.message }));
      document.body.dataset.ready = '1';
    }
  }
  window.addEventListener('hashchange', () => { document.body.dataset.ready = ''; render(); });
  // Fresh data when the learner comes back to the tab after a phase.
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { cache.studies = {}; lastRoute = null; render(); } });
  setLanguage(navigator.language);
  render();

  // ---------- Fallback renderer ----------
  // Used only while lib/notebook.js is missing. Text: the markdown subset of NOTEBOOK.md
  // section 3, escaped. Math: KaTeX MathML when katex.min.js is loaded, else the LaTeX source
  // in mono. Canvas: a plain SVG of boxes, arrows and strokes, at most 1.25 px per unit.
  const Fallback = (function () {
    const COLORS = { ink: 'var(--av-ink)', blue: 'var(--av-blue)', orange: 'var(--av-orange)', green: 'var(--av-green)', violet: 'var(--av-violet)', gray: 'var(--av-gray)' };
    const color = (c) => COLORS[c] || COLORS.ink;
    let uid = 0;

    function mathNode(src, display) {
      const span = el('span', { class: display ? 'av-nb-math-inner' : 'av-nb-imath' });
      if (window.katex && typeof window.katex.renderToString === 'function') {
        try {
          // KaTeX escapes its input. The output is MathML only (NOTEBOOK.md section 7).
          span.innerHTML = window.katex.renderToString(src, { output: 'mathml', displayMode: !!display, throwOnError: true });
          return span;
        } catch (e) {
          return el('code', { class: 'av-nb-fallback', text: src, title: e.message });
        }
      }
      return el('code', { class: display ? 'av-nb-math-src' : null, text: display ? src : '$' + src + '$' });
    }

    // Inline: `code`, $math$, **bold**, *italic*. Everything else is text.
    function inline(s) {
      const out = [];
      const re = /`([^`]+)`|\$([^$]+)\$|\*\*([^*]+)\*\*|\*([^*]+)\*/g;
      let i = 0;
      let m;
      while ((m = re.exec(s))) {
        if (m.index > i) out.push(s.slice(i, m.index));
        if (m[1] != null) out.push(el('code', { text: m[1] }));
        else if (m[2] != null) out.push(mathNode(m[2], false));
        else if (m[3] != null) out.push(el('strong', {}, inline(m[3])));
        else out.push(el('em', {}, inline(m[4])));
        i = re.lastIndex;
      }
      if (i < s.length) out.push(s.slice(i));
      return out;
    }

    function text(src) {
      const box = el('div', { class: 'av-nb-text' });
      const lines = String(src || '').split(/\r?\n/);
      let para = [];
      let list = null;
      const flush = () => { if (para.length) { box.appendChild(el('p', {}, inline(para.join(' ')))); para = []; } };
      lines.forEach((line) => {
        const item = /^\s*[-*]\s+(.*)$/.exec(line);
        if (item) { flush(); if (!list) { list = el('ul'); box.appendChild(list); } list.appendChild(el('li', {}, inline(item[1]))); return; }
        list = null;
        if (!line.trim()) { flush(); return; }
        para.push(line.trim());
      });
      flush();
      return box;
    }

    function canvas(data, opts) {
      // An Excalidraw drawing needs lib/notebook.js to show. Here: its words only.
      if (Array.isArray(data.elements)) {
        const words = data.elements.filter((e) => isObj(e) && e.type === 'text' && !e.isDeleted).map((e) => String(e.text || ''));
        return el('p', { class: 'av-nb-text', text: TEXT[LANG].drawing + (words.length ? ': ' + words.join('; ') : '') });
      }
      const w = +data.width || 320;
      const h = +data.height || 200;
      const id = 'av-db-c' + (++uid);
      const svg = svgEl('svg', { class: 'av-nb-svg', viewBox: '0 0 ' + w + ' ' + h, role: 'img' });
      const defs = svgEl('defs');
      const pat = svgEl('pattern', { id: id + '-dots', width: 20, height: 20, patternUnits: 'userSpaceOnUse' });
      pat.appendChild(svgEl('circle', { class: 'av-nb-grid-dot', cx: 10, cy: 10, r: 0.9 }));
      const mk = svgEl('marker', { id: id + '-ah', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' });
      const mp = svgEl('path', { d: 'M1 1.5L9 5 1 8.5z' });
      mp.style.fill = 'var(--av-muted)';
      mk.appendChild(mp);
      defs.appendChild(pat); defs.appendChild(mk); svg.appendChild(defs);
      svg.appendChild(svgEl('rect', { width: w, height: h, fill: 'url(#' + id + '-dots)' }));

      const nodes = (Array.isArray(data.nodes) ? data.nodes : []).filter(isObj);
      const byId = {};
      nodes.forEach((n) => { byId[n.id] = n; });
      const names = [];
      // Point on the border of box n, on the line from its center to (tx, ty).
      const border = (n, tx, ty) => {
        const cx = n.x + n.w / 2; const cy = n.y + n.h / 2;
        const dx = tx - cx; const dy = ty - cy;
        if (!dx && !dy) return [cx, cy];
        const s = Math.min(dx ? (n.w / 2) / Math.abs(dx) : Infinity, dy ? (n.h / 2) / Math.abs(dy) : Infinity);
        return [cx + dx * s, cy + dy * s];
      };
      (Array.isArray(data.edges) ? data.edges : []).filter(isObj).forEach((e) => {
        const a = byId[e.from]; const b = byId[e.to];
        if (!a || !b) return;
        const [x1, y1] = border(a, b.x + b.w / 2, b.y + b.h / 2);
        const [x2, y2] = border(b, a.x + a.w / 2, a.y + a.h / 2);
        const g = svgEl('g', { class: 'av-nb-edge' });
        g.appendChild(svgEl('path', { d: 'M' + x1 + ' ' + y1 + ' L' + x2 + ' ' + y2, 'marker-end': 'url(#' + id + '-ah)' }));
        svg.appendChild(g);
        if (e.label) {
          const mx = (x1 + x2) / 2; const my = (y1 + y2) / 2;
          const lw = String(e.label).length * 7.4 + 8;
          svg.appendChild(svgEl('rect', { class: 'av-nb-edge-plate', x: mx - lw / 2, y: my - 9, width: lw, height: 16, rx: 3 }));
          const tx = svgEl('text', { class: 'av-nb-edge-label', x: mx, y: my + 3, 'text-anchor': 'middle' });
          tx.textContent = e.label;
          svg.appendChild(tx);
        }
      });
      nodes.forEach((n) => {
        const lines = String(n.label || '').split('\n');
        const name = lines[0];
        const value = lines.slice(1).join(' ');
        names.push(value ? name + ', ' + value : name);
        const g = svgEl('g', { class: 'av-nb-node' + (n.style === 'plain' ? ' av-nb-plain' : '') });
        g.style.setProperty('--av-nb-color', color(n.color));
        g.appendChild(svgEl('rect', { x: n.x, y: n.y, width: n.w, height: n.h, rx: 6 }));
        const t1 = svgEl('text', { x: n.x + 10, y: n.y + (value ? n.h / 2 - 3 : n.h / 2 + 5) });
        t1.textContent = name;
        g.appendChild(t1);
        if (value) {
          const t2 = svgEl('text', { class: 'av-nb-sub', x: n.x + 10, y: n.y + n.h / 2 + 15 });
          t2.textContent = value;
          g.appendChild(t2);
        }
        svg.appendChild(g);
      });
      (Array.isArray(data.strokes) ? data.strokes : []).filter(isObj).forEach((s) => {
        const pts = (Array.isArray(s.points) ? s.points : []).filter((p) => Array.isArray(p) && p.length === 2);
        if (!pts.length) return;
        const p = svgEl('path', { class: 'av-nb-stroke', d: 'M' + pts.map((q) => q[0] + ' ' + q[1]).join(' L') });
        p.style.stroke = color(s.color);
        p.style.strokeWidth = String(+s.width || 2);
        svg.appendChild(p);
      });
      svg.setAttribute('aria-label', (TEXT[LANG].drawing) + (names.length ? ': ' + names.join('; ') : ''));
      const frame = el('div', { class: 'av-nb-frame' });
      frame.style.maxWidth = Math.round(w * (opts.scale || 1.25)) + 'px';
      frame.appendChild(svg);
      return frame;
    }

    function render(container, note, opts) {
      const ol = el('ol', { class: 'av-nb-blocks' });
      (note.blocks || []).filter(isObj).forEach((b) => {
        const li = el('li', { class: 'av-nb-block', 'data-type': b.type });
        const label = opts.sceneLabel(b.scene);
        if (label) li.appendChild(el('div', { class: 'av-nb-meta' }, el('span', { class: 'av-nb-scene', title: label, text: label })));
        const d = isObj(b.data) ? b.data : {};
        if (b.type === 'text') li.appendChild(text(d.text));
        else if (b.type === 'math') li.appendChild(el('div', { class: 'av-nb-math' }, mathNode(String(d.latex || ''), true)));
        else if (b.type === 'canvas') li.appendChild(canvas(d, opts));
        else return;
        ol.appendChild(li);
      });
      container.appendChild(ol);
    }
    return { render };
  })();
})();
