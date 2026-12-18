# Notebook, server and dashboard: the contract

This file fixes the names, formats and behaviour of three new parts of the skill. Every subagent that builds one of the parts reads this file first. If a part needs a change to this contract, change this file in the same work and say so in the report. NAMING.md stays the contract for everything that already exists.

## 1. What the learner gets

1. **Notebook.** A collapsible panel inside each phase page. The learner writes text, writes LaTeX formulas and draws in an Excalidraw editor (boxes, arrows bound to boxes, text, freehand strokes, zoom). See section 15. Each note belongs to one study and one phase. A block remembers the scene that was open when the learner created it.
2. **Server.** `scripts/serve.py` serves the dashboard, the phase pages and a small JSON API on `127.0.0.1`. It saves notes and progress to disk in the study folder.
3. **Dashboard.** One page that lists the studies. For each study it shows the phases, the progress, the answers, the recorded learner errors and the notes. The learner opens a phase from it.

The engine still does not know the topic. The notebook is an engine feature, not `phase.js` data. No existing `phase.js` changes. `build.py inferencia-llm 1` must give the same acceptance numbers as before.

## 2. Storage

All under `VL_HOME` (default `~/.visual-learning`), per study:

```
studies/<study>/
  notes/phase-N.json       notebook of phase N (new)
  progress/phase-N.json    engine state of phase N, written by the server (new)
  answers/phase-N.json     answers export (exists, same format as NAMING.md)
  dist/phase-N.html        built page (exists)
  plan.json                (exists)
```

The server writes every file atomically: it writes `<file>.tmp` and then renames it. It creates `notes/` and `progress/` when it needs them.

## 3. Note format (`notes/phase-N.json`)

```json
{
  "version": 1,
  "study": "inferencia-llm",
  "phase": 1,
  "updated_at": "2026-12-15T14:03:00Z",
  "blocks": [
    {"id": "b-1a2b", "type": "text",   "scene": "roofline", "created_at": "...", "updated_at": "...",
     "data": {"text": "Plain text. **bold**, *italic*, `code`, lists with - and $inline math$."}},
    {"id": "b-3c4d", "type": "math",   "scene": "roofline", "created_at": "...", "updated_at": "...",
     "data": {"latex": "t = \\max\\left(\\frac{B}{BW}, \\frac{F}{P}\\right)"}},
    {"id": "b-5e6f", "type": "canvas", "scene": null, "created_at": "...", "updated_at": "...",
     "data": {"width": 640, "height": 400,
              "nodes":   [{"id": "n1", "x": 40, "y": 60, "w": 140, "h": 56, "label": "GPU", "color": "blue"}],
              "edges":   [{"id": "e1", "from": "n1", "to": "n2", "label": "bytes"}],
              "strokes": [{"color": "ink", "width": 2, "points": [[10, 10], [12, 14]]}]}}
  ]
}
```

Rules:
- Block types are `text`, `math` and `canvas`. One canvas block holds one drawing. There is no separate sketch type. Since 18/12/2026 a new drawing is a list of Excalidraw elements (section 15). The format below is the old one: it stays valid, and the page shows it.
- `scene` is the scene `id` from `phase.js`, or `null`.
- Colors are the color tokens of NAMING.md (`blue`, `orange`, `green`, `violet`, `gray`) plus `ink`. Coordinates are in canvas units, not in pixels of the screen.
- The text block supports a small markdown subset: bold, italic, inline code, lists and `$...$` inline math. No raw HTML. The renderer escapes all text.
- Block order in the array is the display order.

## 4. Progress format (`progress/phase-N.json`)

```json
{"version": 1, "phase_id": "inferencia-llm/fase-1", "updated_at": "...", "state": { ...the engine state object as stored in localStorage... }}
```

The dashboard reads `state` to show the scene reached and the answers. Keep the state object exactly as the engine stores it today, so that one function reads both sources.

## 5. Two modes of the page

The page detects the mode at start with `GET /api/health`. When the request fails, the page is in file mode.

