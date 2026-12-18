# Rendering and checks

Official docs: [Mermaid usage](https://mermaid.js.org/config/usage.html), [accessibility](https://mermaid.js.org/config/accessibility.html), [Mermaid CLI](https://github.com/mermaid-js/mermaid-cli), [GitHub diagrams](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/creating-diagrams). Checked against Mermaid and Mermaid CLI 12.0.0.

## Find the host version

Put a block with only `info` in the destination preview. It prints the Mermaid version. Different surfaces of one platform (web view, mobile app, wiki, IDE) can have different versions.

## Export with the CLI

Mermaid CLI 12 needs Node.js 22.13 or later and a Chromium browser through Puppeteer.

```bash
npm install --save-dev --save-exact @mermaid-js/mermaid-cli@12.0.0
npx mmdc --version
npx mmdc -i diagram.mmd -o diagram.svg -c mermaid-config.json
npx mmdc -i diagram.mmd -o diagram-dark.png -t dark -b transparent
npx mmdc -i report.md -o report-rendered.md
```

- `diagram.mmd` holds the diagram body with no Markdown fence.
- With a Markdown input, the CLI writes a new Markdown file with image links and SVG files. Keep the source file.
- To use an installed browser, set `PUPPETEER_SKIP_DOWNLOAD=true` at install time and `PUPPETEER_EXECUTABLE_PATH` at run time.

A config for a classic look and strict security:

```json
{ "layout": "dagre", "theme": "default", "look": "classic", "securityLevel": "strict" }
```

Use the top-level `layout` key. The older `flowchart.defaultRenderer` keys no longer choose the engine. Do not lower `securityLevel` to make a diagram render.

## Embed in a web page

```html
<pre class="mermaid">
flowchart LR
    a["Input"] --> b["Check"] --> c["Output"]
</pre>
<script type="module">
  import mermaid from "https://cdn.jsdelivr.net/npm/mermaid@12.0.0/dist/mermaid.esm.min.mjs";
  mermaid.initialize({ startOnLoad: false, securityLevel: "strict" });
  await mermaid.run({ querySelector: ".mermaid" });
</script>
```

- `await mermaid.parse(text)` returns an object with `diagramType` on success and throws on error. With `{ suppressErrors: true }` it returns `false` on error.
- `await mermaid.render(id, text)` returns `{ svg, bindFunctions }`. Use a unique id per diagram.
- `mermaid.init` is deprecated. Use `mermaid.run`.

## Accessibility by type

Results from Mermaid 12.0.0 SVG output:

| Types | `accTitle` and `accDescr` |
|---|---|
| flowchart, sequence, class, state, ER, gantt, pie, gitGraph, journey, requirement | Both emitted |
| quadrant, xychart, architecture, packet, radar, treemap | Both emitted in 12.0.0. Check older hosts. |
| block, kanban, mindmap, sankey | Not supported. Do not add them. |
| timeline | Accepted but not emitted |
| C4 | Title not emitted |

For every type, keep a visible sentence above the diagram. Add a data table when exact values matter. `accDescr: text` is one line. Use `accDescr { ... }` for several lines.

## Review checklist

- [ ] Each diagram renders in the destination, or an exported image with alt text replaces it.
- [ ] Each diagram has a text description above it.
- [ ] Arrow labels say what an arrow means. Proposed links are dashed and labeled.
- [ ] Units, totals and example values are labeled. Sankey flows balance. Pie parts are nonnegative.
- [ ] Colors work in light and dark themes, or the host theme is used.
- [ ] No `%%{init}%%` directives.
- [ ] One `#` title. Headings in order.
