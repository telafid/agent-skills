// Visual and interaction check of a phase, with headless Chrome over CDP.
// Node 22+ (global fetch and WebSocket). No dependencies.
//
// Usage: node scripts/check.mjs ~/.visual-learning/studies/<study>/dist/phase-N.html ~/.visual-learning/studies/<study>/screenshots/phase-N
//
// For each theme (light, dark) and width (1280, 400):
//   goes through all scenes with keyboard and click, does the interaction of each scene,
//   checks the lock of the predictions, measures overflow and saves one screenshot per scene.
// Then checks the notebook (NOTEBOOK.md section 11, file mode): open, collapse, text, formula, box and arrow,
// save and reload, engine keys inert in the notebook, the batch scene with the docked notebook, overflow.
// Then checks the return through localStorage, pause and replay.
// Writes <folder>/<theme>-<width>/NN-id.png, <folder>/texts.txt and <folder>/report.json.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync, mkdtempSync, existsSync, readdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { tmpdir, homedir } from 'node:os';

// CHROME_PATH wins. Otherwise: macOS Chrome, the usual Linux paths, then the newest Playwright Chromium.
function findChrome() {
  const cache = join(homedir(), '.cache', 'ms-playwright');
  const playwright = (existsSync(cache) ? readdirSync(cache) : []).filter((d) => /^chromium-\d+$/.test(d))
    .sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]))
    .flatMap((d) => ['chrome-linux64', 'chrome-linux'].map((sub) => join(cache, d, sub, 'chrome')));
  const found = [process.env.CHROME_PATH, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', ...playwright]
    .find((c) => c && existsSync(c));
  if (!found) { console.error('No Chrome or Chromium found. Set CHROME_PATH.'); process.exit(2); }
  return found;
}
const CHROME = findChrome();
if (process.argv.length < 4) { console.error('Usage: node check.mjs <page.html> <screenshot-folder>'); process.exit(2); }
const page = resolve(process.argv[2]);
const outDir = resolve(process.argv[3]);
const url = 'file://' + page;
const port = 9400 + Math.floor(Math.random() * 400);
const profile = join(process.env.TMPDIR || tmpdir(), 'vl-chrome-' + port);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const FAIL = 'FAILED';

const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=' + port, '--user-data-dir=' + profile,
  '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--force-device-scale-factor=1', 'about:blank'], { stdio: 'ignore' });

async function target() {
  for (let i = 0; i < 50; i++) {
    try {
      const l = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const p = l.find((t) => t.type === 'page');
      if (p) return p.webSocketDebuggerUrl;
    } catch (e) { /* still starting */ }
    await sleep(200);
  }
  throw new Error('Chrome did not answer');
}

const ws = new WebSocket(await target());
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let seq = 0;
const pending = new Map();
const listeners = [];
const consoleErrors = [];
const nativeDialogs = [];
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result); }
  else if (m.method) {
    if (m.method === 'Runtime.exceptionThrown') consoleErrors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') consoleErrors.push(m.params.args.map((a) => a.value || a.description).join(' '));
    // A native dialog would block every later command: dismiss it and record it.
    if (m.method === 'Page.javascriptDialogOpening') { nativeDialogs.push(m.params.message); cdp('Page.handleJavaScriptDialog', { accept: false }); }
    listeners.slice().forEach((o) => o(m));
  }
});
const cdp = (method, params = {}) => new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
const waitFor = (method) => new Promise((r) => { const f = (m) => { if (m.method === method) { listeners.splice(listeners.indexOf(f), 1); r(m.params); } }; listeners.push(f); });
async function js(expr) {
  const r = await cdp('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error('JS: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text) + '\n' + expr);
  return r.result.value;
}
await cdp('Page.enable');
await cdp('Runtime.enable');

