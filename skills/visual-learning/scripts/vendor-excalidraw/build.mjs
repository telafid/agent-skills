// Builds lib/vendor/excalidraw/excalidraw.js: Excalidraw, React and the fonts in one offline IIFE.
//   cd scripts/vendor-excalidraw && npm ci --ignore-scripts && node node_modules/esbuild/install.js && node build.mjs
// The page inlines the file, so it must make no network request:
// - the fonts that the drawing uses become data: URLs. The other fonts become empty data: URLs.
// - the font subsetting is a stub that returns the whole font, so an SVG export inlines the fonts
//   with no worker and no network. Mermaid is a stub.
// - only the en, pt-BR and es-ES translations stay.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const pkg = join(here, 'node_modules', '@excalidraw', 'excalidraw');
const prod = join(pkg, 'dist', 'prod');
const outDir = join(here, '..', '..', 'lib', 'vendor', 'excalidraw');
const KEEP_FONTS = /^\.\/fonts\/(Nunito|Excalifont|ComicShanns|Assistant|Lilita)\//;
const KEEP_LOCALES = /^\.\/locales\/(en-|pt-BR-|es-ES-|percentages-)/;

// The whole font as a data: URL, in place of a subset of it.
const SUBSET_STUB = `
const b64 = (buf) => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
export const Commands = { Subset: 'SUBSET' };
export const toBase64 = async (buf) => 'data:font/woff2;base64,' + b64(buf);
export const subsetToBase64 = async (buf) => toBase64(buf);
export const subsetToBinary = async (buf) => buf;`;

const stubs = {
  name: 'vl-stubs',
  setup(b) {
    b.onResolve({ filter: /^\.\/subset-(shared|worker)\.chunk\.js$/ }, (a) => ({ path: a.path, namespace: 'stub' }));
    b.onResolve({ filter: /^@excalidraw\/mermaid-to-excalidraw$/ }, (a) => ({ path: a.path, namespace: 'stub' }));
    b.onResolve({ filter: /^\.\/locales\// }, (a) => (KEEP_LOCALES.test(a.path) ? null : { path: a.path, namespace: 'stub' }));
    b.onLoad({ filter: /.*/, namespace: 'stub' }, (a) => {
      if (a.path.includes('subset-worker')) return { contents: 'export const WorkerUrl = undefined;' };
      if (a.path.includes('subset-shared')) return { contents: SUBSET_STUB };
      if (a.path.includes('locales')) return { contents: 'export default {};' };
      return { contents: 'export const parseMermaidToExcalidraw = () => Promise.reject(new Error("Mermaid is not in this build"));' };
    });
  }
};

const result = await build({
  entryPoints: [join(here, 'entry.jsx')],
  bundle: true,
  format: 'iife',
  minify: true,
  write: false,
  target: ['es2020'],
  jsx: 'automatic',
  legalComments: 'none',
  loader: { '.css': 'text' },
  define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': '{}', 'import.meta.url': '""' },
  conditions: ['production'],
  plugins: [stubs],
  logLevel: 'warning'
});

let code = result.outputFiles[0].text;
// Font paths in the JS ("./fonts/..woff2") and in the CSS (url("./fonts/..woff2")).
let kept = 0;
let dropped = 0;
code = code.replace(/\.\/fonts\/[A-Za-z0-9_\-./]+?\.woff2/g, (p) => {
  if (!KEEP_FONTS.test(p)) { dropped++; return 'data:font/woff2;base64,'; }
  kept++;
  return 'data:font/woff2;base64,' + readFileSync(join(prod, p)).toString('base64');
});
// Subsetting runs on the main thread: the worker needs a separate chunk, which this single file has not.
const worker = /([A-Za-z_$][\w$]*)=typeof Worker<"u",([A-Za-z_$][\w$]*)=async\(/g;
if ((code.match(worker) || []).length !== 1) throw new Error('worker switch not found once: check the Excalidraw version');
code = code.replace(worker, '$1=!1,$2=async(');
// No fallback to a CDN: every font is a data: URL, so this address is never used. Remove it anyway.
code = code.replace(/`https:\/\/esm\.sh\/[\s\S]*?\/dist\/prod\/`/g, '"data:,"');
if (/esm\.sh/.test(code)) throw new Error('an esm.sh address is still in the bundle: check the Excalidraw version');
if (/\.\/fonts\//.test(code)) throw new Error('a font path is still in the bundle: check the Excalidraw version');
// The page inlines this file inside <script type="text/plain">: no closing tag, no comment opener.
code = code.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');

const version = JSON.parse(readFileSync(join(pkg, 'package.json'), 'utf8')).version;
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'excalidraw.js'),
  `/* Excalidraw ${version} (MIT, https://github.com/excalidraw/excalidraw) with React (MIT). Built by scripts/vendor-excalidraw/build.mjs. Licenses: LICENSE. */\n` + code);
const hosts = [...new Set(code.match(/https?:\/\/[a-zA-Z0-9.-]+/g) || [])].sort();
console.log(`excalidraw.js: ${(code.length / 1024 / 1024).toFixed(2)} MB, fonts kept ${kept}, dropped ${dropped}`);
console.log('hosts named in the code (links and docs, never fetched at load):', hosts.join(' '));
