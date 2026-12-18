// Check of the local server (scripts/serve.py) and the study dashboard (lib/dashboard.*).
// Node 22+ (global fetch and WebSocket). No dependencies. Never touches the real ~/.visual-learning:
// it copies ~/.visual-learning/studies into a temporary VL_HOME and runs the server on it.
//
// Usage: node scripts/check_server.mjs [screenshot-folder]
//   default folder: $TMPDIR/visual-learning-check-server
//
// 1. API: every route, the error cases (bad slug, "..", phase not a number, body over 5 MB,
//    invalid note, no Content-Length), Cache-Control of the API.
// 2. Round trip: PUT a note with text, math and canvas blocks, stop the server, start it,
//    GET the note, and find the file under the correct study and phase.
// 3. Dashboard in headless Chrome over CDP: list, study and planned-phase views, light and dark,
//    1280 and 400 px, full-page screenshots; console errors, failed loads, horizontal overflow,
//    and the P13 rule (why_wrong hidden until the treating phase has progress, instruction never).
// 4. study.py notes prints the saved note.
// Exits 1 on any failure.
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, rmSync, cpSync, existsSync, mkdtempSync, readdirSync, symlinkSync, statSync } from 'node:fs';
import { resolve, join, dirname } from 'node:path';
import { tmpdir, homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import net from 'node:net';
import http from 'node:http';
import vm from 'node:vm';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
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
const PY = 'python3';
const REAL = join(homedir(), '.visual-learning', 'studies');
const STUDY = 'inferencia-llm';
const shotDir = resolve(process.argv[2] || join(process.env.TMPDIR || tmpdir(), 'visual-learning-check-server'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const failures = [];
// Guard: the whole check must end in 4 minutes.
setTimeout(() => { console.log('FAILED: the check took more than 4 minutes'); process.exit(1); }, 240000).unref();
const passes = [];
function check(ok, name, detail) {
  if (ok) passes.push(name);
  else failures.push(name + (detail !== undefined ? ' -> ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 300) : ''));
  return ok;
}

// ---------- Temporary homes ----------
const home = mkdtempSync(join(process.env.TMPDIR || tmpdir(), 'vl-home-'));
const emptyHome = mkdtempSync(join(process.env.TMPDIR || tmpdir(), 'vl-empty-'));
mkdirSync(join(home, 'studies'), { recursive: true });
if (existsSync(REAL)) cpSync(REAL, join(home, 'studies'), { recursive: true });
if (!existsSync(join(home, 'studies', STUDY, 'plan.json'))) {
  console.error(`The check needs the study ${STUDY} in ${REAL}.`);
  process.exit(2);
}
const studyDir = join(home, 'studies', STUDY);
// Build the phase into the copy, so the served page has the engine and notebook of this checkout.
{
  const b = spawnSync(PY, [join(ROOT, 'scripts', 'build.py'), STUDY, '1'], { env: { ...process.env, VL_HOME: home }, encoding: 'utf8' });
  if (b.status !== 0) { console.error('build.py failed in the temporary copy:\n' + b.stdout + b.stderr); process.exit(2); }
}
// Start from a study with no learner data, whatever the real study holds today.
for (const sub of ['notes', 'progress']) rmSync(join(studyDir, sub), { recursive: true, force: true });
if (existsSync(join(studyDir, 'answers'))) for (const f of readdirSync(join(studyDir, 'answers'))) if (/^phase-\d+\.json$/.test(f)) rmSync(join(studyDir, 'answers', f));
// A pristine copy for the dashboard state before any learner data (no notes, no progress).
const pristineHome = mkdtempSync(join(process.env.TMPDIR || tmpdir(), 'vl-pristine-'));
cpSync(join(home, 'studies'), join(pristineHome, 'studies'), { recursive: true });
// A second study in English, to check the language switch.
spawnSync(PY, [join(ROOT, 'scripts', 'study.py'), 'new', 'kv-cache-en', 'I want to learn how the KV cache works', '--language', 'en'], { env: { ...process.env, VL_HOME: home } });
{
  const p = join(home, 'studies', 'kv-cache-en', 'plan.json');
  const plan = JSON.parse(readFileSync(p, 'utf8'));
  plan.topic = 'How the KV cache works';
  plan.created = '2026-12-01';
  plan.phases = [{ number: 1, title: 'Why a cache', status: 'planned', hook: 'Token 500 redoes the attention of the 499 before it.', learner_errors: [] }];
  writeFileSync(p, JSON.stringify(plan, null, 2));
}

// ---------- Server ----------
function freePort() {
  return new Promise((res) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
}
async function startServer(vlHome, port) {
  const proc = spawn(PY, [join(ROOT, 'scripts', 'serve.py'), '--port', String(port)], { env: { ...process.env, VL_HOME: vlHome }, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '';
  proc.stdout.on('data', (d) => { out += d; });
  proc.stderr.on('data', (d) => { out += d; });
  for (let i = 0; i < 100; i++) {
    if (out.includes('http://127.0.0.1:' + port)) return { proc, log: () => out };
    if (proc.exitCode !== null) break;
    await sleep(100);
  }
  throw new Error('serve.py did not start:\n' + out);
}
async function stopServer(s) {
  if (s.proc.exitCode !== null) return;
  const done = new Promise((r) => s.proc.once('exit', r));
  s.proc.kill('SIGTERM');
  await Promise.race([done, sleep(3000)]);
  if (s.proc.exitCode === null && s.proc.signalCode === null) { s.proc.kill('SIGKILL'); await done; }
}

// Raw HTTP: the path goes out as written ("..", "%2e%2e" stay), unlike fetch.
let PORT = 0;
function req(method, path, body, headers = {}) {
  return new Promise((res, rej) => {
    const data = body === undefined ? undefined : (typeof body === 'string' ? body : JSON.stringify(body));
    const h = { ...headers };
    if (data !== undefined && !('Content-Length' in h)) h['Content-Length'] = Buffer.byteLength(data);
    if (data !== undefined) h['Content-Type'] = 'application/json';
    const r = http.request({ host: '127.0.0.1', port: PORT, method, path, headers: h }, (resp) => {
      let buf = '';
      resp.setEncoding('utf8');
      resp.on('data', (c) => { buf += c; });
      resp.on('end', () => {
        let json = null;
        try { json = JSON.parse(buf); } catch (e) { /* not JSON */ }
        res({ status: resp.statusCode, headers: resp.headers, text: buf, json });
      });
    });
    r.on('error', rej);
    if (data !== undefined) r.write(data);
    r.end();
  });
}
// Headers only, with a large Content-Length: the server must refuse before it reads the body.
function rawHeadersOnly(path, length) {
  return new Promise((res) => {
    const sock = net.connect(PORT, '127.0.0.1', () => {
      sock.write(`PUT ${path} HTTP/1.1\r\nHost: 127.0.0.1:${PORT}\r\nContent-Type: application/json\r\nContent-Length: ${length}\r\n\r\n{"version":1,`);
    });
    let buf = '';
    sock.on('data', (d) => { buf += d; if (buf.includes('\r\n\r\n') && /"error"/.test(buf)) sock.end(); });
    sock.on('close', () => res(buf));
    sock.on('error', () => res(buf));
    setTimeout(() => sock.destroy(), 4000);
  });
}
const isEnglishError = (r) => r.json && typeof r.json.error === 'string' && /^[\x20-\x7E]+$/.test(r.json.error);

// ---------- Fixtures ----------
const plan = JSON.parse(readFileSync(join(studyDir, 'plan.json'), 'utf8'));
const phase2Error = ((plan.phases.find((p) => p.number === 2) || {}).learner_errors || [])[0];
let phaseDef = null;
{
  const code = readFileSync(join(studyDir, 'phases', 'phase-1', 'phase.js'), 'utf8');
  const ctx = { window: {} };
  vm.runInNewContext(code, ctx);
  phaseDef = ctx.window.PHASE;
}
const scenesFile = join(studyDir, 'dist', 'phase-1.scenes.json');
const scenesFromBuild = existsSync(scenesFile);
const sceneList = phaseDef.scenes.map((s) => ({ id: s.id, title: s.title, type: s.type || null, lock: !!s.lock }));

const NOTE = {
  version: 1, study: STUDY, phase: 1, updated_at: '2026-12-15T14:03:00Z',
  blocks: [
    { id: 'b-1a2b', type: 'text', scene: 'caixas', created_at: '2026-12-15T13:40:00Z', updated_at: '2026-12-15T13:41:00Z',
      data: { text: 'Três origens para os números:\n- **modelo**: pesos, bytes por peso\n- **GPU**: banda da memória, velocidade de cálculo\n- **carga**: batch\n\nErrei: achei que os 16 GB eram da GPU. Vêm do modelo. <script>alert(1)</script>' } },
    { id: 'b-3c4d', type: 'math', scene: 'ler-ou-calcular', created_at: '2026-12-15T13:45:00Z', updated_at: '2026-12-15T13:45:00Z',
      data: { latex: 't = \\max\\left(\\frac{B}{BW}, \\frac{F}{P}\\right)' } },
    { id: 'b-5e6f', type: 'canvas', scene: 'batch', created_at: '2026-12-15T13:50:00Z', updated_at: '2026-12-15T13:52:00Z',
      data: { width: 320, height: 200,
        nodes: [
          { id: 'n1', x: 12, y: 14, w: 108, h: 48, label: 'Pesos\n16,06 GB', color: 'blue' },
          { id: 'n2', x: 200, y: 14, w: 108, h: 48, label: 'GPU\n3,35 TB/s', color: 'gray' },
          { id: 'n3', x: 196, y: 136, w: 116, h: 48, label: 'Token\nB / passagem', color: 'green' },
          { id: 'n4', x: 20, y: 150, w: 90, h: 30, label: 'só leitura', style: 'plain' },
        ],
        edges: [{ id: 'e1', from: 'n1', to: 'n2', label: 'lê tudo' }, { id: 'e2', from: 'n2', to: 'n3', label: '1 passagem' }],
        strokes: [{ color: 'orange', width: 2, points: [[136, 30], [150, 18], [180, 20], [190, 32], [170, 46], [140, 42]] }] } },
  ],
};
const choice = (label, correct, correct_was) => ({ choice: { label, correct, correct_was } });
const EXTRAS = {
  gancho: choice('61,8 mil', false, '150 tokens/s'),
  'ler-ou-calcular': choice('Ler os pesos', true, 'Ler os pesos'),
  'dobro-calculo': choice('209', true, '209'),
  verificacao: choice('295', false, '153'),
  'gancho-fase-2': { text: phase2Error ? phase2Error.learner_answer : 'Custo porque é quando a leitura dos pesos do modelo acontece' },
};
const PROGRESS = { version: 1, phase_id: phaseDef.id, updated_at: '2026-12-15T14:03:00Z',
  state: { scene: phaseDef.scenes.length - 1, answers: { gancho: 'a', 'ler-ou-calcular': 'ler', 'dobro-calculo': 'b', verificacao: 'c' }, extras: EXTRAS } };
const ANSWERS = { phase: phaseDef.id, copied_at: '2026-12-15T14:03:30Z',
  scenes: Object.keys(EXTRAS).map((id) => ({ id, title: (phaseDef.scenes.find((s) => s.id === id) || {}).title, answer: PROGRESS.state.answers[id], extras: EXTRAS[id] })) };

const servers = [];
let ws = null;
let chrome = null;
const profile = join(process.env.TMPDIR || tmpdir(), 'vl-chrome-srv-' + process.pid);
try {
  // ======================= 1. API =======================
  PORT = await freePort();
  let srv = await startServer(home, PORT);
  servers.push(srv);

  let r = await req('GET', '/api/health');
  check(r.status === 200 && r.json && r.json.ok === true && r.json.version === 1, 'GET /api/health', r.text);
  check(r.headers['cache-control'] === 'no-store', 'API sends Cache-Control: no-store', r.headers['cache-control']);

  r = await req('GET', '/api/studies');
  const listed = Array.isArray(r.json) ? r.json.find((s) => s.id === STUDY) : null;
  check(r.status === 200 && listed && listed.topic && listed.language && Array.isArray(listed.phases), 'GET /api/studies lists the study', r.text);
  const p1 = listed && listed.phases.find((p) => p.number === 1);
  check(p1 && ['number', 'title', 'status', 'built', 'notes_blocks', 'has_progress', 'has_answers', 'updated_at', 'scenes'].every((k) => k in p1), 'list phase has the contract keys', p1);
  check(p1 && p1.built === true, 'phase 1 is built', p1);
  check(p1 && (scenesFromBuild ? Array.isArray(p1.scenes) : p1.scenes === null), 'phases[].scenes is the scenes file or null', p1 && p1.scenes);

  r = await req('GET', `/api/studies/${STUDY}`);
  check(r.status === 200 && r.json && r.json.plan && r.json.plan.id === STUDY && Array.isArray(r.json.phases), 'GET /api/studies/<study>', r.text);
  const d1 = r.json && r.json.phases.find((p) => p.number === 1);
  check(d1 && 'notes' in d1 && 'progress' in d1 && 'answers' in d1 && 'scenes' in d1, 'study detail phase has notes, progress, answers, scenes', d1);

  r = await req('GET', `/api/studies/${STUDY}/notes/1`);
  check(r.status === 200 && r.json && Array.isArray(r.json.blocks) && r.json.blocks.length === 0, 'GET notes of a phase with no notes is an empty note', r.text);
  r = await req('GET', `/api/studies/${STUDY}/progress/1`);
  check(r.status === 200 && r.json === null, 'GET progress with no file is null', r.text);
  r = await req('GET', `/api/studies/${STUDY}/answers/1`);
  check(r.status === 404 && isEnglishError(r), 'GET answers with no file is 404', r.text);

  r = await req('GET', '/');
  check(r.status === 200 && r.text.includes('/assets/dashboard.js') && !r.text.includes('OPTIONAL_ASSETS'), 'GET / is the dashboard', r.status);
  for (const a of ['dashboard.js', 'dashboard.css', 'engine.css']) {
    r = await req('GET', '/assets/' + a);
    check(r.status === 200, 'GET /assets/' + a, r.status);
  }
  r = await req('GET', `/studies/${STUDY}/phase-1`);
  check(r.status === 200 && /<html/i.test(r.text) && /text\/html/.test(r.headers['content-type']), 'GET /studies/<study>/phase-1 serves the page', r.status);

  // Errors
  const errorCases = [
    ['GET', '/api/studies/Bad_Slug', 400, 'bad slug'],
    ['GET', '/api/studies/bad.slug/notes/1', 400, 'slug with a dot'],
    ['GET', '/api/studies/../notes/1', 400, 'raw ".." as the study'],
    ['GET', '/api/studies/%2e%2e/notes/1', 400, 'encoded ".." as the study'],
    ['GET', '/api/studies/%2e%2e%2f%2e%2e%2fetc/notes/1', 400, 'encoded "../../etc"'],
    ['GET', `/api/studies/${STUDY}/notes/..%2f..%2fplan`, 400, 'encoded ".." as the phase'],
    ['GET', `/api/studies/${STUDY}/notes/abc`, 400, 'phase not a number'],
    ['GET', `/api/studies/${STUDY}/notes/%2B1`, 400, 'phase "+1"'],
    ['GET', `/api/studies/${STUDY}/notes/0`, 400, 'phase 0'],
    ['GET', `/api/studies/${STUDY}/notes/1.5`, 400, 'phase 1.5'],
    ['GET', `/api/studies/${STUDY}/progress/%201`, 400, 'phase " 1"'],
    ['GET', '/api/studies/no-such-study', 404, 'unknown study'],
    ['GET', '/api/studies/no-such-study/notes/1', 404, 'notes of an unknown study'],
    ['GET', `/api/studies/${STUDY}/secrets/1`, 404, 'unknown kind'],
    ['GET', '/api/nothing', 404, 'unknown API route'],
    ['PUT', '/api/studies', 405, 'PUT on the list'],
    ['DELETE', `/api/studies/${STUDY}/notes/1`, 405, 'DELETE a note'],
    ['PUT', `/api/studies/${STUDY}/answers/1`, 400, 'answers without scenes', { phase: 'x' }],
  ];
  for (const [m, p, want, name, body] of errorCases) {
    r = await req(m, p, body);
    check(r.status === want && isEnglishError(r), `error: ${name} -> ${want}`, `${r.status} ${r.text}`);
  }
  for (const [p, name] of [['/assets/serve.py', 'asset not on the allow list'], ['/assets/..%2fscripts%2fserve.py', 'encoded traversal in assets'], ['/assets/../scripts/serve.py', 'raw traversal in assets'],
    [`/studies/${STUDY}/phase-99`, 'phase page not built'], [`/studies/${STUDY}/phase-x`, 'phase page not a number'], ['/studies/..%2f..%2fetc/phase-1', 'phase page with traversal']]) {
    r = await req('GET', p);
    check(r.status >= 400 && r.status < 500 && !r.text.includes('import paths'), `error: ${name}`, `${r.status} ${r.text.slice(0, 80)}`);
  }
  // Invalid notes
  const okBlock = NOTE.blocks[0];
  const badNotes = [
    ['version 2', { ...NOTE, version: 2 }],
    ['no blocks', { version: 1 }],
    ['unknown block type', { version: 1, blocks: [{ ...okBlock, type: 'html' }] }],
    ['duplicate block id', { version: 1, blocks: [okBlock, okBlock] }],
    ['bad block id', { version: 1, blocks: [{ ...okBlock, id: '<b>' }] }],
    ['text block without text', { version: 1, blocks: [{ ...okBlock, data: {} }] }],
    ['math block without latex', { version: 1, blocks: [{ ...NOTE.blocks[1], data: { latex: 3 } }] }],
    ['red box', { version: 1, blocks: [{ ...NOTE.blocks[2], data: { ...NOTE.blocks[2].data, nodes: [{ ...NOTE.blocks[2].data.nodes[0], color: 'red' }], edges: [] } }] }],
    ['red stroke', { version: 1, blocks: [{ ...NOTE.blocks[2], data: { ...NOTE.blocks[2].data, strokes: [{ color: 'red', width: 2, points: [[1, 1]] }] } }] }],
    ['edge to a missing box', { version: 1, blocks: [{ ...NOTE.blocks[2], data: { ...NOTE.blocks[2].data, edges: [{ id: 'e1', from: 'n1', to: 'zz' }] } }] }],
    ['node without coordinates', { version: 1, blocks: [{ ...NOTE.blocks[2], data: { width: 320, height: 200, nodes: [{ id: 'n1', label: 'x' }], edges: [], strokes: [] } }] }],
    ['bad node style', { version: 1, blocks: [{ ...NOTE.blocks[2], data: { width: 320, height: 200, nodes: [{ id: 'n1', x: 1, y: 1, w: 2, h: 2, style: 'bold' }] } }] }],
    ['drawing elements not a list', { version: 1, blocks: [{ ...NOTE.blocks[2], data: { elements: {} } }] }],
    ['drawing element without type', { version: 1, blocks: [{ ...NOTE.blocks[2], data: { elements: [{ id: 'r1' }] } }] }],
    ['drawing element with a bad id', { version: 1, blocks: [{ ...NOTE.blocks[2], data: { elements: [{ id: '<r>', type: 'rectangle' }] } }] }],
    ['duplicate drawing element id', { version: 1, blocks: [{ ...NOTE.blocks[2], data: { elements: [{ id: 'r1', type: 'rectangle' }, { id: 'r1', type: 'text' }] } }] }],
    ['too many drawing elements', { version: 1, blocks: [{ ...NOTE.blocks[2], data: { elements: Array.from({ length: 5001 }, (_, i) => ({ id: 'e' + i, type: 'rectangle' })) } }] }],
    ['wrong study', { ...NOTE, study: 'other-study' }],
    ['wrong phase', { ...NOTE, phase: 2 }],
    ['scene not an id', { version: 1, blocks: [{ ...okBlock, scene: 5 }] }],
  ];
  for (const [name, body] of badNotes) {
    r = await req('PUT', `/api/studies/${STUDY}/notes/1`, body);
    check(r.status === 400 && isEnglishError(r), `invalid note: ${name} -> 400`, `${r.status} ${r.text}`);
  }
  r = await req('PUT', `/api/studies/${STUDY}/notes/1`, '{"version": 1, "blocks": [');
  check(r.status === 400 && isEnglishError(r), 'invalid JSON -> 400', r.text);
  r = await req('PUT', `/api/studies/${STUDY}/progress/1`, { version: 1, phase_id: 'x', state: 'no' });
  check(r.status === 400 && isEnglishError(r), 'invalid progress -> 400', r.text);
  const big = await rawHeadersOnly(`/api/studies/${STUDY}/notes/1`, 6 * 1024 * 1024);
  check(/^HTTP\/1\.[01] 413/.test(big) && /"error"/.test(big), 'body over 5 MB -> 413', big.slice(0, 120));
  const noLen = await new Promise((res) => {
    const sock = net.connect(PORT, '127.0.0.1', () => sock.write(`PUT /api/studies/${STUDY}/notes/1 HTTP/1.1\r\nHost: 127.0.0.1:${PORT}\r\nConnection: close\r\n\r\n`));
    let buf = ''; sock.on('data', (d) => { buf += d; }); sock.on('close', () => res(buf)); setTimeout(() => sock.destroy(), 3000);
  });
  check(/^HTTP\/1\.[01] 411/.test(noLen), 'PUT without Content-Length -> 411', noLen.slice(0, 80));
  const garbage = await new Promise((res) => {
    const sock = net.connect(PORT, '127.0.0.1', () => sock.write('GARBAGE\r\n\r\n'));
    let buf = ''; sock.on('data', (d) => { buf += d; }); sock.on('close', () => res(buf)); sock.on('error', () => res(buf)); setTimeout(() => sock.destroy(), 3000);
  });
  // A one-word request line is HTTP/0.9 for the base class: the answer has no status line, only the body.
  check(/\{"error": "Bad request/.test(garbage), 'bad request line gets a JSON error', garbage.slice(0, 120));
  // A refused PUT with a body must close the connection, so the body is never parsed as a request.
  const smuggled = await new Promise((res) => {
    const body = `GET /api/health HTTP/1.1\r\nHost: 127.0.0.1:${PORT}\r\n\r\n`;
    const sock = net.connect(PORT, '127.0.0.1', () => sock.write(`PUT /api/studies/${STUDY}/notes/abc HTTP/1.1\r\nHost: 127.0.0.1:${PORT}\r\nContent-Length: ${body.length}\r\n\r\n${body}`));
    let buf = ''; sock.on('data', (d) => { buf += d; }); sock.on('close', () => res(buf)); setTimeout(() => sock.destroy(), 3000);
  });
  check(/^HTTP\/1\.[01] 400/.test(smuggled) && (smuggled.match(/HTTP\/1\.[01] /g) || []).length === 1, 'refused PUT with a body gets one response and a close', smuggled.slice(0, 200));
  check(!existsSync(join(studyDir, 'notes', 'phase-1.json')), 'no invalid note reached the disk');
  // An Excalidraw drawing: the server keeps it, and study.py notes prints its words and its bound arrow.
  {
    const xd = { version: 1, blocks: [{ id: 'b-xd01', type: 'canvas', scene: 'batch', created_at: '2026-12-18T10:00:00Z', updated_at: '2026-12-18T10:01:00Z', data: { elements: [
      { id: 'r1', type: 'rectangle', x: 0, y: 0, width: 120, height: 60, boundElements: [{ id: 't1', type: 'text' }, { id: 'a1', type: 'arrow' }] },
      { id: 't1', type: 'text', x: 10, y: 20, width: 60, height: 20, text: 'Pesos', containerId: 'r1' },
      { id: 'r2', type: 'rectangle', x: 300, y: 0, width: 120, height: 60, boundElements: [{ id: 't2', type: 'text' }, { id: 'a1', type: 'arrow' }] },
      { id: 't2', type: 'text', x: 310, y: 20, width: 40, height: 20, text: 'GPU', containerId: 'r2' },
      { id: 'a1', type: 'arrow', x: 120, y: 30, width: 180, height: 0, points: [[0, 0], [180, 0]], startBinding: { elementId: 'r1' }, endBinding: { elementId: 'r2' } }] } }] };
    r = await req('PUT', `/api/studies/${STUDY}/notes/1`, xd);
    const back = await req('GET', `/api/studies/${STUDY}/notes/1`);
    check(r.status === 200 && back.json && back.json.blocks[0].data.elements.length === 5, 'PUT and GET an Excalidraw drawing', r.text);
    const sx = spawnSync(PY, [join(ROOT, 'scripts', 'study.py'), 'notes', STUDY, '1'], { env: { ...process.env, VL_HOME: home }, encoding: 'utf8' });
    check(sx.status === 0 && sx.stdout.includes('Excalidraw') && sx.stdout.includes('Pesos -> GPU'), 'study.py notes prints the words and arrows of an Excalidraw drawing', sx.stdout + sx.stderr);
    // Remove it again: the round trip below starts from no note.
    rmSync(join(studyDir, 'notes', 'phase-1.json'), { force: true });
  }
  r = await req('GET', '/api/health');
  check(r.status === 200, 'server still answers after the error cases');

  // Methods other than GET, HEAD and PUT get a JSON 405, not the HTML 501 of the base class.
  for (const m of ['OPTIONS', 'PATCH', 'POST']) {
    r = await req(m, `/api/studies/${STUDY}/notes/1`, m === 'OPTIONS' ? undefined : { version: 1, blocks: [] });
    check(r.status === 405 && isEnglishError(r), `${m} -> JSON 405`, `${r.status} ${r.text.slice(0, 80)}`);
  }
  // DNS rebinding: only Host 127.0.0.1:<port> or localhost:<port>, and on a write a matching Origin.
  r = await req('GET', '/api/studies', undefined, { Host: `evil.example:${PORT}` });
  check(r.status === 403 && isEnglishError(r), 'foreign Host -> 403', `${r.status} ${r.text.slice(0, 80)}`);
  r = await req('GET', '/', undefined, { Host: `127.0.0.1:${PORT + 1}` });
  check(r.status === 403 && isEnglishError(r), 'Host with another port -> 403', `${r.status} ${r.text.slice(0, 80)}`);
  r = await req('GET', '/api/health', undefined, { Host: `localhost:${PORT}` });
  check(r.status === 200, 'Host localhost:<port> is accepted', r.status);
  r = await req('PUT', `/api/studies/${STUDY}/notes/5`, { version: 1, blocks: [] }, { Origin: 'http://evil.example' });
  check(r.status === 403 && isEnglishError(r), 'write with a foreign Origin -> 403', `${r.status} ${r.text.slice(0, 80)}`);
  r = await req('PUT', `/api/studies/${STUDY}/notes/5`, { version: 1, blocks: [] }, { Origin: 'null' });
  check(r.status === 403, 'write with Origin null (file page) -> 403', r.status);
  r = await req('PUT', `/api/studies/${STUDY}/notes/5`, { version: 1, blocks: [] }, { Origin: `http://localhost:${PORT}` });
  check(r.status === 200, 'write with a matching Origin is accepted', `${r.status} ${r.text.slice(0, 80)}`);
  rmSync(join(studyDir, 'notes', 'phase-5.json'), { force: true });
  // NaN, Infinity and numbers too large for a double are not JSON: refuse them on input.
  for (const [name, raw] of [['NaN', 'NaN'], ['Infinity', 'Infinity'], ['-Infinity', '-Infinity'], ['1e999', '1e999']]) {
    r = await req('PUT', `/api/studies/${STUDY}/progress/1`, `{"version": 1, "phase_id": "${phaseDef.id}", "state": {"scene": 1, "extras": {"x": ${raw}}}}`);
    check(r.status === 400 && isEnglishError(r), `progress with ${name} -> 400`, `${r.status} ${r.text.slice(0, 80)}`);
  }
  check(!existsSync(join(studyDir, 'progress', 'phase-1.json')), 'no non-finite number reached the disk');
  // A file on disk that already holds NaN reads as missing, so the study stays readable.
  mkdirSync(join(studyDir, 'progress'), { recursive: true });
  writeFileSync(join(studyDir, 'progress', 'phase-6.json'), '{"version": 1, "phase_id": "x/phase-6", "state": {"scene": NaN}}');
  r = await req('GET', `/api/studies/${STUDY}`);
  check(r.status === 200 && r.json && !/NaN/.test(r.text), 'study detail stays valid JSON with a NaN file on disk', `${r.status} ${r.text.slice(0, 80)}`);
  r = await req('GET', '/api/studies');
  check(r.status === 200 && r.json, 'study list stays valid JSON with a NaN file on disk', `${r.status} ${r.text.slice(0, 80)}`);
  rmSync(join(studyDir, 'progress'), { recursive: true, force: true });
  // A write to a phase number that the plan does not have makes no ghost phase.
  for (const kind of ['notes', 'progress', 'answers']) {
    const body = kind === 'notes' ? { version: 1, blocks: [] } : kind === 'progress' ? { version: 1, phase_id: `${STUDY}/phase-99`, state: { scene: 0 } } : { phase: `${STUDY}/phase-99`, scenes: [] };
    r = await req('PUT', `/api/studies/${STUDY}/${kind}/99`, body);
    check(r.status === 404 && isEnglishError(r), `PUT ${kind} of a phase not in plan.json -> 404`, `${r.status} ${r.text.slice(0, 80)}`);
    check(!existsSync(join(studyDir, kind, 'phase-99.json')), `no ${kind} file for a phase not in plan.json`);
  }
  // The phase id of progress and answers must name the phase of the URL.
  r = await req('PUT', `/api/studies/${STUDY}/progress/1`, { ...PROGRESS, phase_id: `${STUDY}/fase-2` });
  check(r.status === 400 && isEnglishError(r), 'progress with the phase_id of another phase -> 400', `${r.status} ${r.text.slice(0, 80)}`);
  r = await req('PUT', `/api/studies/${STUDY}/progress/1`, { ...PROGRESS, phase_id: 'other-study/fase-1' });
  check(r.status === 400 && isEnglishError(r), 'progress with the phase_id of another study -> 400', `${r.status} ${r.text.slice(0, 80)}`);
  r = await req('PUT', `/api/studies/${STUDY}/answers/1`, { ...ANSWERS, phase: `${STUDY}/phase-3` });
  check(r.status === 400 && isEnglishError(r), 'answers with the phase of another phase -> 400', `${r.status} ${r.text.slice(0, 80)}`);
  // A file that resolves outside the study folder (symlink) reads as missing: the study list still works.
  const outside = join(emptyHome, 'outside.json');
  writeFileSync(outside, '{"version": 1, "blocks": []}');
  mkdirSync(join(studyDir, 'notes'), { recursive: true });
  symlinkSync(outside, join(studyDir, 'notes', 'phase-7.json'));
  r = await req('GET', '/api/studies');
  check(r.status === 200 && Array.isArray(r.json) && r.json.some((x) => x.id === STUDY), 'study list works with a symlink out of the study', `${r.status} ${r.text.slice(0, 80)}`);
  r = await req('GET', `/api/studies/${STUDY}`);
  check(r.status === 200 && r.json && r.json.phases.find((p) => p.number === 7).notes === null, 'study detail treats a symlink out of the study as missing', `${r.status} ${r.text.slice(0, 80)}`);
  rmSync(join(studyDir, 'notes'), { recursive: true, force: true });

  // ======================= 2. Writes and round trip =======================
  if (!scenesFromBuild) writeFileSync(scenesFile, JSON.stringify(sceneList, null, 2));
  r = await req('PUT', `/api/studies/${STUDY}/notes/1`, NOTE);
  check(r.status === 200 && r.json && r.json.blocks.length === 3 && r.json.study === STUDY && r.json.phase === 1, 'PUT a note with text, math and canvas', r.text);
  r = await req('PUT', `/api/studies/${STUDY}/progress/1`, PROGRESS);
  check(r.status === 200 && r.json && r.json.state.scene === PROGRESS.state.scene, 'PUT progress', r.text);
  r = await req('GET', `/api/studies/${STUDY}/progress/1`);
  check(r.status === 200 && r.json && r.json.state.extras.gancho.choice.label === '61,8 mil', 'GET progress gives the state back', r.text);
  r = await req('PUT', `/api/studies/${STUDY}/answers/1`, ANSWERS);
  check(r.status === 200 && r.json && typeof r.json.updated_at === 'string', 'PUT answers sets updated_at', r.text);
  r = await req('GET', `/api/studies/${STUDY}/answers/1`);
  check(r.status === 200 && r.json && r.json.scenes.length === ANSWERS.scenes.length, 'GET answers', r.text);
  // Writes run in parallel: the lock keeps every write whole.
  const parallel = await Promise.all(Array.from({ length: 8 }, (_, i) => req('PUT', `/api/studies/${STUDY}/notes/3`, { version: 1, blocks: [{ ...okBlock, id: 'p-' + i }] })));
  check(parallel.every((x) => x.status === 200), 'parallel PUTs all succeed', parallel.map((x) => x.status));
  r = await req('GET', `/api/studies/${STUDY}/notes/3`);
  check(r.status === 200 && r.json && r.json.blocks.length === 1, 'parallel PUTs leave one whole note', r.text);
  check(!readdirSync(join(studyDir, 'notes')).some((f) => f.endsWith('.tmp')), 'no .tmp file left behind');

  r = await req('GET', '/api/studies');
  const p1b = r.json.find((s) => s.id === STUDY).phases.find((p) => p.number === 1);
  check(p1b.notes_blocks === 3 && p1b.has_progress && p1b.has_answers && p1b.updated_at && Array.isArray(p1b.scenes), 'list reflects the writes', p1b);

  await stopServer(srv);
  const onDisk = JSON.parse(readFileSync(join(studyDir, 'notes', 'phase-1.json'), 'utf8'));
  check(onDisk.study === STUDY && onDisk.phase === 1 && JSON.stringify(onDisk.blocks) === JSON.stringify(NOTE.blocks), 'note file on disk under studies/<study>/notes/phase-1.json');
  check(existsSync(join(studyDir, 'progress', 'phase-1.json')) && existsSync(join(studyDir, 'answers', 'phase-1.json')), 'progress and answers files on disk');
  check(!existsSync(join(REAL, STUDY, 'notes', 'phase-1.json')) || readFileSync(join(REAL, STUDY, 'notes', 'phase-1.json'), 'utf8') !== JSON.stringify(onDisk), 'the real study folder is untouched');

  PORT = await freePort();
  srv = await startServer(home, PORT);
  servers.push(srv);
  r = await req('GET', `/api/studies/${STUDY}/notes/1`);
  check(r.status === 200 && JSON.stringify(r.json.blocks) === JSON.stringify(NOTE.blocks), 'round trip: the note comes back after a restart', r.text.slice(0, 200));
  r = await req('GET', `/api/studies/${STUDY}/notes/2`);
  check(r.status === 200 && r.json.blocks.length === 0, 'round trip: phase 2 has no note (correct phase)', r.text);
  r = await req('GET', '/api/studies/kv-cache-en/notes/1');
  check(r.status === 200 && r.json.blocks.length === 0, 'round trip: other study has no note (correct study)', r.text);

  // ======================= 4. study.py notes =======================
  const sp = spawnSync(PY, [join(ROOT, 'scripts', 'study.py'), 'notes', STUDY, '1'], { env: { ...process.env, VL_HOME: home }, encoding: 'utf8' });
  check(sp.status === 0 && sp.stdout.includes('Três origens') && sp.stdout.includes('\\max') && sp.stdout.includes('Pesos') && sp.stdout.includes('lê tudo'), 'study.py notes prints text, math and canvas', sp.stdout + sp.stderr);
  const sp2 = spawnSync(PY, [join(ROOT, 'scripts', 'study.py'), 'notes', STUDY, '2'], { env: { ...process.env, VL_HOME: home }, encoding: 'utf8' });
  check(sp2.status === 0 && /no notes/i.test(sp2.stdout), 'study.py notes of a phase with no notes', sp2.stdout + sp2.stderr);
  const sp3 = spawnSync(PY, [join(ROOT, 'scripts', 'study.py'), 'notes', '../x', '1'], { env: { ...process.env, VL_HOME: home }, encoding: 'utf8' });
  check(sp3.status !== 0, 'study.py notes refuses a bad slug', sp3.stdout);

  // ======================= 3. Dashboard =======================
  const cport = await freePort();
  chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=' + cport, '--user-data-dir=' + profile, '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--force-device-scale-factor=1', 'about:blank'], { stdio: 'ignore' });
  let wsUrl = null;
  for (let i = 0; i < 50 && !wsUrl; i++) {
    try { const l = await (await fetch(`http://127.0.0.1:${cport}/json/list`)).json(); const p = l.find((x) => x.type === 'page'); if (p) wsUrl = p.webSocketDebuggerUrl; } catch (e) { /* starting */ }
    if (!wsUrl) await sleep(200);
  }
  if (!wsUrl) throw new Error('Chrome did not answer');
  ws = new WebSocket(wsUrl);
  await new Promise((res) => ws.addEventListener('open', res, { once: true }));
  let seq = 0;
  const pending = new Map();
  const listeners = [];
  let consoleErrors = [];
  ws.addEventListener('message', (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result); return; }
    if (m.method === 'Runtime.exceptionThrown') consoleErrors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error' || m.params.type === 'warning')) consoleErrors.push(m.params.type + ': ' + m.params.args.map((a) => a.value || a.description).join(' '));
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') consoleErrors.push(m.params.entry.text + ' ' + (m.params.entry.url || ''));
    listeners.slice().forEach((f) => f(m));
  });
  const cdp = (method, params = {}) => new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });
  const waitFor = (method) => new Promise((res) => { const f = (m) => { if (m.method === method) { listeners.splice(listeners.indexOf(f), 1); res(m.params); } }; listeners.push(f); });
  async function js(expr) {
    const x = await cdp('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (x.exceptionDetails) throw new Error('JS: ' + (x.exceptionDetails.exception?.description || x.exceptionDetails.text));
    return x.result.value;
  }
  await cdp('Page.enable'); await cdp('Runtime.enable'); await cdp('Log.enable');
  await cdp('Network.enable');
  await cdp('Network.setCacheDisabled', { cacheDisabled: true });

  const withTimeout = (p, ms, what) => Promise.race([p, sleep(ms).then(() => { throw new Error('Timeout: ' + what); })]);
  // A change of the hash alone is a same-document navigation with no load event, so every
  // visit goes through about:blank: each view is a fresh page load, as after a reload.
  async function load(url) {
    const loaded = waitFor('Page.loadEventFired');
    await cdp('Page.navigate', { url });
    await withTimeout(loaded, 10000, 'load ' + url);
  }
  async function go(url) {
    await load('about:blank');
    await load(url);
    for (let i = 0; i < 50; i++) { if (await js(`document.body && document.body.dataset.ready === '1'`)) break; await sleep(100); }
    await sleep(150);
  }
  async function overflow() {
    return js(`(() => {
      const iw = document.documentElement.clientWidth;
      const out = [];
      document.querySelectorAll('body *').forEach((e) => {
        if (e.closest('svg[style*="display:none"]')) return;
        const b = e.getBoundingClientRect();
        if (!b.width || !b.height) return;
        if (b.right > iw + 1 || b.left < -1) {
          // Content inside a scroll box (a wide formula) may extend: only flag what the page shows.
          let p = e.parentElement, clipped = false;
          while (p && p !== document.body) { const s = getComputedStyle(p).overflowX; if (s !== 'visible') { const pb = p.getBoundingClientRect(); if (pb.right <= iw + 1 && pb.left >= -1) { clipped = true; break; } } p = p.parentElement; }
          if (!clipped) out.push((typeof e.className === 'string' ? e.className : e.tagName) + ' ' + Math.round(b.left) + '..' + Math.round(b.right));
        }
      });
      return { pageScroll: document.documentElement.scrollWidth - iw, outside: out.slice(0, 6) };
    })()`);
  }
  async function shot(name, width) {
    const h = await js(`Math.ceil(document.documentElement.scrollHeight)`);
    const s = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width, height: Math.max(h, 200), scale: 1 } });
    const file = join(shotDir, name + '.png');
    writeFileSync(file, Buffer.from(s.data, 'base64'));
    return file;
  }
  mkdirSync(shotDir, { recursive: true });
  const base = `http://127.0.0.1:${PORT}/`;
  const shots = [];
  const why = phase2Error ? phase2Error.why_wrong.slice(0, 40) : null;
  const instruction = phase2Error ? phase2Error.instruction.slice(0, 40) : null;

  for (const theme of ['light', 'dark']) {
    for (const width of [1280, 400]) {
      const tag = `${theme}-${width}`;
      await cdp('Emulation.setDeviceMetricsOverride', { width, height: width < 600 ? 860 : 800, deviceScaleFactor: 1, mobile: width < 600 });
      await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme }] });

      // List
      consoleErrors = [];
      await go(base + '#/');
      const list = await js(`({ rows: document.querySelectorAll('.av-db-study').length, first: (document.querySelector('.av-db-study h2') || {}).textContent, h1: (document.querySelector('.av-db-h1') || {}).textContent,
        bg: getComputedStyle(document.body).backgroundColor })`);
      check(list.rows === 2, `${tag} list shows two studies`, list);
      check(list.first && list.first.includes('Otimização'), `${tag} newest study first`, list);
      check(theme === 'light' ? list.bg === 'rgb(244, 242, 236)' : list.bg === 'rgb(14, 17, 21)', `${tag} theme follows prefers-color-scheme`, list.bg);
      let o = await overflow();
      check(o.pageScroll <= 0 && !o.outside.length, `${tag} list has no horizontal overflow`, o);
      shots.push(await shot(`dashboard-list-${tag}`, width));
      check(!consoleErrors.length, `${tag} list has no console errors`, consoleErrors);

      // Study view
      consoleErrors = [];
      await go(base + `#/s/${STUDY}/1`);
      const st = await js(`(() => {
        const t = document.body.innerText;
        const sel = document.querySelector('.av-db-phase-bt[aria-current="true"]');
        return { lang: document.documentElement.lang, sel: sel && sel.dataset.phase, notes: document.querySelectorAll('.av-db-notes .av-nb-block').length,
          last: !!document.querySelector('.av-db-last .av-db-last-flag'), answers: document.querySelectorAll('.av-db-answer').length,
          wrongSegs: document.querySelectorAll('.av-db-segs-lg .av-db-seg-wrong').length, segs: document.querySelectorAll('.av-db-segs-lg li').length,
          cta: (document.querySelector('.av-db-cta .av-bt') || {}).getAttribute && document.querySelector('.av-db-cta .av-bt').getAttribute('href'),
          hasWhy: ${JSON.stringify(why)} ? t.includes(${JSON.stringify(why)}) : false, hasInstruction: ${JSON.stringify(instruction)} ? t.includes(${JSON.stringify(instruction)}) : false,
          script: !!document.querySelector('.av-db-notes script'), scriptText: t.includes('<script>alert(1)</script>'),
          svg: !!document.querySelector('.av-db-notes svg'), math: !!document.querySelector('.av-db-notes math, .av-db-notes code, .av-db-notes .katex'),
          frameMax: (() => { const f = document.querySelector('.av-db-notes svg'); return f ? Math.round(f.getBoundingClientRect().width) : null; })(),
          detailX: (() => { const d = document.querySelector('.av-db-detail'); return d ? Math.round(d.getBoundingClientRect().left) : null; })(),
          chips: [...document.querySelectorAll('.av-db-notes .av-nb-scene')].map((c) => c.textContent),
          text: t };
      })()`);
      check(st.lang === 'pt-BR' && st.text.includes('Da última vez') && st.text.includes('Abrir a fase 1'), `${tag} study view is in the study language (pt-BR)`, { lang: st.lang });
      check(st.sel === '1', `${tag} phase 1 is selected (where the learner is)`, st.sel);
      check(st.cta === `/studies/${STUDY}/phase-1`, `${tag} main action opens the served phase`, st.cta);
      check(st.notes === 3 && st.svg && st.math, `${tag} three note blocks render read-only (text, math, canvas)`, st);
      check(!st.script && st.scriptText, `${tag} note text is escaped`, st);
      check(st.frameMax !== null && st.frameMax <= 400, `${tag} canvas at most 1.25 px per unit`, st.frameMax);
      check(st.answers === 4 && st.wrongSegs === 2 && st.segs === phaseDef.scenes.length, `${tag} answers and scene marks`, st);
      check(st.last, `${tag} recorded error merged into "Da última vez"`, st);
      check(st.chips.length === 3 && st.chips.every((c) => /^Cena \d+ · \S/.test(c)), `${tag} read-only scene chips show "Cena N · <title>"`, st.chips);
      check(!st.hasWhy, `${tag} P13: why_wrong hidden before phase 2 has progress`);
      check(!st.hasInstruction, `${tag} P13: instruction never shown`);
      check(width >= 1280 ? st.detailX > 400 : st.detailX < 40, `${tag} detail in column 2 (wide) or under its phase (narrow)`, st.detailX);
      o = await overflow();
      check(o.pageScroll <= 0 && !o.outside.length, `${tag} study view has no horizontal overflow`, o);
      shots.push(await shot(`dashboard-study-${tag}`, width));
      check(!consoleErrors.length, `${tag} study view has no console errors`, consoleErrors);

      // Planned phase selected, through the hash (reload keeps it).
      consoleErrors = [];
      await go(base + `#/s/${STUDY}/2`);
      const reloaded = waitFor('Page.loadEventFired');
      await cdp('Page.reload', {});
      await withTimeout(reloaded, 10000, 'reload');
      for (let i = 0; i < 30; i++) { if (await js(`document.body.dataset.ready === '1'`)) break; await sleep(100); }
      const pl = await js(`({ sel: (document.querySelector('.av-db-phase-bt[aria-current="true"]') || {}).dataset?.phase, disabled: !!document.querySelector('.av-db-detail-head [aria-disabled="true"]'),
        err: document.querySelectorAll('.av-db-detail .av-db-error').length, t: document.body.innerText })`);
      check(pl.sel === '2' && pl.disabled && pl.err === 1, `${tag} planned phase 2 selected after reload, open disabled, error listed`, pl.sel);
      check(!pl.t.includes(instruction || '\u0000') && !pl.t.includes(why || '\u0000'), `${tag} planned phase hides why_wrong and instruction`);
      o = await overflow();
      check(o.pageScroll <= 0 && !o.outside.length, `${tag} planned view has no horizontal overflow`, o);
      if (width === 400 && theme === 'light') shots.push(await shot(`dashboard-planned-${tag}`, width));
      check(!consoleErrors.length, `${tag} planned view has no console errors`, consoleErrors);
    }
  }

  // English study: the study view follows its plan.json language.
  await cdp('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });
  consoleErrors = [];
  await go(base + '#/s/kv-cache-en');
  const en = await js(`({ lang: document.documentElement.lang, t: document.body.innerText })`);
  check(en.lang === 'en' && en.t.includes('Studies') && en.t.includes('planned') && en.t.includes('Created on'), 'English study view is in English', en);
  check(!consoleErrors.length, 'English study view has no console errors', consoleErrors);
  shots.push(await shot('dashboard-study-en-light-1280', 1280));
  await go(base + '#/s/no-such-study');
  check(await js(`!!document.querySelector('.av-db-message')`), 'unknown study shows a message');

  // P13 after progress of phase 2: the explanation shows.
  r = await req('PUT', `/api/studies/${STUDY}/progress/2`, { version: 1, phase_id: `${STUDY}/phase-2`, state: { scene: 3, answers: {}, extras: {} } });
  check(r.status === 200, 'PUT progress of phase 2', r.text);
  consoleErrors = [];
  await go(base + `#/s/${STUDY}/1`);
  const after = await js(`document.body.innerText`);
  check(why && after.includes(why), 'P13: why_wrong shows after phase 2 has progress');
  check(!after.includes(instruction), 'P13: instruction still hidden');
  shots.push(await shot('dashboard-study-why-light-1280', 1280));
  check(!consoleErrors.length, 'why view has no console errors', consoleErrors);

  // The served phase page loads from the dashboard link.
  consoleErrors = [];
  await go(base + `studies/${STUDY}/phase-1`);
  const ph = await js(`({ engine: !!window.ENGINE, phase: window.PHASE && window.PHASE.id })`);
  check(ph.engine && ph.phase === phaseDef.id, 'phase page runs when served', ph);
  check(!consoleErrors.length, 'served phase page has no console errors', consoleErrors);

  // ---------- Progress: the newer of localStorage and the server wins (item: progress overwrite) ----------
  const progressFile = join(studyDir, 'progress', 'phase-1.json');
  const phaseUrl = base + `studies/${STUDY}/phase-1`;
  async function goPhase() {
    await load('about:blank');
    await load(phaseUrl);
    for (let i = 0; i < 50; i++) { if (await js(`!!window.ENGINE`)) break; await sleep(100); }
    await sleep(300);
  }
  const lastScene = phaseDef.scenes.length - 1;
  await goPhase();
  check((await js(`window.ENGINE.state().scene`)) === lastScene, 'served page starts at the server progress', await js(`window.ENGINE.state().scene`));
  // The server stops during the session: the learner moves on, every write fails (also the one on
  // pagehide, because the learner closes the page), and the server comes back before the next visit.
  await stopServer(srv);
  await js(`window.ENGINE.goTo(1)`);
  await sleep(1300);
  await load('about:blank');
  await sleep(300);
  srv = await startServer(home, PORT);
  servers.push(srv);
  // A client that stops in the middle of a body: the server gives up after its read timeout (about 15 s).
  // The probe runs in the background and is awaited at the end of the dashboard part. This server runs to the end.
  const slowStart = Date.now();
  const slowBody = new Promise((res) => {
    const sock = net.connect(PORT, '127.0.0.1', () => sock.write(`PUT /api/studies/${STUDY}/notes/1 HTTP/1.1\r\nHost: 127.0.0.1:${PORT}\r\nContent-Type: application/json\r\nContent-Length: 100\r\n\r\n{"version"`));
    let buf = ''; sock.on('data', (d) => { buf += d; }); sock.on('close', () => res({ buf, ms: Date.now() - slowStart })); sock.on('error', () => {});
    setTimeout(() => sock.destroy(), 30000);
  });
  await goPhase();
  const sceneAfter = await js(`window.ENGINE.state().scene`);
  check(sceneAfter === 1, 'newer local progress wins over the older server copy after a restart', sceneAfter);
  await sleep(1500);
  r = await req('GET', `/api/studies/${STUDY}/progress/1`);
  check(r.json && r.json.state && r.json.state.scene === 1, 'the newer local progress goes back to the server', r.text.slice(0, 120));
  // A newer server copy (written from another browser) wins over the local one.
  await sleep(1100);
  r = await req('PUT', `/api/studies/${STUDY}/progress/1`, { ...PROGRESS, state: { ...PROGRESS.state, scene: 2 } });
  check(r.status === 200, 'PUT a newer server progress', r.text.slice(0, 80));
  await goPhase();
  const sceneServer = await js(`window.ENGINE.state().scene`);
  const localScene = await js(`JSON.parse(localStorage.getItem('visual-learning:' + window.PHASE.id)).scene`);
  check(sceneServer === 2 && localScene === 2, 'newer server progress wins and replaces the local copy', { sceneServer, localScene });
  // Leaving the page with no change sends no progress.
  await sleep(1500);
  const mtimeBefore = statSync(progressFile).mtimeMs;
  await sleep(1100);
  await load('about:blank');
  await sleep(1000);
  check(statSync(progressFile).mtimeMs === mtimeBefore, 'pagehide with no change sends no progress');
  consoleErrors = [];

  // ---------- A phase with files but no plan entry has a phase title, not a scene label ----------
  mkdirSync(join(studyDir, 'notes'), { recursive: true });
  writeFileSync(join(studyDir, 'notes', 'phase-12.json'), JSON.stringify({ version: 1, study: STUDY, phase: 12, blocks: [] }));
  await go(base + `#/s/${STUDY}`);
  const ghostText = await js(`document.body.innerText`);
  check(ghostText.includes('Fase 12') && !ghostText.includes('Cena 12'), 'a phase without a plan title is labelled "Fase N"', ghostText.slice(0, 200));
  rmSync(join(studyDir, 'notes', 'phase-12.json'), { force: true });

  // ---------- cleanNote keeps only what the server accepts ----------
  const fuzz = await js(`(() => {
    const bad = { version: 1, blocks: [
      { id: 'bad id!', type: 'text', scene: 'bad scene!', created_at: 'z'.repeat(100), data: { text: 'x'.repeat(100001) } },
      { id: 'b-1', type: 'math', scene: 's'.repeat(200), data: { latex: 'y'.repeat(20001) } },
      { id: 'b-2', type: 'canvas', scene: 'batch', data: { width: 320, height: 200,
        nodes: [{ id: 'n1', x: 1e9, y: -1e9, w: 1e9, h: 5, label: 'l'.repeat(3000), color: 'red' }, { id: 'n1', x: 0, y: 0, w: 10, h: 10 }, { id: 'n 3', x: 0, y: 0, w: 10, h: 10 }],
        edges: [{ id: 'e1', from: 'n1', to: 'n 3', label: 'q'.repeat(3000) }, { id: 'e1', from: 'n1', to: 'n 3' }, { id: 'e 3', from: 'n1', to: 'n 3' }],
        strokes: [{ color: 'ink', width: 2, points: [[1e9, -1e9], [1, 2]] }] } },
    ] };
    const clean = window.Notebook.cleanNote(bad, ${JSON.stringify(STUDY)}, 4);
    return fetch('/api/studies/${STUDY}/notes/4', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(clean) })
      .then((x) => x.text().then((t) => ({ status: x.status, t: t.slice(0, 160), blocks: clean.blocks.length, nodes: clean.blocks[2] && clean.blocks[2].data.nodes.length })));
  })()`);
  check(fuzz.status === 200 && fuzz.blocks === 3 && fuzz.nodes === 3, 'a note cleaned by cleanNote passes the server validation', fuzz);
  rmSync(join(studyDir, 'notes', 'phase-4.json'), { force: true });

  // Pristine study: built phase, no notes, no progress, maybe no scenes file.
  const pport = await freePort();
  const psrv = await startServer(pristineHome, pport);
  servers.push(psrv);
  for (const [theme, width] of [['light', 1280], ['dark', 400]]) {
    await cdp('Emulation.setDeviceMetricsOverride', { width, height: width < 600 ? 860 : 800, deviceScaleFactor: 1, mobile: width < 600 });
    await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme }] });
    consoleErrors = [];
    await go(`http://127.0.0.1:${pport}/#/s/${STUDY}`);
    const pr = await js(`({ sel: (document.querySelector('.av-db-phase-bt[aria-current="true"]') || {}).dataset?.phase, empty: !!document.querySelector('.av-db-notes-empty'),
      cta: (document.querySelector('.av-db-cta a.av-bt') || {}).getAttribute?.('href'), t: document.body.innerText })`);
    check(pr.sel === '1' && pr.empty && pr.cta === `/studies/${STUDY}/phase-1`, `pristine-${theme}-${width} shows phase 1 with no notes`, { sel: pr.sel, empty: pr.empty, cta: pr.cta });
    check(!pr.t.includes(instruction || '\u0000') && !pr.t.includes(why || '\u0000'), `pristine-${theme}-${width} hides why_wrong and instruction`);
    const op = await overflow();
    check(op.pageScroll <= 0 && !op.outside.length, `pristine-${theme}-${width} has no horizontal overflow`, op);
    shots.push(await shot(`dashboard-no-notes-${theme}-${width}`, width));
    check(!consoleErrors.length, `pristine-${theme}-${width} has no console errors`, consoleErrors);
  }

  // A first visit that changes nothing writes no progress on pagehide.
  await load('about:blank');
  await load(`http://127.0.0.1:${pport}/studies/${STUDY}/phase-1`);
  for (let i = 0; i < 50; i++) { if (await js(`!!window.ENGINE`)) break; await sleep(100); }
  await sleep(1200);
  await load('about:blank');
  await sleep(1000);
  check(!existsSync(join(pristineHome, 'studies', STUDY, 'progress', 'phase-1.json')), 'first visit with no change writes no progress');

  // Empty home
  const eport = await freePort();
  mkdirSync(join(emptyHome, 'studies'), { recursive: true });
  const esrv = await startServer(emptyHome, eport);
  servers.push(esrv);
  for (const [theme, width] of [['light', 1280], ['dark', 400]]) {
    await cdp('Emulation.setDeviceMetricsOverride', { width, height: width < 600 ? 860 : 800, deviceScaleFactor: 1, mobile: width < 600 });
    await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme }] });
    consoleErrors = [];
    await go(`http://127.0.0.1:${eport}/#/`);
    const z = await js(`({ zero: !!document.querySelector('.av-db-zero'), code: (document.querySelector('.av-db-zero code') || {}).textContent })`);
    check(z.zero && z.code && z.code.includes('studies'), `empty-${theme}-${width} shows the zero state`, z);
    const oz = await overflow();
    check(oz.pageScroll <= 0 && !oz.outside.length, `empty-${theme}-${width} has no horizontal overflow`, oz);
    shots.push(await shot(`dashboard-empty-${theme}-${width}`, width));
    check(!consoleErrors.length, `empty-${theme}-${width} has no console errors`, consoleErrors);
  }

  const slow = await slowBody;
  check(/^HTTP\/1\.[01] 408/.test(slow.buf) && /"error"/.test(slow.buf) && slow.ms < 25000, 'a body that stops arriving gets a JSON 408 after the read timeout', slow);

  const notebookJs = existsSync(join(ROOT, 'lib', 'notebook.js'));
  console.log(`Notes renderer: ${notebookJs ? 'lib/notebook.js (Notebook.renderReadOnly)' : 'dashboard.js fallback (lib/notebook.js is missing)'}`);
  console.log(`Scenes file: ${scenesFromBuild ? 'written by build.py' : 'missing in the study, the check wrote one into the temporary copy'}`);
  console.log('Screenshots:\n  ' + shots.join('\n  '));
} catch (e) {
  failures.push('exception: ' + (e.stack || e));
} finally {
  try { if (ws) ws.close(); } catch (e) { /* closed */ }
  if (chrome) chrome.kill();
  for (const s of servers) await stopServer(s);
  await sleep(300);
  rmSync(profile, { recursive: true, force: true });
  rmSync(home, { recursive: true, force: true });
  rmSync(emptyHome, { recursive: true, force: true });
  rmSync(pristineHome, { recursive: true, force: true });
}

console.log(`${passes.length} checks passed.`);
if (failures.length) {
  console.log('FAILED:\n  ' + failures.join('\n  '));
  process.exit(1);
}
console.log('Server and dashboard: no failures.');
process.exit(0);
