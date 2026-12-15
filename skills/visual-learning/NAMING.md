# Naming contract

This file is the single source for every name in the skill. Code, data and docs use these names. If you need a name that is not here, add it here in the same commit.

## Language policy

- Everything that the skill author or an agent reads is in English: file names, folder names, code identifiers, JSON keys, CSS classes, comments, commit messages, SKILL.md, references, storyboards, facts files, guidelines files.
- Everything that the learner reads is in the learner's language: scene text, options, explanations, button labels of the page, and the chat. The skill detects the language from the learner's messages and stores it as a BCP 47 tag in `plan.json` → `language` (for example `pt-BR`, `en`).
- A direct quote of the learner stays verbatim, in the language the learner used.
- The writing rules (ASD-STE100, anti-slop, storytelling) apply in every language. The banned-word lists are per language, in `scripts/lexicon/<language>.json`.

## Skill and folders

| Old | New |
| --- | --- |
| skill `aprender-visual` | skill `visual-learning` |
| repo `aprender-visual-v2` | repo `visual-learning` |
| `~/.aprender-visual/estudos/<estudo>/` | `~/.visual-learning/studies/<study>/` |
| env `AV_HOME` | env `VL_HOME` |
| `ferramentas/` | `scripts/` |
| `referencias/` | `references/` |
| `referencias/exemplo/` | `references/example/` |
| `historico/` | `history/` |

## Files

| Old | New |
| --- | --- |
| `ferramentas/caminhos.py` | `scripts/paths.py` |
| `ferramentas/estudo.py` | `scripts/study.py` |
| `ferramentas/montar.py` | `scripts/build.py` |
| `ferramentas/revisar_texto.py` | `scripts/review_text.py` |
| `ferramentas/conferir.mjs` | `scripts/check.mjs` |
| (new) | `scripts/lexicon/pt-BR.json`, `scripts/lexicon/en.json` |
| (new) | `scripts/serve.py`, `scripts/check_server.mjs` |
| (new) | `lib/notebook.js`, `lib/notebook.css` |
| (new) | `lib/dashboard.html`, `lib/dashboard.js`, `lib/dashboard.css` |
| (new) | `lib/vendor/katex/katex.min.js`, `lib/vendor/katex/LICENSE`, `lib/vendor/README.md` |
| (new) | `NOTEBOOK.md` (contract of the notebook, the server and the dashboard), `design/DESIGN.md` |
| `lib/motor.js` | `lib/engine.js` |
| `lib/motor.css` | `lib/engine.css` |
| `lib/componentes.js` | `lib/components.js` |
| `lib/expr.js` | `lib/calc.js` |
| `lib/pagina.html` | `lib/page.html` |
| `DIRETRIZES.md` | `GUIDELINES.md` |
| `ESCRITA.md` | `WRITING.md` |
| `componentes.md` | `components.md` |
| `ROTEIRO.md` | `STORYBOARD.md` |
| `FATOS.md` | `FACTS.md` |
| `fase.js` | `phase.js` |
| `plano.json` | `plan.json` |

## Study layout

```
~/.visual-learning/studies/<study>/
  plan.json
  GUIDELINES.md
  phases/phase-N/STORYBOARD.md
  phases/phase-N/FACTS.md
  phases/phase-N/phase.js
  answers/phase-N.json
  notes/phase-N.json        the notebook of the phase, written by serve.py
  progress/phase-N.json     the engine state of the phase, written by serve.py
  dist/phase-N.html
  dist/phase-N.scenes.json  [{id, title, title_raw, type, lock}], written by build.py
  screenshots/phase-N/<theme>-<width>/NN-<scene-id>.png   theme is light or dark
  screenshots/phase-N/report.json
  screenshots/phase-N/texts.txt
```

## Command lines

```
python3 scripts/study.py list
python3 scripts/study.py new <study> "<learner request>" [--language <tag>]
python3 scripts/study.py answers <study> <N>   < answers.json
python3 scripts/study.py notes <study> <N>
python3 scripts/serve.py [--port <port>] [--open]
python3 scripts/build.py <study> <N> [--force]
python3 scripts/review_text.py [--plan plan.json] [--language <tag>] FILE...
node scripts/check.mjs <page.html> <screenshot-folder>
node scripts/check_server.mjs [screenshot-folder]
```

