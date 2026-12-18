---
name: markdown-mermaid-writing
description: Write technical Markdown documents with Mermaid diagrams for architectures, pipelines, sequences, data models, state machines and timelines, and check that they render in the target host. Use when the user asks for a README, design doc, ADR, runbook, research note or report in Markdown, a Mermaid flowchart, sequence, ER, state, class, C4, architecture, gantt or xychart diagram, or a text diagram that diffs in git.
---

# Write Markdown with Mermaid diagrams

Mermaid keeps a diagram as text inside the Markdown file. It diffs in git, an agent can read it without vision, and hosts such as GitHub render it. Use it for structure: components, flows, order, states, relations. Use a plotting library for measured data, error bars and exact geometry.

Follow the user's format, the repository conventions and any journal or team template first. This skill gives defaults only.

## 1. Check the destination

- Find out where the document will render: GitHub, GitLab, an IDE preview, MkDocs, Docusaurus, Obsidian, a notebook, a PDF pipeline.
- Each host ships its own Mermaid version. Put this probe in the destination to see the version:

  ````markdown
  ```mermaid
  info
  ```
  ````

- Types with `-beta` (`architecture-beta`, `xychart-beta`, `radar-beta`, `block-beta` in older versions) and new types may not render in older hosts. If the host is old or unknown, use a stable type: flowchart, sequence, class, state, ER, gantt, pie.
- If the destination cannot render Mermaid, export SVG or PNG and keep the `.md` source next to it. See [Rendering and checks](references/rendering.md).

## 2. Pick the diagram type for the content

| Content | Type |
|---|---|
| Pipeline, decision logic, data flow | `flowchart` |
| Calls between services, an agent loop with tools, an API handshake | `sequenceDiagram` |
| Database schema, dataset relations | `erDiagram` |
| Lifecycle: job, request, training run, model version | `stateDiagram-v2` |
| Types and interfaces | `classDiagram` |
| System context and containers | C4 (`C4Context`, `C4Container`) |
| Cloud services and network | `architecture-beta` |
| Project plan | `gantt` |
| Events in order | `timeline` |
| Numeric trend with few points | `xychart-beta` |
| Branch strategy | `gitGraph` |

Do not use a flowchart for everything. A sequence diagram shows calls in time better. A state diagram shows a lifecycle better. Syntax for each type is in [Diagram syntax](references/diagram-syntax.md).

## 3. Write each diagram

1. Write one or two sentences in the text above the diagram that say what it shows. This is the text alternative.
2. Add `accTitle` and `accDescr` as the first lines for the types that support them.
3. Use short, descriptive node IDs (`api_gateway`, not `A`) and put long text in labels: `api_gateway["API gateway"]`.
4. Quote labels that contain parentheses, colons, commas or other punctuation.
5. Keep one diagram to about 15 nodes. Split a larger system into a context diagram and detail diagrams.
6. Let the host theme set colors. If you must color nodes, use `classDef` with a text `color`, and check light and dark themes.
7. Do not use `%%{init: ...}%%` directives. They are deprecated. Use the `config` block in diagram frontmatter or the host settings.
8. Put the diagram next to the text that discusses it, not in a separate figures section.

## 4. Write the Markdown

- One `#` title per document. Headings in order, with no skipped levels.
- Tables for comparisons, options and configuration. Prose for reasoning.
- Fenced code blocks with a language tag.
- Relative links for files in the same repository.
- Cite the sources for external facts. Label example or synthetic numbers as examples.
- For document types such as an ADR, a design doc or a runbook, use the outlines in [Document outlines](references/document-outlines.md).

## 5. Keep the diagram honest

- An arrow label must say what the arrow means: data flow, call, dependency, order, or cause. Do not draw a proposed or guessed link like an established one. Use a dashed edge (`-.->`) and say "proposed".
- Keep units and denominators. Put exact numbers in a table, not only in a chart.
- Check that the diagram matches the code or the system. Read the code before you draw an architecture.

## 6. Verify before delivery

- Render each diagram. Use the destination preview, or the Mermaid CLI: `npx -p @mermaid-js/mermaid-cli mmdc -i diagram.mmd -o diagram.svg`.
- A parse error in one block can stop all diagrams on some hosts. Fix every error.
- Check that labels are readable and not cut, and that arrows point the right way.
- Tell the user the renderer and version you tested with. A local render does not prove that GitHub renders it the same way.
