# Vendored libraries

| Library | Version | Files | Source | License |
| --- | --- | --- | --- | --- |
| KaTeX | 0.19.1 (pinned) | `katex/katex.min.js`, `katex/LICENSE` | npm tarball `https://registry.npmjs.org/katex/-/katex-0.19.1.tgz`, file `package/dist/katex.min.js` | MIT (`katex/LICENSE`) |
| Excalidraw | 0.18.1 (pinned), with React 19.2.0 | `excalidraw/excalidraw.js`, `excalidraw/LICENSE` | npm packages, bundled by `scripts/vendor-excalidraw/build.mjs` | MIT, fonts OFL 1.1 and MIT (`excalidraw/LICENSE`) |

Tarball checksums (as published by the npm registry):

- sha1 `ba2685811cdbffc54dfb7d55bd440c6cc6bb8795`
- sha512 `jG8uKntjSEcm2EpQOh0XturpPuuC9r3Sq5HLHdsFdWZT27E672SF19QEi+of0/YeOy15lDgRhKvr5614uRrEfA==`

Use. `scripts/build.py` inlines `katex.min.js` into every phase page, before `notebook.js`. The notebook renders with `output: "mathml"`, so the page needs no KaTeX CSS and no font files and stays one offline HTML file. `scripts/serve.py` serves the same file to the dashboard as `/assets/katex.min.js`.

To update: download the new tarball, check its integrity against `https://registry.npmjs.org/katex/<version>`, copy `package/dist/katex.min.js` and `package/LICENSE` here, change the version in this file, then run `build.py` and `check.mjs`.

## Excalidraw

Use. The notebook draws with Excalidraw (NOTEBOOK.md, section 15). `excalidraw.js` is one IIFE file that sets `window.VLExcalidraw` with `mount`, `toSvg`, `fromLegacy`, `summary` and `isEmpty`. `scripts/build.py` puts it into every phase page as a `text/plain` script that the notebook runs when it first needs it. `scripts/serve.py` serves it to the dashboard as `/assets/excalidraw.js`.

What the build changes, so that the page works offline as one file:

- Fonts: Nunito, Excalifont, Comic Shanns, Assistant and Lilita One are data URLs. The other fonts are empty data URLs. The font subsetting gives the whole font, so the SVG export inlines the fonts and needs no worker.
- Languages: only en, pt-BR and es-ES. The other language files are empty.
- No network: the esm.sh fallback and the Mermaid import are removed. The build stops if a step of this list does not match.

To update or rebuild:

```bash
cd scripts/vendor-excalidraw
npm ci
node build.mjs
```

Change the versions in `scripts/vendor-excalidraw/package.json` (and in this file) first. Then run `build.py`, `check.mjs` and `check_server.mjs`. `node_modules` stays out of git. `package-lock.json` goes into git.