## Globals and engine API

| Old | New |
| --- | --- |
| `window.FASE` | `window.PHASE` |
| `window.MOTOR` | `window.ENGINE` |
| `Motor.iniciar(fase, alvo)` | `Engine.start(phase, target)` |
| `Motor.registrar(nome, fabrica)` | `Engine.register(name, factory)` |
| `Motor.el` | `Engine.el` |
| `Contas.preencher` / `Contas.criarEscopo` / `Contas.formatar` | `Calc.fill` / `Calc.createScope` / `Calc.format` |
| `ctx.preencher` | `ctx.fill` |
| `ctx.animar` | `ctx.animate` |
| `ctx.escopo` | `ctx.scope` |
| `ctx.formatos` | `ctx.formats` |
| `ctx.textos` | `ctx.texts` |
| `ctx.reduzido` | `ctx.reduced` |
| `ctx.cor` | `ctx.color` |
| `ctx.resposta()` | `ctx.answer()` |
| `ctx.responder(v)` | `ctx.setAnswer(v)` |
| `ctx.lerExtra(k)` / `ctx.gravarExtra(k, v)` | `ctx.getExtra(k)` / `ctx.setExtra(k, v)` |
| `ctx.respostaDe(id)` | `ctx.answerOf(id)` |
| `MOTOR.respostas()` | `ENGINE.answers()` |
| `MOTOR.estado()` / `MOTOR.irPara(i)` | `ENGINE.state()` / `ENGINE.goTo(i)` |
| localStorage prefix `aprender-visual:` | `visual-learning:` |
| `Contas.criarEscopo(...)` scope: `.valor(expr)` / `.com(vars)` | `.value(expr)` / `.with(vars)`, plus `.locale` |
| `ctx.animar({dur, atraso, quadro, fim, suave})` → `{parar()}` | `ctx.animate({dur, delay, frame, done, ease})` → `{stop()}` |
| component handle `{destruir()}` | `{destroy()}` |
| saved state `{cena, respostas, extras}` | `{scene, answers, extras}` |
| extras keys `escolha {rotulo, certa, certa_era}`, `texto`, `colocados`, `passagens`, `passos`, `vars`, `zoom` | `choice {label, correct, correct_was}`, `text`, `placed`, `passes`, `steps`, `vars`, `zoom` |
| `data-cena` / `data-tipo` | `data-scene` / `data-type` |
| progress states `av-seg-atual/feita/aberta/fechada` | `av-seg-current/done/open/closed` |
| state classes `parte`, `ativo`, `lendo`, `lida` | `part`, `active`, `reading`, `read` |

The engine reads the legacy key `aprender-visual:<id>` once, when `visual-learning:<id>` is empty, translates the old state shape and saves it under the new key.

`scripts/lexicon/<language>.json` keys: `language`, `banned`, `praise`, `imperatives`, `passive` (regex; group 2 is the participle), `passive_ok` (words that the passive pattern must skip).

`review_text.py` also takes `--language <tag>` (else plan.json `language`, else the phase `language`, else `en`).

CSS classes keep the prefix `av-` but the words after it are English (for example `av-cena` → `av-scene`, `av-opcao` → `av-option`). Color tokens become English: `--av-azul` → `--av-blue`, `laranja` → `orange`, `verde` → `green`, `violeta` → `violet`, `cinza` → `gray`. Translate the other color tokens the same way and list them in `references/components.md`.

The other tokens of `lib/engine.css`: `--av-vermelho` → `--av-red`, `--av-fundo` → `--av-bg`, `--av-papel` → `--av-paper`, `--av-tinta` → `--av-ink`, `--av-suave` → `--av-muted`, `--av-linha` → `--av-line`, `--av-linha-forte` → `--av-line-strong`, `--av-foco` → `--av-focus`, `--av-raio` → `--av-radius`. `--av-sans` and `--av-mono` stay.

Code identifiers that the docs name: `CHAVES_OCULTAS` (in `scripts/review_text.py`) → `HIDDEN_KEYS`, `interagir` (in `scripts/check.mjs`) → `interact`. The lab scope variable `__escala` (value of the full bar, usable in `axis_label`) → `__scale`.