| | Served mode (`http://127.0.0.1:<port>/...`) | File mode (`file://...`) |
| --- | --- | --- |
| Notes | Load from and save to the server. Keep a copy in localStorage. | Save to localStorage. The notebook shows "Export notes" and "Import notes" (JSON file). |
| Progress | Load from the server. If the server has none, use localStorage. Save to both. | localStorage only, as today. |
| Answers | "Copy answers" still copies. It also sends `PUT /api/.../answers/N`. | "Copy answers" copies, as today. |

Save with a debounce of about 800 ms after the last change. The notebook shows one save state: saving, saved, or "saved on this device only" when the server write fails.

localStorage keys: `visual-learning:notes:<phase id>` for notes. Progress keeps the key in NAMING.md.

**Origin limit.** A page served from `http://127.0.0.1` and the same page opened as a file are two origins with two separate localStorage stores. The progress of a phase done in file mode does not appear in served mode. The learner moves it once with "Copy answers" and the chat, as today. Do not promise more than this in the UI or in SKILL.md.

## 6. Server API

`python3 scripts/serve.py [--port 8765] [--open]`. Python standard library only. Bind to `127.0.0.1` only. Validate every study slug and phase number with `paths.py` (kebab-case slug, integer phase number, resolved path inside the study folder). Refuse anything else with 400. Request bodies have a size limit of 5 MB.

| Method and path | Result |
| --- | --- |
| `GET /` | The dashboard page. |
| `GET /studies/<study>/phase-<N>` | `dist/phase-N.html` of the study. 404 when it is not built. |
| `GET /assets/<file>` | A file from `lib/` that the dashboard needs. Only an allow list. |
| `GET /api/health` | `{"ok": true, "version": 1}` |
| `GET /api/studies` | List: `[{id, topic, language, created, phases: [{number, title, status, built, notes_blocks, has_progress, has_answers, updated_at}]}]` |
| `GET /api/studies/<study>` | `{plan, phases: [{number, notes, progress, answers}]}`, with the full JSON of each file or `null`. |
| `GET /api/studies/<study>/notes/<N>` | The note JSON, or an empty note (`blocks: []`) when the file does not exist. |
| `PUT /api/studies/<study>/notes/<N>` | Validate the format of section 3, write, return the saved note. |
| `GET` and `PUT /api/studies/<study>/progress/<N>` | The same for progress. |
| `PUT /api/studies/<study>/answers/<N>` | Write `answers/phase-N.json` (export format of NAMING.md). |

Errors return JSON `{"error": "<message in English>"}` with a 4xx or 5xx status.

## 7. Math

Vendor KaTeX into `lib/vendor/katex/` with its license file. Pin the version and write it in `lib/vendor/README.md`. Render with `output: "mathml"`, so the page needs no font files and stays one offline HTML file. `build.py` inlines `katex.min.js` into the page. On a LaTeX error, show the source text in the error color with the KaTeX message, and keep the block editable.

## 8. Keyboard

The engine keys (arrows, space, R, P) must not act when the focus is in an `input`, a `textarea`, a `[contenteditable]` element, a `canvas`, or anywhere inside `.av-nb`. The notebook toggle key is `N`, with the same exception. `Escape` closes the notebook when the focus is inside it.

## 9. Layout

- Wide screen (at least 1100 px): the notebook is a panel on the right. When it is open, the scene area becomes narrower. It does not cover the scene. When it is collapsed, only a narrow tab stays visible.
- Narrow screen: the notebook opens as a sheet over the scene, with a close button. When it is collapsed, only a small button stays visible. It must not cause horizontal overflow at 400 px.
- The open or closed state is kept in localStorage per phase.

## 10. Names

