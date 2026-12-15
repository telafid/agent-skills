# Vendored libraries

| Library | Version | Files | Source | License |
| --- | --- | --- | --- | --- |
| KaTeX | 0.19.1 (pinned) | `katex/katex.min.js`, `katex/LICENSE` | npm tarball `https://registry.npmjs.org/katex/-/katex-0.19.1.tgz`, file `package/dist/katex.min.js` | MIT (`katex/LICENSE`) |

Tarball checksums (as published by the npm registry):

- sha1 `ba2685811cdbffc54dfb7d55bd440c6cc6bb8795`
- sha512 `jG8uKntjSEcm2EpQOh0XturpPuuC9r3Sq5HLHdsFdWZT27E672SF19QEi+of0/YeOy15lDgRhKvr5614uRrEfA==`

Use. `scripts/build.py` inlines `katex.min.js` into every phase page, before `notebook.js`. The notebook renders with `output: "mathml"`, so the page needs no KaTeX CSS and no font files and stays one offline HTML file. `scripts/serve.py` serves the same file to the dashboard as `/assets/katex.min.js`.

To update: download the new tarball, check its integrity against `https://registry.npmjs.org/katex/<version>`, copy `package/dist/katex.min.js` and `package/LICENSE` here, change the version in this file, then run `build.py` and `check.mjs`.
