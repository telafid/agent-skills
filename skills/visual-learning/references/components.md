# Phase format and component catalog

Read this file before you write a `phase.js`. The complete, checked example is `references/example/phase.js` (phase 1 of the LLM inference study). Copy its shape.

All keys are English. All values that the learner reads are in the phase language (`language`).

## 1. The file `phase.js`

The file defines `window.PHASE = { ... }` with pure JSON (double quotes, no functions).

| Key | What it is |
| --- | --- |
| `id` | `"<study>/phase-<n>"`. The engine uses the `id` as the `localStorage` key, with the prefix `visual-learning:`. Do not change the `id` of a phase that exists, because the learner's browser keeps the progress under it. For this reason, the example keeps `"inferencia-llm/fase-1"`. |
| `language` | BCP 47 tag of the learner's language, from `plan.json` (for example `pt-BR`, `en`). It picks the built-in interface text. |
| `study` | Short name of the study. It shows at the top. |
| `title` | `"Phase N of M: <name>"`, in the learner's language. |
| `constants` | `{ "P": {"value": 8030261248, "name": "...", "source": "..."} }`. Every number from a source goes here, with the source. |
| `derived` | `{ "t_read": "bytes/BW" }`. Calculations from the constants and from other derived values. |
| `formats` | How to show a number. See section 2. |
| `sources` | `{ "title", "paragraphs": [...], "list": [{"title", "url", "note"}] }`. It shows behind the sources button. Declare the simplifications here. |
| `scenes` | The list of scenes, in order. See section 3. |
| `interface_text` | Labels of the engine buttons and messages. Optional for `pt-BR` and `en`. Required, with every key, for any other language. |

### Interface text keys

The engine has built-in text for `pt-BR` and `en`. `interface_text` overrides single keys. For any other language, set all 71 keys: the 70 keys of `INTERFACE_TEXT` in `lib/engine.js` and `noscript`. The notebook keys start at `notebook` in the table. The engine passes the same merged table to the notebook, so `interface_text` overrides the notebook keys too.