- Files: `lib/notebook.js`, `lib/notebook.css`, `lib/dashboard.html`, `lib/dashboard.js`, `lib/dashboard.css`, `lib/vendor/katex/`, `scripts/serve.py`.
- Globals: `window.Notebook` with `Notebook.mount(options)`, `Notebook.renderReadOnly(container, note, options)`. The dashboard uses `renderReadOnly`.
- CSS classes: `av-nb-*` for the notebook, `av-db-*` for the dashboard. Reuse the `--av-*` tokens of NAMING.md. Add new tokens only with the `--av-` prefix and list them here.
- New `interface_text` keys (pt-BR and en built in, like the existing ones): `notebook`, `notebook_open`, `notebook_close`, `add_text`, `add_math`, `add_canvas`, `delete_block`, `move_up`, `move_down`, `saving`, `saved`, `saved_local`, `export_notes`, `import_notes`, `tool_select`, `tool_box`, `tool_arrow`, `tool_pen`, `tool_eraser`, `notebook_empty`, `from_scene`, `math_error`.
- Dashboard text lives in `lib/dashboard.js` in pt-BR and en, and the dashboard follows the `language` of each study's `plan.json` for the study view. The study list uses the language of the most recent study.

## 11. Checks

`check.mjs` covers the notebook in both themes at 1280 and 400 px: open it, collapse it, type text, render one formula, draw one box and one arrow, save, reload, and find the note again. It also checks that the engine keys do nothing while the learner types in the notebook. A new check for the server and the dashboard runs `serve.py` on a free port with a temporary `VL_HOME`, does the round trip (write a note, stop the server, start it, reload, find the note under the correct study and phase), and takes screenshots of the dashboard in both themes at 1280 and 400 px.

## 12. Skill

SKILL.md tells the agent to start the server for the learner when it delivers a phase. In Mode C and before it builds the next phase, the agent reads `notes/phase-N.json` and `progress/phase-N.json` of the study. The notes show what the learner thinks in their own words, so they are input for the diagnosis, like the answers.

## 13. Amendments from the design (accepted)

`design/DESIGN.md` section 9 proposed P1 to P13. All are accepted. Where they conflict with the sections above, this section wins.

- **P1.** `build.py` writes `dist/phase-N.scenes.json` = `[{id, title, type, lock}]`. The API returns it as `phases[].scenes` in `GET /api/studies` and `GET /api/studies/<study>`, or `null` when the file does not exist.
- **P2.** Add these `interface_text` keys, pt-BR and en built in: `notebook_empty_hint`, `retry`, `undo`, `redo`, `block_deleted`, `expand`, `color`, `color_ink`, `color_blue`, `color_orange`, `color_green`, `color_violet`, `color_gray`, `this_scene`, `new_block`, `math_source`, `tool_label`. Use the texts in DESIGN.md.
- **P3.** Escape first leaves edit mode, clears a canvas selection or cancels a drag. Only an Escape with nothing to cancel closes the notebook.
- **P4.** A canvas node can have `"style": "plain"`: no border and no fill. The `tool_label` tool makes one.
- **P5.** In a box label, the first line is the name. The text after the first newline is the value, drawn in mono and muted.
- **P6.** Red is not a note color. Red marks errors in the interface.
- **P7.** Layout replaces section 9: docked panel at 1280 px and wider, side sheet from 641 to 1279 px, bottom sheet at 640 px and narrower. Tokens: `--av-nb-width` and the C1 tokens of `design/src/proposed-changes.css`.
- **P8.** New canvas blocks are 320 × 200 units. Labels are 15 units (name) and 12.5 units (value). Other sizes stay valid.
- **P9.** The keyboard exception covers the SVG drawing surface. Everything inside `.av-nb` is covered.
- **P10.** `Notebook.renderReadOnly` draws a canvas at 1.25 px per unit at most.
- **P11.** `learner_errors[]` can have an optional `scene` (a scene id).
- **P12.** Shared class names: `av-shell`, `av-svg`, `av-kbd`.
- **P13.** The dashboard hides `why_wrong` until the phase that treats the error has progress. It never shows `instruction`, which is a note for the agent.

The changes to existing components C1 to C12 in `design/src/proposed-changes.css` are accepted, C11 (SVG icons) included. After they are merged, `build.py inferencia-llm 1` and `check.mjs` must still pass, and the batch scene must not scroll at 1280 × 800 with the notebook docked.

## 14. As built