async function open() { const p = waitFor('Page.loadEventFired'); await cdp('Page.navigate', { url }); await p; await sleep(250); }
async function key(k) {
  const map = { ArrowRight: [39, 'ArrowRight'], ArrowLeft: [37, 'ArrowLeft'], ' ': [32, 'Space'], End: [35, 'End'], Home: [36, 'Home'], r: [82, 'KeyR'], p: [80, 'KeyP'],
    n: [78, 'KeyN'], Escape: [27, 'Escape'], Enter: [13, 'Enter'], a: [65, 'KeyA'], v: [86, 'KeyV'] };
  const [vk, code] = map[k];
  const text = k.length === 1 ? k : (k === 'Enter' ? '\r' : undefined);
  await cdp('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: vk, text });
  await cdp('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk });
  await sleep(120);
}
async function click(selector, index = 0) {
  const r = await js(`(() => { const e = document.querySelectorAll(${JSON.stringify(selector)})[${index}]; if (!e) return null; e.scrollIntoView({block:'nearest'}); const b = e.getBoundingClientRect(); return {x: b.left + b.width/2, y: b.top + b.height/2, dis: !!e.disabled}; })()`);
  if (!r) throw new Error('Not found: ' + selector + '[' + index + ']');
  for (const type of ['mousePressed', 'mouseReleased']) await cdp('Input.dispatchMouseEvent', { type, x: r.x, y: r.y, button: 'left', clickCount: 1 });
  await sleep(150);
  return r;
}
async function focus(selector, index = 0) { await js(`document.querySelectorAll(${JSON.stringify(selector)})[${index}].focus()`); }
const currentScene = () => js(`window.ENGINE.state().scene`);
const sceneId = () => js(`document.querySelector('.av-scene').dataset.scene`);
const blockTypes = () => js(`[...document.querySelectorAll('.av-block')].map(b => b.dataset.type)`);

async function measure() {
  return js(`(() => {
    const c = document.querySelector('.av-scene');
    const iw = innerWidth, ih = innerHeight;
    const outside = [];
    document.querySelectorAll('.av-root *, .av-nb *').forEach(e => {
      if (e.closest('dialog')) return;
      const b = e.getBoundingClientRect();
      if (b.width === 0 || b.height === 0) return;
      if (getComputedStyle(e).visibility === 'hidden') return;
      if (b.right > iw + 1 || b.left < -1) outside.push((e.className && e.className.baseVal === undefined ? e.className : e.tagName) + ' x=' + Math.round(b.left) + '..' + Math.round(b.right));
    });
    // Text cut inside its own element
    const clipped = [];
    document.querySelectorAll('.av-scene *').forEach(e => {
      const s = getComputedStyle(e);
      if (e.children.length === 0 && e.textContent.trim() && e.scrollWidth > e.clientWidth + 1 && s.overflow !== 'visible' && e.tagName !== 'INPUT' && e.tagName !== 'TEXTAREA') clipped.push(e.className || e.tagName);
    });
    return { iw, ih, sceneScroll: c.scrollHeight - c.clientHeight, pageScroll: document.documentElement.scrollWidth - iw, outside: outside.slice(0, 8), clipped: clipped.slice(0, 8) };
  })()`);
}

// Interaction of each scene, by the type of the blocks. Returns a record of what it did.
async function interact(theme, width) {
  const done = [];
  const blocks = await blockTypes();
  for (const t of blocks) {
    if (t === 'choice') {
      const already = await js(`!!document.querySelector('.av-option.av-chosen')`);
      if (already) { done.push('prediction answered already'); continue; }
      // lock: arrow and space must not pass
      const before = await currentScene();
      await key('ArrowRight'); await js(`document.activeElement && document.activeElement.blur()`); await key(' ');
      const after = await currentScene();
      done.push(before === after ? 'lock ok (arrow and space)' : 'LOCK ' + FAIL);
      const n = await js(`document.querySelectorAll('.av-option').length`);
      const correct = await js(`(() => { const ops = window.PHASE.scenes[window.ENGINE.state().scene].blocks.find(b => b.type==='choice').options; return ops.findIndex(o => o.correct); })()`);
      // light: answers a wrong option (shows both explanations). dark: answers the correct one.
      const i = theme === 'light' ? (correct === 0 ? 1 : 0) : correct;
      await click('.av-option', i);
      await sleep(450);
      done.push('answered option ' + (i + 1) + ' of ' + n + (i === correct ? ' (correct)' : ' (wrong)'));
    } else if (t === 'race') {
      await focus('.av-clock input'); await key('Home'); await sleep(100);
      const zero = await js(`document.querySelector('.av-lane-num').textContent`);
      await key('End'); await sleep(200);
      const end = await js(`[...document.querySelectorAll('.av-lane-num')].map(e=>e.textContent).join(' | ')`);
      done.push('clock Home: ' + zero + ' / End: ' + end);
    } else if (t === 'sort') {
      const n = await js(`document.querySelectorAll('.av-tray .av-card').length`);
      if (!n) done.push('sort: no card in the tray: ' + FAIL);
      for (let k = 0; k < n; k++) {
        const right = await js(`(() => { const c = window.PHASE.scenes[window.ENGINE.state().scene].blocks.find(b => b.type === 'sort'); const lab = document.querySelector('.av-tray .av-card .av-card-label').textContent; const card = c.cards.find(x => lab === x.label); return c.boxes.findIndex(z => z.id === card.box); })()`);
        if (k === 0) { await click('.av-tray .av-card', 0); const nz = await js(`document.querySelectorAll('.av-zone').length`); await click('.av-zone', (right + 1) % nz); done.push('deliberate mistake: ' + (await js(`document.querySelector('.av-feedback').innerText`)).slice(0, 60)); }
        await click('.av-tray .av-card', 0);
        await click('.av-zone', right);
        await sleep(500);
      }
      const rest = await js(`document.querySelectorAll('.av-tray .av-card').length`);
      done.push('cards placed: ' + n + ', left ' + rest);
      if (rest) done.push('sort: cards left in the tray: ' + FAIL);
    } else if (t === 'loop') {
      await sleep(1800);
      await click('.av-loop-buttons button', 0); await sleep(1800);
      await click('.av-loop-buttons button', 1); await sleep(10 * 800 + 800);
      const tot = await js(`[...document.querySelectorAll('.av-total-num')].map(e=>e.textContent).join(' | ')`);
      done.push('passes and total: ' + tot);
    } else if (t === 'lab') {
      const npre = await js(`document.querySelectorAll('.av-preset').length`);
      const readings = [];
      for (let k = 0; k < npre; k++) {
        await click('.av-preset', k); await sleep(900);
        readings.push(await js(`document.querySelector('.av-preset:nth-child(${k + 1})').textContent + ' => ' + [...document.querySelectorAll('.av-bar-calc, .av-readout-calc')].map(e=>e.textContent).join(' | ')`));
      }
      const nsl = await js(`document.querySelectorAll('.av-block-lab input[type=range]').length`);
      for (let k = 0; k < nsl; k++) {
        await focus('.av-block-lab input[type=range]', k);
        await key('End');
        readings.push('control ' + (k + 1) + ' moved: ' + await js(`[...document.querySelectorAll('.av-control-value')].map(e=>e.textContent).join(' | ')`));
      }
      // back to the last preset so the screenshot shows a known case
      if (npre) { await click('.av-preset', npre - 1); await sleep(900); }
      done.push(...readings);
    } else if (t === 'derivation') {
      let k = 0;
      while (!(await js(`document.querySelector('.av-steps-actions button').disabled`)) && k < 20) { await click('.av-steps-actions button'); k++; await sleep(500); }
      done.push('steps shown: ' + (await js(`document.querySelectorAll('.av-step').length`)));
    } else if (t === 'guess') {
      await focus('.av-guess textarea');
      await cdp('Input.insertText', { text: 'Test guess.' });
      // No click on save: the text must go into the answers anyway.
      const noClick = await js(`JSON.stringify(window.ENGINE.answers()).includes('Test guess.')`);
      done.push(noClick ? 'guess saved without click' : 'guess without click not saved: ' + FAIL);
      await click('.av-guess-actions button');
      done.push('guess: ' + await js(`document.querySelector('.av-guess-actions .av-hint').textContent`));
    } else if (t === 'boxes') {
      done.push('boxes: read only');
    } else {
      // New component without a branch here: the check fails until someone writes the branch.
      done.push('component "' + t + '" without an interaction branch: ' + FAIL);
    }
  }
  await js(`document.activeElement && document.activeElement.blur()`);
  await sleep(300);
  return done;
}

// ---------- Notebook ----------
const nbOpen = () => js(`document.querySelector('.av-nb') ? document.querySelector('.av-nb').dataset.open === 'true' : null`);
const nbNote = () => js(`JSON.parse(localStorage.getItem('visual-learning:notes:' + window.PHASE.id) || 'null')`);
// A drag on the drawing editor, with pointer events sent in the page. With the mouse events of the
// DevTools protocol, headless Chrome draws the arrow but Excalidraw does not bind it to the boxes.
// Pointer events from the page bind it, like a real mouse (checked by hand in the app, 18/12/2026).
async function drag(a, b) {
  await js(`(async () => {
    const c = [...document.querySelectorAll('.av-nb-overlay canvas')].pop();
    const ev = (t, x, y, buttons) => c.dispatchEvent(new PointerEvent(t, { clientX: x, clientY: y, buttons, button: 0, pointerId: 1, pointerType: 'mouse', isPrimary: true, bubbles: true, cancelable: true }));
    const sl = (ms) => new Promise((r) => setTimeout(r, ms));
    const a = ${JSON.stringify(a)}; const b = ${JSON.stringify(b)};
    ev('pointermove', a[0], a[1], 0); await sl(100); ev('pointerdown', a[0], a[1], 1);
    for (let k = 1; k <= 16; k++) { ev('pointermove', a[0] + (b[0] - a[0]) * k / 16, a[1] + (b[1] - a[1]) * k / 16, 1); await sl(16); }
    await sl(100);
    ev('pointerup', b[0], b[1], 0);
    window.dispatchEvent(new PointerEvent('pointerup', { clientX: b[0], clientY: b[1], pointerId: 1, bubbles: true }));
    await sl(250);
  })()`);
}
// Types text key by key, like a keyboard (Excalidraw reads keydown and input).
async function typeKeys(text) {
  for (const ch of text) {
    await cdp('Input.dispatchKeyEvent', { type: 'keyDown', key: ch, text: ch });
    await cdp('Input.dispatchKeyEvent', { type: 'keyUp', key: ch });
  }
  await sleep(120);
}
// The Excalidraw elements of the open drawing editor.
const xdElements = () => js(`(() => { const o = document.querySelector('.av-nb-overlay'); const api = o && o.excalidrawAPI && o.excalidrawAPI(); return api ? JSON.parse(JSON.stringify(api.getSceneElements())) : null; })()`);
const xdWait = async () => { for (let k = 0; k < 40 && !(await js(`!!(document.querySelector('.av-nb-overlay') && document.querySelector('.av-nb-overlay').excalidrawAPI && document.querySelector('.av-nb-overlay').excalidrawAPI())`)); k++) await sleep(100); await sleep(300); };

// Import in file mode: append after the existing blocks, ask before a file of another study or phase, offer undo.
const importDir = mkdtempSync(join(process.env.TMPDIR || tmpdir(), 'vl-import-'));
async function setFile(path) {
  const r = await cdp('Runtime.evaluate', { expression: `document.querySelector('.av-nb input[type=file]')` });
  await cdp('DOM.setFileInputFiles', { files: [path], objectId: r.result.objectId });
  await sleep(400);
}
async function importCheck(ok) {
  const ids = async () => ((await nbNote()) || { blocks: [] }).blocks.map((b) => b.id);
  const before = await ids();
  const page = await js(`window.VL_PAGE || {}`);
  const fileA = join(importDir, 'same-phase.json');
  writeFileSync(fileA, JSON.stringify({ version: 1, study: page.study, phase: page.phase, blocks: [{ id: before[0], type: 'text', scene: null, data: { text: 'Importada A' } }] }));
  await js(`window.__confirms = []; window.confirm = (m) => { window.__confirms.push(m); return true; }`);
  await setFile(fileA);
  let note = await nbNote();
  let now = note.blocks.map((b) => b.id);
  ok(now.length === before.length + 1 && before.every((id, i) => now[i] === id) && note.blocks[now.length - 1].data.text === 'Importada A' && now[now.length - 1] !== before[0]
    && (await js(`window.__confirms.length`)) === 0, 'import appends the blocks after the existing ones, with a new id on a clash, and asks nothing for the same phase');
  ok(await js(`!!document.querySelector('.av-nb-undo-row button')`), 'import offers the undo row');
  if (await js(`!!document.querySelector('.av-nb-undo-row button')`)) { await click('.av-nb-undo-row button'); await sleep(250); }
  ok(JSON.stringify(await ids()) === JSON.stringify(before), 'undo of an import removes the imported blocks');
  const fileB = join(importDir, 'other-phase.json');
  writeFileSync(fileB, JSON.stringify({ version: 1, study: 'other-study', phase: 9, blocks: [{ type: 'text', data: { text: 'Importada B' } }] }));
  await js(`window.confirm = (m) => { window.__confirms.push(m); return false; }`);
  await setFile(fileB);
  ok(JSON.stringify(await ids()) === JSON.stringify(before) && (await js(`window.__confirms.length`)) === 1, 'import of another study or phase asks first, and "cancel" changes nothing');
  await js(`window.confirm = (m) => { window.__confirms.push(m); return true; }`);
  await setFile(fileB);
  note = await nbNote();
  ok(note.blocks.length === before.length + 1 && note.blocks[note.blocks.length - 1].data.text === 'Importada B' && note.study === page.study && note.phase === page.phase, 'import of another study or phase after "OK" appends, and keeps the study and phase of the page');
  if (await js(`!!document.querySelector('.av-nb-undo-row button')`)) { await click('.av-nb-undo-row button'); await sleep(250); }
  ok(JSON.stringify(await ids()) === JSON.stringify(before) && !nativeDialogs.length, 'notebook back to its blocks, no native dialog left open');
}

async function notebookCheck(theme, width, folder) {
  const out = { done: [], problems: [] };
  const bad = (msg) => { out.problems.push(msg); out.done.push(msg + ': ' + FAIL); };
  const ok = (cond, msg) => { if (cond) out.done.push(msg); else bad(msg); };
  if (!(await js(`!!document.querySelector('.av-nb')`))) { bad('notebook not mounted'); return out; }
  const walkEnd = await currentScene();
  await js(`localStorage.removeItem('visual-learning:notes:' + window.PHASE.id); localStorage.removeItem('visual-learning:notebook-open:' + window.PHASE.id)`);
  await open();
  ok((await nbOpen()) === false, 'closed by default');
  let m = await measure();
  ok(m.pageScroll <= 0 && !m.outside.length, 'closed: no horizontal overflow' + (m.outside.length ? ' (' + m.outside.join(', ') + ')' : ''));
  await js(`document.activeElement && document.activeElement.blur()`);
  await key('n'); await sleep(350);
  ok((await nbOpen()) === true, 'N opens');
  await focus('.av-nb-close'); await key('n'); await sleep(200);
  ok((await nbOpen()) === true && await js(`document.querySelector('.av-nb-close').getAttribute('aria-keyshortcuts') === 'Escape'`), 'close button: N does nothing there and only Escape is announced');

  // Engine keys do nothing while the learner works in the notebook (scene 3 is open and not locked after the walk).
  await js(`window.ENGINE.goTo(2)`); await sleep(200);
  const before = await currentScene();
  await click('.av-nb [data-add="text"]');
  await cdp('Input.insertText', { text: 'Nota de teste: **memória** decide, $t = B/BW$' });
  for (const k of ['r', 'p', 'n', ' ', 'ArrowRight', 'ArrowLeft']) await key(k);
  const typed = await js(`document.activeElement.value || ''`);
  await focus('.av-nb [data-add="math"]');
  for (const k of ['ArrowRight', 'ArrowLeft', 'n']) await key(k);
  ok((await currentScene()) === before && (await nbOpen()) && typed.endsWith('$t = B/BW$rpn '), 'engine keys and N inert in the notebook (scene ' + before + ', text "' + typed.slice(-12) + '")');
  // A click on the text opens edit mode again. Escape leaves edit mode first and keeps the notebook open (P3).
  await click('.av-nb .av-nb-block[data-type="text"] .av-nb-text');
  const reopened = await js(`document.activeElement.tagName === 'TEXTAREA'`);
  await key('Escape'); await sleep(150);
  if (!reopened) bad('click on a text block opens edit mode');
  ok((await nbOpen()) && await js(`!!document.querySelector('.av-nb-block[data-type="text"] .av-nb-text strong') && !!document.querySelector('.av-nb-block[data-type="text"] .av-nb-text math')`), 'text rendered (bold, inline math), Escape left edit mode only');

  await click('.av-nb [data-add="math"]');
  await cdp('Input.insertText', { text: 't = \\max\\left(\\frac{B}{BW}, \\frac{F}{P}\\right)' });
  await sleep(100);
  const preview = await js(`!!document.querySelector('.av-nb-math-edit .av-nb-math math')`);
  await key('Escape'); await sleep(150);
  ok(preview && await js(`!!document.querySelector('.av-nb-block[data-type="math"] .av-nb-math math mfrac')`), 'formula rendered as MathML');

  // Drawing: the Excalidraw editor opens over the page. An empty drawing goes away when it closes.
  await click('.av-nb [data-add="canvas"]'); await xdWait();
  const opened = await js(`!!document.querySelector('.av-nb-overlay .excalidraw') && document.querySelector('.av-shell').inert === true`);
  await click('.av-nb-xd-done'); await sleep(400);
  ok(opened && await js(`!document.querySelector('.av-nb-overlay') && !document.querySelector('.av-nb-block[data-type="canvas"]') && !(JSON.parse(localStorage.getItem('visual-learning:notes:' + window.PHASE.id)) || { blocks: [] }).blocks.some((b) => b.type === 'canvas')`),
    'the drawing editor opens over the page, and an empty drawing goes away when it closes');
  await click('.av-nb [data-add="canvas"]'); await xdWait();
  const [W, H] = await js(`[innerWidth, innerHeight]`);
  // Right of the properties panel that Excalidraw shows on the left of a wide screen.
  const box1 = [[W * 0.3, H * 0.42], [W * 0.5, H * 0.52]];
  const box2 = [[W * 0.68, H * 0.42], [W * 0.9, H * 0.52]];
  const mid = (bx) => [(bx[0][0] + bx[1][0]) / 2, (bx[0][1] + bx[1][1]) / 2];
  // The editor opens with the box tool. Enter writes in the selected box. Escape ends the text.
  const startTool = await js(`document.querySelector('.av-nb-overlay').excalidrawAPI().getAppState().activeTool.type`);
  ok(startTool === 'rectangle', 'a new drawing opens with the box tool');
  // With nothing selected, so the keys cannot move a shape. P picks the pen tool in Excalidraw, R gives the box back.
  const sceneBefore = await currentScene();
  for (const k of ['ArrowRight', 'ArrowLeft', 'n', 'p']) await key(k);
  ok((await currentScene()) === sceneBefore && await js(`!!document.querySelector('.av-nb-overlay')`), 'engine keys and N inert while the drawing editor is open');
  await key('r');
  await drag(box1[0], box1[1]);
  await key('Enter'); await typeKeys('Pesos'); await key('Escape');
  await key('r');
  await drag(box2[0], box2[1]);
  await key('Enter'); await typeKeys('GPU'); await key('Escape');
  // An arrow from the middle of one box to the middle of the other binds to both (the boxes have a fill).
  await key('a');
  await drag(mid(box1), mid(box2));
  let els = await xdElements();
  const textOf = (all, shape) => { const t = all.find((e) => e.type === 'text' && e.containerId === shape.id); return t ? t.text : null; };
  const rects = (els || []).filter((e) => e.type === 'rectangle');
  const r1 = rects.find((r) => textOf(els, r) === 'Pesos');
  const r2 = rects.find((r) => textOf(els, r) === 'GPU');
  const arrow = (els || []).find((e) => e.type === 'arrow');
  ok(!!(r1 && r2 && arrow && arrow.startBinding && arrow.endBinding && arrow.startBinding.elementId === r1.id && arrow.endBinding.elementId === r2.id),
    'drew two boxes with text and one arrow bound to both' + (r1 && r2 && arrow && arrow.startBinding && arrow.endBinding ? '' : ' (' + (els || []).map((e) => e.type + (e.containerId ? '@' : '') + (e.text ? ':' + e.text : '') + (e.startBinding ? '<' : '') + (e.endBinding ? '>' : '')).join(' ') + ')'));
  // Move the second box: the arrow follows it.
  await key('Escape'); await key('v');
  const endBefore = arrow ? arrow.x + arrow.points[arrow.points.length - 1][0] : 0;
  const grab = [mid(box2)[0] + (box2[1][0] - box2[0][0]) * 0.3, mid(box2)[1] + (box2[1][1] - box2[0][1]) * 0.3];
  await drag(grab, [grab[0], grab[1] + H * 0.15]);
  els = await xdElements();
  const moved = (els || []).find((e) => e.type === 'arrow');
  const endAfter = moved ? [moved.x + moved.points[moved.points.length - 1][0], moved.y + moved.points[moved.points.length - 1][1]] : null;
  ok(!!(moved && endAfter && moved.endBinding && endAfter[1] > (arrow ? arrow.y : 0) + 20), 'the arrow follows a moved box (end ' + Math.round(endBefore) + ' -> ' + (endAfter ? endAfter.map(Math.round).join(',') : '?') + ')');
  // Escape first clears the selection, then closes the editor (P3).
  await key('Escape'); await key('Escape'); await sleep(1300);
  let note = await nbNote();
  const cv = note && note.blocks.find((b) => b.type === 'canvas');
  const saved = cv && Array.isArray(cv.data.elements) ? cv.data.elements : [];
  ok(await js(`!document.querySelector('.av-nb-overlay') && document.querySelector('.av-shell').inert === false`) && saved.filter((e) => e.type === 'rectangle').length === 2 && saved.some((e) => e.type === 'arrow' && e.startBinding && e.endBinding),
    'Escape closes the editor and the note keeps the boxes and the bound arrow');
  ok(await js(`!!document.querySelector('.av-nb-block[data-type="canvas"] .av-nb-frame svg')`), 'the panel shows a preview of the drawing');
  ok(await js(`document.querySelector('.av-nb-status').dataset.save === 'saved_local'`), 'save state: saved on this device (file mode)');
  ok(await js(`!/--sw:|--c:/.test(document.querySelector('.av-nb').innerHTML)`), 'notebook custom properties have the --av- prefix');
  await js(`document.activeElement && document.activeElement.blur()`); await sleep(200);
  writeFileSync(join(folder, 'nb-open.png'), Buffer.from((await cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
  m = await measure();
  ok(m.pageScroll <= 0 && !m.outside.length, 'open: no horizontal overflow' + (m.outside.length ? ' (' + m.outside.join(', ') + ')' : ''));

  // The batch scene must not scroll with the notebook docked at 1280 x 800.
  const iBatch = await js(`window.PHASE.scenes.findIndex(c => c.id === 'batch')`);
  if (width >= 1280 && iBatch >= 0) {
    await js(`window.ENGINE.goTo(${iBatch})`); await sleep(500);
    const docked = await js(`getComputedStyle(document.querySelector('.av-nb')).position !== 'fixed'`);
    const npre = await js(`document.querySelectorAll('.av-preset').length`);
    const scrolls = [];
    for (let k = 0; k < Math.max(1, npre); k++) {
      if (npre) { await click('.av-preset', k); await sleep(900); }
      scrolls.push((await measure()).sceneScroll);
    }
    writeFileSync(join(folder, 'nb-batch-docked.png'), Buffer.from((await cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
    ok(docked && scrolls.every((v) => v <= 2), 'batch scene with the docked notebook: scroll ' + scrolls.join(', ') + ' px');
  }

  // Reload: the note and the open state come back.
  await open(); await sleep(200);
  note = await nbNote();
  const types = note ? note.blocks.map((b) => b.type).join(',') : '';
  for (let k = 0; k < 30 && !(await js(`!!document.querySelector('.av-nb-block[data-type="canvas"] .av-nb-frame svg')`)); k++) await sleep(100);
  ok((await nbOpen()) === true && types === 'text,math,canvas' && await js(`!!document.querySelector('.av-nb-block[data-type="canvas"] .av-nb-frame svg') && /Pesos/.test(document.querySelector('.av-nb-block[data-type="canvas"] .av-nb-canvas').getAttribute('aria-label')) && !!document.querySelector('.av-nb-math math')`), 'after reload: open, blocks ' + types + ', drawing and formula back');
  if (theme === 'light' && width === 1280) await importCheck(ok);
  // Collapse with N from the page.
  await js(`document.activeElement && document.activeElement.blur()`);
  await key('n'); await sleep(350);
  ok((await nbOpen()) === false, 'N collapses');
  await sleep(400);
  const afterClose = await measure();
  ok(afterClose.sceneScroll <= 2, 'scene ' + (await sceneId()) + ' after collapse: scroll ' + afterClose.sceneScroll + ' px');
  // Back to the scene where the walk ended, so the return check below reads the same state as before.
  await js(`window.ENGINE.goTo(${walkEnd})`); await sleep(300);
  writeFileSync(join(folder, 'nb-closed.png'), Buffer.from((await cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
  m = await measure();
  ok(m.pageScroll <= 0 && !m.outside.length, 'collapsed: no horizontal overflow' + (m.outside.length ? ' (' + m.outside.join(', ') + ')' : ''));
  return out;
}

const report = { page, when: new Date().toISOString(), configs: [], return: null, pause: null, consoleErrors };
const texts = [];
const configs = [['light', 1280, 800], ['dark', 1280, 800], ['light', 400, 860], ['dark', 400, 860]];
rmSync(outDir, { recursive: true, force: true });

for (const [theme, width, height] of configs) {
  const folder = join(outDir, `${theme}-${width}`);
  mkdirSync(folder, { recursive: true });
  await cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 });
  await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme }, { name: 'prefers-reduced-motion', value: 'no-preference' }] });
  await open();
  await js(`localStorage.clear()`);
  await open();
  const total = await js(`window.PHASE.scenes.length`);
  const rec = { theme, width, height, scenes: [] };
  for (let i = 0; i < total; i++) {
    const id = await sceneId();
    const idx = await currentScene();
    await sleep(600);
    const done = await interact(theme, width);
    const m = await measure();
    const name = `${String(i + 1).padStart(2, '0')}-${id}.png`;
    const shot = await cdp('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(folder, name), Buffer.from(shot.data, 'base64'));
    if (theme === 'light' && width === 1280) texts.push(`### ${i + 1} ${id}\n\n` + (await js(`document.querySelector('.av-scene').innerText`)).replace(/\n{2,}/g, '\n') + '\n');
    rec.scenes.push({ i: i + 1, id, idx, done, measure: m, screenshot: join(folder, name) });
    // advance: alternate arrow, space and click on the button
    if (i < total - 1) {
      const mode = i % 3;
      if (mode === 0) await key('ArrowRight');
      else if (mode === 1) { await js(`document.activeElement && document.activeElement.blur()`); await key(' '); }
      else await click('.av-controls .av-bt-strong');
      await sleep(300);
      const next = await currentScene();
      if (next !== i + 1) rec.scenes[rec.scenes.length - 1].advance = FAIL + ' (' + ['arrow', 'space', 'click'][mode] + ')';
    }
  }
  rec.notebook = await notebookCheck(theme, width, folder);
  report.configs.push(rec);
}

// Return: reload and check the saved scene and answers.
await open();
const back = await currentScene();
await key('ArrowLeft'); await sleep(200);
const backLeft = await currentScene();
const iChoice = await js(`window.PHASE.scenes.findIndex(c => (c.blocks||[]).some(b => b.type === 'choice'))`);
await click('.av-progress li button', Math.max(0, iChoice)); await sleep(300);
const answer1 = await js(`document.querySelector('.av-option.av-chosen') ? document.querySelector('.av-option.av-chosen').innerText : null`);
const fbRestored = await js(`!!document.querySelector('.av-feedback')`);
report.return = { sceneOnReload: back, afterLeftArrow: backLeft, answerOfScene1: answer1, explanationVisible: fbRestored };
// The engine keys act on an SVG of the scene: only the notebook keeps its SVG keys (P9).
await js(`window.ENGINE.goTo(1)`); await sleep(300);
await js(`(() => { const sv = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); sv.setAttribute('tabindex', '0'); sv.setAttribute('width', '10'); sv.setAttribute('height', '10'); document.querySelector('.av-scene').appendChild(sv); sv.focus(); })()`);
const svgBefore = await currentScene();
await key('ArrowRight'); await sleep(200);
report.svgKeys = { before: svgBefore, after: await currentScene() };

// Pause, replay and reduced motion: only when the phase has a race or a loop.
const indexOf = (type) => js(`window.PHASE.scenes.findIndex(c => (c.blocks||[]).some(b => b.type === '${type}'))`);
const iRace = await indexOf('race');
const iLoop = await indexOf('loop');
if (iRace >= 0) {
  await click('.av-progress li button', iRace); await sleep(700);
  const a1 = await js(`document.querySelector('.av-clock-text').textContent`);
  await key('p'); await sleep(800);
  const a2 = await js(`document.querySelector('.av-clock-text').textContent`);
  await sleep(600);
  const a3 = await js(`document.querySelector('.av-clock-text').textContent`);
  await key('p'); await sleep(600);
  const a4 = await js(`document.querySelector('.av-clock-text').textContent`);
  await click('.av-controls .av-bt-light', 0); await sleep(200);
  const a5 = await js(`document.querySelector('.av-clock-text').textContent`);
  report.pause = { before: a1, paused: a2, pausedLater: a3, resumed: a4, afterReplay: a5, ok: a2 === a3 && a4 !== a3 };
} else {
  report.pause = { ok: null, note: 'the phase has no race: pause not checked' };
}
await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
report.reduced = {};
if (iRace >= 0) { await click('.av-progress li button', iRace); await sleep(200); report.reduced.clock = await js(`document.querySelector('.av-clock-text').textContent`); }
if (iLoop >= 0) { await click('.av-progress li button', iLoop); await sleep(200); report.reduced.loopMeter = await js(`document.querySelector('.av-meter-text').textContent`); }
// Answer export: the function exists and brings the answered scenes.
report.export = await js(`(() => { const r = window.ENGINE.answers(); return { phase: r.phase, scenes: r.scenes.length, choices_with_label: r.scenes.filter(c => c.extras && c.extras.choice).length, choices: r.scenes.filter(c => c.answer != null).length }; })()`);

writeFileSync(join(outDir, 'report.json'), JSON.stringify(report, null, 2));
writeFileSync(join(outDir, 'texts.txt'), texts.join('\n'));
const problems = [];
report.configs.forEach((c) => c.scenes.forEach((s) => {
  if (s.measure.sceneScroll > 2) problems.push(`${c.theme}-${c.width} scene ${s.i} scrolls ${s.measure.sceneScroll}px`);
  if (s.measure.pageScroll > 0) problems.push(`${c.theme}-${c.width} scene ${s.i} scrolls horizontally`);
  if (s.measure.outside.length) problems.push(`${c.theme}-${c.width} scene ${s.i} outside the screen: ${s.measure.outside.join(', ')}`);
  if (s.measure.clipped.length) problems.push(`${c.theme}-${c.width} scene ${s.i} clipped text: ${s.measure.clipped.join(', ')}`);
  if (s.advance) problems.push(`${c.theme}-${c.width} scene ${s.i} advance ${s.advance}`);
  s.done.forEach((f) => { if (f.includes(FAIL)) problems.push(`${c.theme}-${c.width} scene ${s.i}: ${f}`); });
}));
if (report.pause && report.pause.ok === false) problems.push('pause did not hold the animation');
if (!report.export || !report.export.scenes) problems.push('answer export is empty');
else if (report.export.choices_with_label < report.export.choices) problems.push('answer export without a label in a prediction');
report.configs.forEach((c) => (c.notebook ? c.notebook.problems : []).forEach((p) => problems.push(`${c.theme}-${c.width} notebook: ${p}`)));
if (consoleErrors.length) problems.push('console errors: ' + consoleErrors.join(' / '));
if (report.svgKeys.after !== report.svgKeys.before + 1) problems.push('engine keys do not act on an SVG of the scene: ' + JSON.stringify(report.svgKeys));
if (nativeDialogs.length) problems.push('native dialogs opened: ' + nativeDialogs.join(' / '));
console.log(JSON.stringify({ return: report.return, pause: report.pause, reduced: report.reduced, notebook: report.configs.map((c) => [c.theme + '-' + c.width, c.notebook && c.notebook.done]) }, null, 1));
console.log(problems.length ? 'PROBLEMS:\n' + problems.join('\n') : 'No layout, lock, advance or console problems.');
ws.close();
chrome.kill();
await sleep(300);
rmSync(profile, { recursive: true, force: true });
rmSync(importDir, { recursive: true, force: true });
process.exit(problems.length ? 1 : 0);