| Key | What the engine shows | Built-in `pt-BR` text |
| --- | --- | --- |
| `previous` | button to go to the previous scene | Anterior |
| `next` | button to go to the next scene | Próxima |
| `replay` | button to replay the animation | Repetir |
| `pause` | button to pause the animation | Pausar |
| `resume` | button to resume the animation | Continuar |
| `locked` | message on a locked scene before the learner answers | Responda para seguir |
| `scene` | the word before the scene number in the progress bar | Cena |
| `of` | the word between the scene number and the total | de |
| `sources` | button that opens the sources | Fontes |
| `close` | button that closes the sources | Fechar |
| `correct` | label of a correct answer | Certo. |
| `wrong` | label of a wrong answer | Não foi dessa vez. |
| `restart` | button that clears the answers and starts again | Recomeçar a fase |
| `copy` | button on the last scene that copies the answers | Copiar respostas |
| `copied` | message after a copy | Respostas copiadas. Cole na conversa. |
| `copy_failed` | message when the copy fails, above the text to copy by hand | Copie o texto abaixo e cole na conversa. |
| `your_answer` | small tag under the option the learner chose | sua resposta |
| `options` | accessible name of the list of options | Opções |
| `scene_list` | accessible name of the progress bar | Cenas da fase |
| `per` | word between a number and its rate unit | por |
| `notebook` | name of the notebook, on the tab and the toolbar button | Caderno |
| `notebook_open` | accessible name of the tab that opens the notebook | Abrir o caderno |
| `notebook_close` | button that closes the notebook | Fechar o caderno |
| `add_text` | button that adds a text block | Texto |
| `add_math` | button that adds a formula block | Fórmula |
| `add_canvas` | button that adds a drawing block | Desenho |
| `new_block` | accessible name of the group of add buttons | Novo bloco |
| `delete_block` | button that deletes a block | Apagar o bloco |
| `move_up` | button that moves a block up | Subir o bloco |
| `move_down` | button that moves a block down | Descer o bloco |
| `block_deleted` | message after the learner deletes a block, with the undo button | Bloco apagado. |
| `undo` | button that undoes the last change of a drawing or a delete | Desfazer |
| `redo` | button that redoes the change that the learner undid | Refazer |
| `retry` | button that sends the notes to the server again after a failed save | Tentar de novo |
| `saving` | save state while the save runs | Salvando… |
| `saved` | save state after the server saved the notes | Salvo |
| `saved_local` | save state when only the browser has the notes | Salvo só neste dispositivo |
| `export_notes` | button that downloads the notes as a JSON file (file mode) | Exportar notas |
| `import_notes` | button that loads the notes from a JSON file (file mode) | Importar notas |
| `import_failed` | message when the imported file has no notes | Este arquivo não tem notas do caderno. |
| `notes_imported` | text of the undo row after an import | Notas importadas. |
| `import_other_phase` | question before an import of a file of another study or phase (`{study}`, `{phase}`) | Este arquivo é do estudo "{study}", fase {phase}. Esta página é de outra fase. Importar as notas mesmo assim? |
| `tool_select` | drawing tool: select and move (key V) | Selecionar |
| `tool_box` | drawing tool: box (key B) | Caixa |
| `tool_arrow` | drawing tool: arrow between two boxes (key A) | Seta |
| `tool_label` | drawing tool: text with no box (key T) | Texto solto |
| `tool_pen` | drawing tool: freehand stroke (key D) | Caneta |
| `tool_eraser` | drawing tool: eraser (key E) | Borracha |
| `canvas_tools` | accessible name of the drawing toolbar | Ferramentas do desenho |
| `expand` | button that enlarges a drawing | Ampliar |
| `color` | button that opens the colors of the drawing | Cor |
| `color_ink` | color 1 (key 1) | Tinta |
| `color_blue` | color 2 (key 2) | Azul |
| `color_orange` | color 3 (key 3) | Laranja |
| `color_green` | color 4 (key 4) | Verde |
| `color_violet` | color 5 (key 5) | Violeta |
| `color_gray` | color 6 (key 6) | Cinza |
| `notebook_empty` | title of the empty notebook | Nada escrito nesta fase ainda |
| `notebook_empty_hint` | text of the empty notebook | Antes de responder, escreva o que você acha. O caderno guarda a cena em que você escreveu. |
| `notebook_key_toggle` | key hint after N in the empty notebook | abre e fecha |
| `notebook_key_back` | key hint after Esc in the empty notebook | volta para a cena |
| `from_scene` | accessible name of the scene chip of a block, before the scene number | Escrito na cena |
| `this_scene` | chip text when the block belongs to the current scene | esta cena |
| `blocks` | word after the block count on the tab and the toolbar button | blocos |
| `math_error` | message under a formula that KaTeX cannot render | Erro na fórmula. O texto fica salvo como está. |
| `math_source` | accessible name of the LaTeX field of a formula block | Fonte LaTeX |
| `help_bold` | syntax hint of the text block: bold | negrito |
| `help_italic` | syntax hint of the text block: italic | itálico |
| `help_code` | syntax hint of the text block: code | código |
| `help_list` | syntax hint of the text block: list | lista |
| `noscript` | text when JavaScript is off (read by `build.py`) | Esta fase precisa de JavaScript. |

## 2. Expressions and formats

Every text accepts `{expression|format}`. The page calculates the expression from the constants, the derived values and the lab variables, and formats the result.

- The expression accepts numbers, names, `+ - * / ^`, parentheses and the functions `min`, `max`, `abs`, `round`, `log10` and `sqrt`.
- The format is a name from `formats`: `{"scale": 1e-9, "decimals": 2, "unit": "GB"}`. Other keys:
  - `sig`: significant digits.
  - `attached`: unit without a space, as `%` and `×`.
  - `prefix`: text before the number.
  - `ranges`: a list of formats with `to`. It changes the unit by the size of the value.
- Inside a lab, `{__scale|format}` gives the value of the full bar.
- Do not type a derived number by hand in the text. Write the calculation. Then the number on the page and the calculation never disagree.

## 3. The scene