This section records what the code (commit b46ed9a, with the fixes after commit 2d4329e) does where it differs from sections 1 to 13 or adds to them. The code is the source of truth. Where this section and an earlier section disagree, this section describes the code.

### 14.1 Server and API (`scripts/serve.py`)

- `GET /api/health` returns `{"ok": true, "version": 1, "studies_dir": "<path>"}`. `studies_dir` is the studies folder of the server, with the home folder written as `~`. Use it to find out if a server on the port is ours and reads the same folder.
- `GET /api/studies`: each study also has `learner_request`. Each phase also has `hook`, `progress_scene` (the zero-based scene index from `state.scene`, or `null`), `learner_errors` (a count, not the list) and `scenes` (P1). `has_progress` is true when `progress/phase-N.json` exists.
- `GET /api/studies/<study>`: each phase also has `scenes` (P1) and `built` (true when `dist/phase-N.html` exists).
- `GET /api/studies/<study>/progress/<N>` returns `null` with status 200 when the file does not exist.
- `GET /api/studies/<study>/answers/<N>` exists. It returns the answers JSON, or 404 when the file does not exist.
- A study folder without `plan.json` gives 404 on every study route and on the phase page. A slug that is not kebab-case gives 400.
- The phase list of a study is the union of the plan phases and the phase numbers that have a file in `dist/`, `notes/`, `progress/` or `answers/`.
- `PUT .../notes/<N>` sets `study`, `phase` and `updated_at` from the URL and the server clock. It keeps unknown extra keys. `PUT .../progress/<N>` sets `updated_at`. It requires `version: 1`, a `phase_id` and a `state` object. `state.scene` is optional (0 when absent), and when present it must be an integer of 0 or more. `PUT .../answers/<N>` requires `phase` and a `scenes` list, keeps the body and sets `updated_at`.
- Phase id rule: `phase_id` of progress and `phase` of answers must have the form `<study>/<word>-<N>`, where `<study>` is the study of the URL and `<N>` is the phase number of the URL. Only the study and the number are compared, so `inferencia-llm/fase-1` (the stored id of the first study) and `<study>/phase-N` are both valid. Any other value gives 400.
- Ghost phases: a `PUT` to a phase number that is not in `plan.json` `phases[].number` gives 404 and writes nothing, because every file makes a phase in the phase list. A `GET` of such a phase still works.
- Host check (DNS rebinding): every request must have the `Host` header `127.0.0.1:<port>` or `localhost:<port>`. A write (any method other than `GET` and `HEAD`) with an `Origin` header must have the origin `http://127.0.0.1:<port>` or `http://localhost:<port>`. A file page sends `Origin: null`, so it can not write. Anything else gives 403.
- JSON: the server refuses `NaN`, `Infinity`, `-Infinity` and numbers that overflow to infinity (`1e999`) in a body with 400. It never writes them (`allow_nan=False`). A file on disk that holds them reads as missing (`null`).
- A file of a study that resolves outside the study folder (a symlink) reads as missing in `GET /api/studies` and `GET /api/studies/<study>`. The server writes one line to standard error. The other phases and studies stay readable.
- Writes: the server writes a temporary file with a unique name (`.<file>.<random>.tmp`) in the same folder, flushes it, renames it over the file and flushes the folder.
- The note validation refuses `red` with a message that says why (P6). It also refuses a `style` other than `"plain"` and an edge that does not join two boxes of the same canvas.
- Status codes: 400 (validation), 403 (Host or Origin), 404, 405 (wrong method), 408 (the body did not arrive in 15 s), 411 (no `Content-Length`, or a chunked body), 413 (body over 5 MB), 500 (JSON error). Every error is JSON, also the errors of the base class (a bad request line). `GET`, `HEAD` and `PUT` have routes. Every other method (`OPTIONS`, `PATCH`, `POST`, `DELETE`, ...) gives a JSON 405. `HEAD` works like `GET`. `GET /favicon.ico` returns 204.
- The socket read timeout is 15 s, for the request line, the headers and the body.
- `GET /assets/<file>` allows only `dashboard.js`, `dashboard.css`, `engine.css`, `notebook.js`, `notebook.css` and `katex.min.js`. The dashboard page gets the tags of the notebook files and KaTeX only when the files exist (placeholder `<!--OPTIONAL_ASSETS-->` in `lib/dashboard.html`).
- When the port is in use, `serve.py` prints `Could not bind 127.0.0.1:<port>` and exits with code 1. `--port 0` picks a free port. The first line on standard output is `visual-learning server: <url>`. `--open` opens the dashboard, not a phase.