## Interface text keys (engine)

The engine has built-in interface text for `pt-BR` and `en`, picked by `phase.language`. `phase.interface_text` overrides single keys.

`previous, next, replay, pause, resume, locked, scene, of, sources, close, correct, wrong, restart, copy, copied, copy_failed`

Added by the code migration (these strings were hard-coded in Portuguese before): `your_answer` (label under the chosen option, shown by CSS `content: attr(data-your-answer)`), `options` (default aria-label of a choice), `scene_list` (aria-label of the progress bar), `per` (aria-label of a curve, "y per x"). `noscript` is not an engine key: `build.py` puts it in `<noscript>`, from `phase.interface_text.noscript` or a built-in text for `pt-BR` and `en`.

Page template placeholders (`lib/page.html`): `{{LANG}}` (from `phase.language`), `{{TITLE}}`, `{{NOSCRIPT}}`, `{{CSS}}`, `{{SCRIPTS}}`.

Added by the notebook (the notebook reads them from the same merged table): `notebook, notebook_open, notebook_close, add_text, add_math, add_canvas, new_block, delete_block, move_up, move_down, block_deleted, undo, redo, retry, saving, saved, saved_local, export_notes, import_notes, import_failed, tool_select, tool_box, tool_arrow, tool_label, tool_pen, tool_eraser, canvas_tools, expand, color, color_ink, color_blue, color_orange, color_green, color_violet, color_gray, notebook_empty, notebook_empty_hint, notebook_key_toggle, notebook_key_back, from_scene, this_scene, blocks, math_error, math_source, help_bold, help_italic, help_code, help_list, notes_imported, import_other_phase`. The table has 70 keys in all. `references/components.md` gives each key with its `pt-BR` text.

The page also inlines `window.VL_PAGE = {study, phase}` (written by `build.py`) and ends with `Engine.boot(window.PHASE, document.getElementById('app'), window.VL_PAGE)`.

## Notebook, server and dashboard

The contract is `NOTEBOOK.md`. Section 14 of that file records the code as built.

Globals and API:

| Name | What it is |
| --- | --- |
| `Engine.boot(phase, target, page)` | detects the mode, loads the server progress, starts the engine and mounts the notebook |
| `Engine.start(phase, target, hooks)` | `hooks` (optional): `onSave(state)`, `onScene(index)`, `onCopy(answers)` |
| `Engine.interfaceText(language)` | the built-in interface text of a language |
| `ENGINE.texts`, `ENGINE.sceneTitles()` | the merged interface text, and the filled scene titles |
| `window.VL_PAGE` | `{study, phase}`, inlined by `build.py` |
| `window.Notebook` | `Notebook.mount(options)`, `Notebook.renderReadOnly(container, note, {language, scale, scenes, titles, texts})`, `Notebook.cleanNote`, `Notebook.renderMarkdown` |

`localStorage` keys: `visual-learning:<phase id>` (progress, as before), `visual-learning:progress-updated:<phase id>` (ISO date of the last change of the progress), `visual-learning:notes:<phase id>` (notes), `visual-learning:notebook-open:<phase id>` (`1` when the notebook is open).

Server: default port `8765`, host `127.0.0.1`. Routes are in `NOTEBOOK.md`, sections 6 and 14.1. The phase page is `/studies/<study>/phase-<N>`. The dashboard is `/`, with the hash routes `#/`, `#/s/<study>` and `#/s/<study>/<N>`.

CSS class prefixes: `av-nb-` (notebook), `av-db-` (dashboard). Shared class names: `av-shell` (the row that holds the player and the notebook), `av-svg` (inline icon), `av-kbd` (key hint).

New CSS tokens:

| Token | File | Light value |
| --- | --- | --- |
| `--av-hover` | `lib/engine.css` | `color-mix(in srgb, var(--av-ink) 6%, transparent)` |
| `--av-selection` | `lib/engine.css` | `color-mix(in srgb, var(--av-blue) 22%, transparent)` |
| `--av-scrim` | `lib/engine.css` | `rgba(27, 33, 48, .32)` |
| `--av-shadow-float` | `lib/engine.css` | two shadows, darker in the dark theme |
| `--av-radius-control` | `lib/engine.css` | `8px` |
| `--av-duration` | `lib/engine.css` | `220ms` |
| `--av-ease-out` | `lib/engine.css` | `cubic-bezier(.16, 1, .3, 1)` |
| `--av-nb-width` | `lib/notebook.css` | `clamp(340px, 27vw, 420px)` |