| Key | What it is |
| --- | --- |
| `id` | Short name, kebab-case, in English for new phases. It becomes the name of the screenshot. |
| `label` | Small line above the title, in the learner's language. The kinds are: prediction, evidence, interaction, turn, lab, resolution, check, next phase. In `pt-BR` the example uses Previsão, Evidência, Interação, Virada, Laboratório, Resolução, Verificação, Próxima fase. |
| `type` | Only a CSS class (`av-scene-<type>`). It does not pick a component. Values: `prediction`, `evidence`, `sort`, `loop`, `lab`, `derivation`, `check`, `hook`, `side`. |
| `lock` | `true` on a prediction scene. The learner can go on only after an answer. |
| `title` | A question on a prediction scene. A statement on an evidence scene. |
| `lead` | A maximum of two sentences, with the numbers. |
| `blocks` | The list of components. `blocks[].type` picks the component. |
| `bridge` | The question that the scene leaves for the next scene, with the concrete options. |
| `note` | Small note at the bottom of the scene. It does not show on a phone. |

## 4. Components

Each block is `{"type": "<component>", ...}`. Every text accepts `{expression|format}`.

### Colors

Colors are names. A block uses the name, and the CSS uses the variable `--av-<name>` from `lib/engine.css`.

| Name in `phase.js` | CSS variable | Old name |
| --- | --- | --- |
| `blue` | `--av-blue` | `azul` |
| `orange` | `--av-orange` | `laranja` |
| `green` | `--av-green` | `verde` |
| `violet` | `--av-violet` | `violeta` |
| `gray` | `--av-gray` | `cinza` |
| `red` | `--av-red` | `vermelho` |

The other tokens of `lib/engine.css` are not colors for a block. They are: `--av-bg` (old `fundo`), `--av-paper` (`papel`), `--av-ink` (`tinta`), `--av-muted` (`suave`), `--av-line` (`linha`), `--av-line-strong` (`linha-forte`), `--av-focus` (`foco`), `--av-radius` (`raio`), `--av-sans` and `--av-mono`. The notebook added more tokens that are not block colors. `NAMING.md` lists them.

### `choice`: prediction with options

Use it on a scene with `lock: true`. The learner picks an option and sees the explanation of that option. If the option is wrong, the learner also sees the explanation of the correct option.

- `boxes` (optional): source boxes above the question, in the shape of the component `boxes`.
- `stem` (optional), `group_label`.
- `options`: `[{"id", "label", "unit", "correct": true, "explanation"}]`. The `label` is the number or a short phrase. The `unit` is only the unit (rule 3.1). The `explanation` of a wrong option says which calculation the learner probably did.
- The answer export records the option `id` in `answer` and the label and result in `extras.choice`.

### `boxes`: numbers grouped by source

- `boxes`: `[{"title", "color", "dashed": true, "items": [{"label", "value", "color"}]}]`.
- No interaction. Use it inside `choice` or next to another component.

### `sort`: put cards into boxes

The learner picks a card and then the box. A correct card goes into the box. A wrong card comes back with the reason.

- `tray_label`, `instruction`, `box_instruction`, `conclusion`.
- `boxes`: `[{"id", "title", "color", "dashed", "hint"}]`.
- `cards`: `[{"id", "value", "label", "color", "box": "<id of the correct box>", "why", "mistakes": {"<id of a wrong box>": "reason"}}]`.

### `lab`: controls, bars, readouts and curve

The most general component. Use it for "change X and see Y".

- `vars`: the lab variables and the initial value as an expression (`{"f": "F", "b": "bpp"}`).
- `groups`: boxes of controls. `[{"title", "color", "dashed", "fixed": [box items], "controls": [...]}]`.
  - Slider: `{"var", "type": "slider", "label", "min", "max", "scale": "log", "integer": true, "format", "color"}`.
  - Buttons: `{"var", "type": "buttons", "label", "format", "color", "options": [{"label", "value"}]}`.
- `presets`: `[{"label", "values": {"var": "expression"}}]`. Ready cases for the learner to compare.
- `enter`: `{"from": {"var": "value"}}`. When the scene enters, the variable moves from this value to the value in `vars`.
- `bars`: `[{"label", "color", "value": "expression", "calc": "text with the live calculation"}]`. The bars use the same scale (`bar_scale`, an expression, or the largest bar).
- `highlight`: `{"label": "decides the time"}` marks the largest bar.
- `axis_label`: text of the scale. It accepts `{__scale|format}`.
- `magnifier`: `{"min", "max", "initial", "label", "format"}`. It enlarges the bars to show a very small bar.
- `readouts`: `[{"label", "calc", "color", "strong": true}]`.
- `curve`: `{"x": "var", "y": "expression", "xmin", "xmax", "ymin", "ymax", "x_format", "y_format", "x_ticks", "x_label", "y_label", "color", "regions": [{"from", "to", "color", "label", "side"}], "marks": [{"x", "label"}], "points": [{"x", "label", "color", "if"}]}`. The axes use a log scale.