### 14.2 Page and engine (`lib/page.html`, `lib/engine.js`)

- `build.py` inlines `window.VL_PAGE = {study, phase}` before `phase.js`. `page.html` calls `Engine.boot(window.PHASE, document.getElementById('app'), window.VL_PAGE)`.
- `Engine.boot` reads the study and the phase from the URL path `/studies/<study>/phase-<N>`, else from `VL_PAGE`. It tries `GET /api/health` only when the page comes from `http:` or `https:`, with a time limit of 2 s. A `file:` page goes straight to file mode with no request.
- `Engine.start(phase, target, hooks)` takes the optional hooks `onSave(state)`, `onScene(index)` and `onCopy(answers)`. The returned object (`window.ENGINE`) also has `texts` and `sceneTitles()`.
- The engine keeps the date of the last change of the progress in `localStorage` under `visual-learning:progress-updated:<phase id>` (ISO 8601). It writes the state and the date only when the state changed. The state object keeps its shape (section 4).
- In served mode, `boot` compares the dates before the engine starts, as times (not as text). The newer copy wins. The local copy wins only with a date later than `updated_at` of the server copy, or when the server has none, and then it goes to the server at once. A local copy with no date (saved before the date existed) loses to a server copy. When the server copy wins, `boot` writes it and its date into `localStorage`.
- Progress goes to the server 800 ms after the last change, and on `pagehide` only when the state differs from the last state that the server accepted. A page that the learner only opens and closes sends no progress. A failed progress write shows no message, and the next change or `pagehide` sends it again. So the progress made while the server is down goes back to the server at the next load in served mode.
- The engine keys also do nothing when the focus is in a `select` element or inside `.av-nb-overlay`. An `svg` of the scene does not keep the keys. Only the drawing surface of the notebook does, because it is inside `.av-nb` (P9).

### 14.3 Notebook (`lib/notebook.js`)

- `window.Notebook` also exposes `cleanNote` and `renderMarkdown`.
- `Notebook.renderReadOnly(container, note, {language, scale, scenes, titles, texts})`. `scenes` (the P1 list) and `titles` (`{scene id: title}`, wins over `scenes[].title`) are optional. `texts` overrides single texts. The scale has a maximum of 1.25 (P10). Without the engine, the read-only view has built-in text in `pt-BR` and `en` only.
- The notebook starts closed. The open state is kept in `localStorage` under `visual-learning:notebook-open:<phase id>` (`1` or `0`), so a page opens the way the learner left it.
- Layout (P7): docked panel at 1280 px and wider, with a narrow tab when closed. Side sheet from 641 to 1279 px. Bottom sheet with a scrim at 640 px and narrower. Below 1280 px, a notebook button in the top bar opens the sheet.
- Keys: N opens and closes the notebook when the focus is not in a field and not inside `.av-nb`. The close button announces only `Escape` (`aria-keyshortcuts`), because N does nothing inside the notebook. Inside the notebook, Escape cancels first (P3) and then closes. Escape outside the notebook closes an open side sheet or bottom sheet, but not the docked panel.
- Drawing: replaced by the Excalidraw editor on 18/12/2026. See section 15.
- A text or formula that is empty when the learner leaves edit mode goes away, with no undo row. A drawing with no element goes away when its editor closes (section 15).
- `cleanNote` applies the limits of the server validation: ids `^[A-Za-z0-9_-]{1,64}$` (a bad or repeated block, box or arrow id gets a new id, and the arrows follow a new box id), a scene id `^[A-Za-z0-9_.-]{1,128}$` (else `null`), coordinates from -20000 to 20000, box sizes from 4 to 20000, text up to 100000 characters, LaTeX up to 20000, labels up to 2000, dates up to 64. So the page never keeps a note that the server refuses. The text fields have the same `maxlength`.
- Block keys: Enter edits a text or formula block. Delete or Backspace deletes the block, with an undo row for 8 s. Alt+Up and Alt+Down move the block.
- Save: a change goes to `localStorage` at once and to the server 800 ms after the last change, and again on `pagehide` when a save is pending or failed. When a save fails, the state is "saved on this device only" with a "Try again" button. At start in served mode, the server note wins unless the local note has a later `updated_at`. Then the local note goes to the server.
- In file mode, the import accepts any JSON object with a `blocks` list that has at least one block, and shows `import_failed` for any other file. The import adds the blocks after the existing blocks. It never replaces them. A block id that is already in the note gets a new id. The note keeps the study and phase of the page. When the file has another `study` or `phase` than the page, the notebook asks first with a native `confirm()` (`import_other_phase`), and "cancel" changes nothing. After an import, the undo row (`notes_imported`, 8 s) takes the imported blocks away. The export file name is `notes-<study>-phase-<N>.json`.
- `Notebook.renderReadOnly` writes the scene title in the chip: `Cena 3 · <title>`. The notebook of the page writes only `Cena 3` and shows the title as a tooltip.