Local custom properties (set per element by the code, no theme value): `--av-nb-swatch` (color of a swatch) and `--av-nb-color` (color of a box).

`--av-hover`, `--av-selection`, `--av-scrim` and `--av-shadow-float` have a dark value too. `lib/dashboard.css` repeats the engine tokens that it uses, except `--av-scrim`.

## Components

| Old | New |
| --- | --- |
| `escolha` | `choice` |
| `caixas` | `boxes` |
| `classificar` | `sort` |
| `laboratorio` | `lab` |
| `derivacao` | `derivation` |
| `corrida` | `race` |
| `laco` | `loop` |
| `palpite` | `guess` |

## `phase.js` keys

Top level: `id, language, study, title, constants, derived, formats, sources, scenes, interface_text`.

| Old | New | | Old | New |
| --- | --- | --- | --- | --- |
| `plano` | `study` | | `cenas` | `scenes` |
| `titulo` | `title` | | `blocos` | `blocks` |
| `constantes` | `constants` | | `tipo` | `type` |
| `derivados` | `derived` | | `trava` | `lock` |
| `formatos` | `formats` | | `rotulo` | `label` |
| `fontes` | `sources` | | `apoio` | `lead` |
| `paragrafos` | `paragraphs` | | `ponte` | `bridge` |
| `lista` | `list` | | `nota` | `note` |
| `textos_da_interface` | `interface_text` | | `valor` | `value` |
| `nome` | `name` | | `fonte` | `source` |
| `escala` | `scale` | | `casas` | `decimals` |
| `unidade` | `unit` | | `colado` | `attached` |
| `antes` | `prefix` | | `faixas` | `ranges` |
| `ate` | `to` | | `de` | `from` |
| `caixas` | `boxes` | | `caixa` | `box` |
| `itens` | `items` | | `cor` | `color` |
| `tracejada` | `dashed` | | `enunciado` | `stem` |
| `rotulo_grupo` | `group_label` | | `opcoes` | `options` |
| `certa` | `correct` | | `explicacao` | `explanation` |
| `rotulo_bandeja` | `tray_label` | | `instrucao` | `instruction` |
| `instrucao_caixa` | `box_instruction` | | `cartoes` | `cards` |
| `dica` | `hint` | | `porque` | `why` |
| `erros` | `mistakes` | | `conclusao` | `conclusion` |
| `vars` | `vars` | | `grupos` | `groups` |
| `fixos` | `fixed` | | `controles` | `controls` |
| `var` | `var` | | `deslizante` (control type) | `slider` |
| `botoes` (control type and loop buttons) | `buttons` | | `inteiro` | `integer` |
| `formato` | `format` | | `atalhos` | `presets` |
| `valores` | `values` | | `entrada` | `enter` |
| `barras` | `bars` | | `conta` | `calc` |
| `escala_barras` | `bar_scale` | | `destaque` | `highlight` |
| `rotulo_eixo` | `axis_label` | | `lupa` | `magnifier` |
| `inicial` | `initial` | | `leituras` | `readouts` |
| `forte` | `strong` | | `curva` | `curve` |
| `formato_x` / `formato_y` | `x_format` / `y_format` | | `ticks_x` | `x_ticks` |
| `rotulo_x` / `rotulo_y` | `x_label` / `y_label` | | `regioes` | `regions` |
| `lado` | `side` | | `marcas` | `marks` |
| `pontos` | `points` | | `se` | `if` |
| `legenda` | `legend` | | `simbolo` | `symbol` |
| `passos` | `steps` | | `formula` | `formula` |
| `botao` | `button` | | `botao_fim` | `button_done` |
| `duracao` | `duration` | | `quadrado` | `square` |
| `legenda_quadrado` | `square_legend` | | `pistas` | `lanes` |
| `taxa` | `rate` | | `rotulo_relogio` | `clock_label` |
| `formato_contagem` | `count_format` | | `formato_relogio` | `clock_format` |
| `animacao_ms` | `animation_ms` | | `tokens_visiveis` | `visible_tokens` |
| `camadas` | `layers` | | `auto` | `auto` |
| `rotulo_texto` | `text_label` | | `rotulo_memoria` | `memory_label` |
| `rotulo_calculo` | `compute_label` | | `detalhe_calculo` | `compute_detail` |
| `rotulo_passagens` | `passes_label` | | `leitura` | `read` |
| `acumulado` | `accumulated` | | `total` | `total` |
| `um` / `dez` | `one` / `ten` | | `exemplo` | `placeholder` |
| `gravado` | `saved` | | `dur` | `dur` |