### `derivation`: formula step by step

- `legend`: groups of symbols by source. `[{"title", "color", "dashed", "items": [{"symbol", "label", "value", "color"}]}]`.
- `steps`: `[{"formula", "note"}]`. In the formula, `[P]` paints the symbol with its color from the legend. The note links the step to a calculation that the learner saw already.
- `button`, `button_done`.

### `race`: lanes that fill on the same clock

It compares two or more rates. The squares fill with time, and the learner drags the clock.

- `duration` (seconds), `square` (how much one square is worth), `square_legend`.
- `lanes`: `[{"label", "rate": "expression per second", "color"}]`.
- `clock_label`, `count_format`, `clock_format`, `animation_ms`, `conclusion`.

### `loop`: a process that repeats, with a cost that accumulates

Made for the token generation loop. It serves any process in which each iteration reads or pays the same cost again.

- `prompt`, `tokens` (the generated sequence), `visible_tokens`, `layers`, `dur`, `auto`.
- `text_label`, `memory_label`, `compute_label`, `compute_detail`, `passes_label`.
- `read`: `{"label", "total": "expression", "format"}`. `accumulated`: `{"label", "format"}`.
- `buttons`: `{"one", "ten"}`.

### `guess`: open answer

Use it in the hook of the next phase. The text goes into the copied answers as `extras.text`.

- `label`, `placeholder`, `button`, `saved`.

## 5. New component

Before you make one, try the parameters of a component that exists. The `lab` covers most cases of "change X and see Y".

If no component fits, write the reason in `STORYBOARD.md`. Then:

1. Register the component in `lib/components.js` with `Engine.register('<name>', function (blockRoot, d, ctx) { ... })`. Use `ctx.fill` (text with expressions), `ctx.animate` (it obeys pause and reduced motion), `ctx.setAnswer` (lock), `ctx.setExtra` and `ctx.getExtra` (state). Other context members: `ctx.scope`, `ctx.formats`, `ctx.texts`, `ctx.reduced`, `ctx.color`, `ctx.answer()` and `ctx.answerOf(id)`.
2. Write the interaction branch in `scripts/check.mjs`, in the function `interact`.
3. Make sure that `scripts/review_text.py` reads the texts of the component and skips the keys that the learner does not see (`HIDDEN_KEYS`).
4. Document the component in this file.
5. Make a commit in the skill repository, with the message in English.

## 6. The learner notebook

The notebook is an engine feature. A `phase.js` needs nothing for it: no key, no block and no component. `build.py` puts `lib/notebook.js`, `lib/notebook.css` and KaTeX into every page. The contract is `NOTEBOOK.md`.

What an author must know:

- The learner opens the notebook with the key N or with the notebook button. The learner writes text, formulas and drawings. Each block keeps the `id` of the scene that was open when the learner made it. Thus a scene `id` is also a key of the notes. Do not rename a scene `id` of a built phase.
- The phase `id` is also the key of the notes in `localStorage` (`visual-learning:notes:<phase id>`). Do not change it.
- The notebook text uses the interface text keys of section 1. For `pt-BR` and `en`, do nothing. For another language, set the notebook keys in `interface_text` with the other keys.
- The dashboard does not read `interface_text`. It has its own text in `pt-BR` and `en` only. For another language, the dashboard shows English.
- The engine keys (arrows, space, R, P) do nothing when the focus is inside the notebook (`.av-nb`, which holds its drawing surface). An `svg` of a scene does not stop them: if a new component puts a focusable element inside an `svg` and needs the arrow keys, it must stop the event itself.
- At 1280 px and wider, the open notebook docks at the right and the scene area becomes narrower by `--av-nb-width` (340 to 420 px). A scene must still fit without a scroll. `check.mjs` measures this only for a scene with the `id` `batch`. The scene screenshots show the notebook closed. For another dense scene, open the notebook at 1280 px and look at the scene yourself.