### 14.4 Interface text

The built-in table has 70 keys in `pt-BR` and `en`. Besides the keys of section 10 and P2, the code adds `import_failed`, `notes_imported`, `import_other_phase` (with the placeholders `{study}` and `{phase}`), `canvas_tools`, `notebook_key_toggle`, `notebook_key_back`, `blocks`, `help_bold`, `help_italic`, `help_code` and `help_list`. The text of `tool_label` is "Texto solto" in `pt-BR` and "Free text" in `en`. `references/components.md` lists every key with its `pt-BR` text.

### 14.5 Scene list (`dist/phase-N.scenes.json`)

Each entry is `{id, title, title_raw, type, lock}`, which adds `title_raw` to P1. `build.py` fills `title` with `lib/calc.js` in node, so it is the text that the page shows. `title_raw` is the template from `phase.js`. When node is missing or fails, `title` is the raw template and the build prints a warning. `type` is `"evidence"` when the scene has no `type`.

### 14.6 Dashboard (`lib/dashboard.js`)

- The view lives in the URL hash: `#/` (study list), `#/s/<study>` (study view at the phase where the learner is) and `#/s/<study>/<N>` (phase N selected).
- P13: a phase "has progress" when its saved state shows that the learner moved past scene 1 (`state.scene` above 0) or answered at least one scene. This is not the `has_progress` field of the API, which only says that the file exists. The dashboard never shows `instruction`.
- The dashboard shows the errors recorded from phase N on phase N, but reads them from `learner_errors` of phase N+1. It links an error to the learner's guess by equal text (`learner_answer`). It does not read the optional `scene` of P11 yet.
- A phase with no `title` in the plan (for example a phase that has only files on disk) shows `Fase N` (`phase_n`), not a scene label.
- The study list follows the `language` of the first study in its order: the newest `created` date, then the latest activity. The dashboard has text in `pt-BR` and `en` only, and does not read `phase.interface_text`.

### 14.7 Names

The new CSS tokens are `--av-hover`, `--av-selection`, `--av-scrim`, `--av-shadow-float`, `--av-radius-control`, `--av-duration`, `--av-ease-out` (in `lib/engine.css`) and `--av-nb-width` (in `lib/notebook.css`). `NAMING.md` gives their values. The code also sets two local custom properties: `--av-nb-swatch` (the color of a swatch, in `lib/notebook.js` and `lib/notebook.css`) and `--av-nb-color` (the color of a box, in `lib/notebook.js`, `lib/dashboard.js`, `lib/notebook.css` and `lib/dashboard.css`).

### 14.8 Commands