Scene `type` values (CSS only): `prediction, evidence, sort, loop, lab, derivation, check, hook`. The old CSS-only scene type `lado` → `side` (class `av-scene-side`, two columns). The example phase had a scene type `batch`; it became `lab`. Curve region `side` values: `dir` → `right`.

Author names in the example phase (`references/example/phase.js`, same in the study): constants `camadas` → `layers`, `medido` → `measured`, `med_alto` / `med_baixo` / `med_a100` → `meas_high` / `meas_low` / `meas_a100`; derived `contas` → `ops`, `t_leitura` → `t_read`, `t_contas` → `t_ops`, `teto` → `ceiling`, `ingenua` → `naive`, `espera` → `wait`, `razao` → `ratio`, `virada` → `crossover`, `viradaA` → `crossoverA`; formats `tempo` → `time`, `bi` / `bi0` → `bn` / `bn0`. Scene ids, option ids, card ids and box ids stay Portuguese, because the learner's saved answers use them as keys. Scene ids and author variables (`t_leitura`, `teto`) are author names: use English in new phases. The example phase may keep its variable names only if a translation would change no behavior and cost a risk; prefer English.

The `id` of an existing phase is a stored key, not a name. Keep `"inferencia-llm/fase-1"` as the `id` of that phase, because the learner's browser keeps progress under it. New phases use `"<study>/phase-N"`.

## Answers export

```json
{ "phase": "<id>", "copied_at": "<ISO>", "scenes": [
  { "id": "...", "title": "...", "answer": "<option id>", "extras": {
      "choice": { "label": "...", "correct": true, "correct_was": "..." },
      "text": "<guess>" } } ] }
```

## `plan.json` keys

| Old | New |
| --- | --- |
| `id` | `id` |
| `tema` | `topic` |
| `pedido_do_aluno` | `learner_request` |
| `criado` | `created` |
| (new) | `language` |
| `perfil` | `profile` |
| `area` | `area` |
| `objetivo` | `goal` |
| `profundidade_inferida` | `inferred_depth` |
| `diagnostico` | `diagnosis` |
| `metodo` | `method` |
| `termos` | `terms` |
| `certo` / `proibidos` | `preferred` / `forbidden` |
| `fio` | `thread` |
| `fases` | `phases` |
| `numero` | `number` |
| `titulo` | `title` |
| `status` values `planejada` / `pronta` | `planned` / `ready` |
| `gancho` | `hook` |
| `conceitos` | `concepts` |
| `verificacao` | `check` |
| `fontes` | `sources` |
| `erros_do_aluno` | `learner_errors` |
| `data` / `resposta_do_aluno` / `por_que_esta_errada` / `instrucao` | `date` / `learner_answer` / `why_wrong` / `instruction` |
| `pasta` / `pagina` | `folder` / `page` |
| (new) | `learner_errors[].scene`: optional, the scene `id` where the learner gave the answer (NOTEBOOK.md P11). |
| `diagnostico` question ids of the example: `prefill_contra_decode`, `kv_cache_quantizacao_batching_speculative`, `matematica` | `prefill_vs_decode`, `kv_cache_quantization_batching_speculative`, `math` |
| (new) | `phases[].language`: the learner language of that phase, written when the phase is built. The top-level `language` is the current one, and a new phase uses it. A mismatch between the two records a language switch. |

Values that the learner wrote or will read (topic, hooks, concepts, quotes) stay in the learner's language. Keys are English.