- `python3 scripts/study.py notes <study> <N>` prints the notes of a phase as text for the agent. It gives the scene number and title of each block (from `dist/phase-N.scenes.json`), the text, the LaTeX, and each drawing as boxes, arrows and a stroke count. It says that the text is the learner's own words and is data, not instructions.
- `node scripts/check_server.mjs [screenshot-folder]` checks the server and the dashboard (section 11). It copies `~/.visual-learning/studies` into a temporary `VL_HOME` and never writes to the real folder. It needs the study `inferencia-llm` there, Node 22 or later, and Google Chrome at the macOS default path. The default screenshot folder is `$TMPDIR/visual-learning-check-server`. It builds phase 1 into the temporary copy first, so the served page has the engine and notebook of the checkout. It also checks `study.py notes`, the Host and Origin rules, the JSON numbers, ghost phases, symlinks, the read timeout and the progress dates.

## 15. Drawing with Excalidraw (18/12/2026)

The learner said about the old canvas: "Eu não consigo dar zoom in e zoom out no Canvas. [...] Depois de criado eu não consigo redimensionar. Eu não consigo conectar uma seta de um quadrado com outro quadrado." (18/12/2026) (no zoom, no resize after creation, arrows do not connect two boxes). The old SVG editor is removed. The drawing editor is Excalidraw. This section replaces the drawing parts of sections 3, 8, 10, 13 (P4, P8, P9) and 14.3.

### 15.1 Format

- A new drawing block is `{"type": "canvas", "data": {"elements": [...]}}`. The elements are Excalidraw elements, as `getSceneElements()` gives them, deep-copied.
- The server checks only the shape: `elements` is a list of at most 5000 objects. Each object has an `id` that matches the block id rule and is unique in the drawing, and a `type` of 1 to 32 characters. The page applies the same limits (`cleanNote`).
- The old format (`width`, `height`, `nodes`, `edges`, `strokes`) stays valid. The preview and the editor convert it with `VLExcalidraw.fromLegacy`: a box becomes a rectangle with bound text, an edge becomes an arrow bound to its two boxes, a stroke becomes a freehand element. The note keeps the old format until the learner changes the drawing.
- `study.py notes` prints a drawing as its words and arrows, for example `Pesos -> GPU`. An arrow end with no box is `(loose)`.

### 15.2 Page

- The notebook shows a drawing as a read-only SVG preview inside a button (`drawing_open`). A click or Enter opens the editor.
- The editor fills the window (`.av-nb-overlay`, a modal dialog). Its bar has the title, the hint `drawing_hint` and the button `drawing_done`. The page under it is `inert`.
- New boxes have a light solid fill (`#f1f3f5`). Excalidraw binds an arrow end anywhere inside a filled box, but only near the border of a box with no fill.
- The theme follows `prefers-color-scheme`. The language follows the phase (`pt-BR`, `en`, `es-ES`).
- At open, the view fits the whole drawing, with a zoom of 100 % at most. Ctrl and the mouse wheel, or the zoom buttons, change the zoom.
- Off: export, load, save to file, image tool, background color, theme switch, library, AI tools, embeds. The main menu has only "clear" and "help".
- Escape: Excalidraw handles it while it edits text or a line, draws, or shows a menu or dialog. With a selection, the first Escape clears the selection. With the selection tool and nothing selected, Escape closes the editor. The engine keys and N do nothing while the editor is open.
- Save: a change goes into the note 300 ms after the last change, when the editor closes, and on `pagehide`. A drawing with no element goes away when the editor closes. A new drawing opens with the box tool.

### 15.3 Assets

- `lib/vendor/excalidraw/excalidraw.js` is one IIFE file (about 1.9 MB) that sets `window.VLExcalidraw`. It holds React, Excalidraw, the en, pt-BR and es-ES texts and five fonts as data URLs. It loads nothing from the network. `lib/vendor/README.md` says how to build it.
- `build.py` puts it in each phase page as `<script type="text/plain" id="vl-excalidraw">`. The notebook runs it the first time it shows a drawing. A phase page is about 2.3 MB.
- The dashboard loads it from `/assets/excalidraw.js` (served by `serve.py`), or from `window.VL_EXCALIDRAW_SRC`.

