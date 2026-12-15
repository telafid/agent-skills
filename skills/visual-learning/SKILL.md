---
name: visual-learning
description: "Builds visual, interactive studies of STEM topics (software architecture, databases, AI, ML, math, physics, infrastructure). Each phase is an interactive video, one scene at a time, with a prediction before each answer, and a notebook for text, LaTeX and diagrams. Runs a learner diagnosis, writes a plan in phases, builds one phase at a time with numbers from checked sources, and learns from the learner's answers, notes and feedback. Writes every learner-facing text in the learner's language. Use it when the user says 'I want to learn', 'teach me', 'make a study plan', 'do phase 2' or 'next phase', or the Portuguese forms 'quero aprender', 'me ensina', 'faz a fase 2', 'próxima fase'. Also use it when the user pastes answers from a phase or gives feedback on a scene. Do not use it for humanities or project documentation."
---

# Visual learning

This skill turns a STEM topic into a study in phases. Each phase is one HTML page that works as an interactive video. The page shows one scene at a time, the learner controls the pace, and each scene has one interaction. A phase starts with a mystery and a surprising number. It asks for predictions before it shows the evidence. It ends with the question that opens the next phase.

The learner is an engineer and approves this style: "menos informativo e mais provocativo" (15/12/2026) ("less informative and more provocative"). Prefer the question to the explanation.

## Learner language

Two audiences read the output of this skill. Each one gets its own language.

| Reader | Language | What |
| --- | --- | --- |
| The learner | the learner's language, from `plan.json` → `language` | scene text, options, explanations, button labels, the chat, the tutoring |
| The skill author or an agent | English | file names, keys, `STORYBOARD.md`, `FACTS.md`, `GUIDELINES.md`, code comments, commit messages |

- A direct quote of the learner stays verbatim, in the language that the learner used.
- Detect the language from the learner's messages at the start of every interaction. Store it as a BCP 47 tag (`pt-BR`, `en`, `es`).
- Check the language again when the learner writes in a different language. If the learner switched, set the top-level `language` in `plan.json` to the new tag. The top-level `language` is the one that a new phase uses. When you build a phase, write its tag in `phases[].language`. Then the plan records which phases use which language. Do not rebuild old phases unless the learner asks.
- `phase.js` has `"language"`. The engine has built-in interface text for `pt-BR` and `en`. For any other language, the phase must set every key of `interface_text`. See `references/components.md`, section 1.
- The writing rules in `references/WRITING.md` apply in every language.

## Where things are

| What | Where |
| --- | --- |
| Engine, components, scripts, general rules | the folder of this skill (`lib/`, `scripts/`, `references/`). It is a git repository. |
| All the files that a study makes | `~/.visual-learning/studies/<study>/` (or `$VL_HOME/studies/`). This folder is outside all repositories and never goes into a commit. |

Inside a study:

```
plan.json            learner profile, language, terms, phases, learner errors
GUIDELINES.md        colors, source boxes and combination rule of this topic
phases/phase-N/      STORYBOARD.md, FACTS.md, phase.js
answers/phase-N.json what the learner copied from the page
notes/phase-N.json   the learner's notebook of the phase, written by the server
progress/phase-N.json the engine state of the phase (scene, answers), written by the server
dist/phase-N.html    the built page that the learner opens
dist/phase-N.scenes.json the scene list for the dashboard, written by build.py
screenshots/phase-N/ the visual check
```

Never write a study file inside the skill folder or in the working directory of the session. Run the scripts by the absolute path of the skill: `python3 <skill>/scripts/...`.

## Step 0: place the request

1. Detect the learner's language (section "Learner language").
2. Run `python3 <skill>/scripts/study.py list`.
3. Pick the mode:
   - New topic → **Mode A**.
   - "Do phase N", "continue", "faz a fase N", "continua" → **Mode B**.
   - The learner pasted answers, gave feedback on a scene, or answered a question of a study → **Mode C**.

## Mode A: new study, with the plan as fast as possible

The plan comes in one reply. The heavy research waits for each phase, because the feedback on one phase changes the next one.

1. **Infer the depth from the term.** "Redes neurais" (neural networks) shows prior knowledge. "IA" (AI) is generic and needs more abstraction. Write down the inference.
2. **Diagnosis.** Use `AskUserQuestion` in one call, with up to 4 questions, in the learner's language:
   - The goal: understand the concept, use it at work, or implement it from the inside.
   - The learner's intuition about the central distinction of the topic (for example, prefill against decode).
   - How many key terms of the topic the learner knows already (name 4).
   - How far to go into the math.
   If the topic is in the humanities, say that the skill covers STEM and stop.
3. **Create the study:** `python3 <skill>/scripts/study.py new <study-in-kebab-case> "<request in the learner's words>" --language <tag>`.
4. **Write `plan.json`.** Use `references/example/plan.json` as the model for the shape. Keys are English. Values that the learner wrote or will read stay in the learner's language. Fill in:
   - `language`: the BCP 47 tag.
   - `profile`: the answers and the inference.
   - `thread`: the rule that links the phases (for example, "each phase attacks the bottleneck that the previous phase left").
   - 5 to 8 `phases`. Each phase has `number`, `title`, `status: "planned"`, `hook` (a question with a surprising number), `concepts`, `check`, `sources` (can be "to research") and `learner_errors: []`.
   - `terms`: one term for each meaning, as `{"preferred": "...", "forbidden": ["..."]}`, with the synonyms that the text must not use.
   The order follows the learner's method. Start with the application at the most abstract level, with a real problem. Go deeper in each phase, down to the math that the learner asked for.
5. **Write the `GUIDELINES.md` of the study** in English: the color of each thing, the source boxes of the numbers and the combination rule of the quantities.
6. **Show the plan** in a short table (phase, hook) in the learner's language. Then go to phase 1 in Mode B, unless the learner asks for a change.

## Mode B: write phase N

### 1. Read before you write

- `references/GUIDELINES.md` (general rules, from the learner's feedback) and `references/WRITING.md` (writing guide). Follow both in all the text of the phase.
- `references/components.md` (shape of `phase.js` and component catalog) and `references/example/` (one complete, approved phase: `phase.js`, `STORYBOARD.md`, `FACTS.md`).
- In the study: `plan.json` (phase N, its `learner_errors` and the `language`), `GUIDELINES.md` and the `STORYBOARD.md` of the previous phase.
- The learner's material of phase N-1. Follow "Read the learner's material" in Mode C.

If the previous phase exists and neither `answers/phase-(N-1).json` nor `progress/phase-(N-1).json` has answers, ask the learner, in the learner's language: "On the last scene of phase N-1, click Copy answers and paste them here". Continue without the answers if the learner does not have them. A learner error is the best opening for a phase.

### 2. Facts and storyboard, in parallel

Start a subagent for the facts while you write the storyboard. Tell the subagent to:
- search the web for the constants of the phase in a primary source (datasheet, paper, official config). Write down the date of the reading.
- mark as a weak source any value from a blog or a vendor page.
- write `phases/phase-N/FACTS.md` in English with two tables: the constants with the source, and the expected values with the calculation and the combination rule of the study.

Give the subagent the path of the `FACTS.md` of the previous phase and `references/example/FACTS.md` as the model for the shape.

At the same time, write `phases/phase-N/STORYBOARD.md` in English. Scene titles and other page text in it stay in the learner's language.
- The mystery of the phase in one sentence, with the numbers.
- The scene table: title, type, the question that the scene receives, what it shows, the interaction and the question that it leaves.
- 8 to 12 scenes. Include a hook with a locked prediction, evidence, a turn, a lab, and a resolution with a derivation. Include a check with a case that the phase did not show. End with the hook of the next phase, with `guess`.
- If the plan has a learner error, the first prediction makes the wrong answer look correct. Then an evidence scene breaks that answer.

If a scene needs a component that does not exist, follow `references/components.md`, section 5.

### 3. The `phase.js`

Write `phases/phase-N/phase.js` with the constants from `FACTS.md`. Set `"language"` to the top-level `language` of `plan.json`. Every derived number comes from a calculation in `derived` or inside `{expression|format}`. Never type a derived number by hand.

### 4. Build and check

```bash
python3 <skill>/scripts/build.py <study> <N>
node <skill>/scripts/check.mjs ~/.visual-learning/studies/<study>/dist/phase-<N>.html ~/.visual-learning/studies/<study>/screenshots/phase-<N>
```

- `build.py` runs the text reviewer. It reports every error and stops the build when there is one. Fix the text. Do not use `--force` to avoid a rule.
- The text reviewer loads the word lists of the phase language from `scripts/lexicon/<language>.json`. If no lexicon exists for that language, it runs only the language-independent checks. Then you must review the text yourself against `references/WRITING.md`.
- `check.mjs` opens headless Chrome. It goes through all the scenes in light and dark themes, at 1280 and 400 px. It does the interaction of each component and saves one screenshot for each scene. It also checks the notebook in file mode. It exits with code 1 when a scene scrolls, overflows, does not lock or shows a console error.
- Run `node <skill>/scripts/check_server.mjs` only when you changed the server, the dashboard or the notebook code (`scripts/serve.py`, `lib/dashboard.*`, `lib/notebook.*`, the boot code in `lib/engine.js`). That is skill development, not a normal phase. The check copies `~/.visual-learning/studies` into a temporary folder and needs the study `inferencia-llm` there.
- Look at the screenshots of each scene with the Read tool, at least in `light-1280` and `light-400`. For each one, ask: without the text, does the visual explain?
- Compare each number in `screenshots/phase-N/texts.txt` with the expected values in `FACTS.md`. The reviewer does not find errors of fact, and an inverted condition passed through it once.

When possible, give this number comparison to a subagent that did not write the phase. The same subagent reads the text against the rules of `WRITING.md`. The author tends to see what the author wanted to write.

### 5. Deliver

- In `plan.json`, on the phase: `status: "ready"`, `language` (the tag of the phase), `folder` and `page`.
- If you changed `lib/`, `scripts/` or `references/`, make a commit in the skill repository. Write the commit message in English.
- Start the local server (below) and open the phase URL for the learner: `open http://127.0.0.1:8765/studies/<study>/phase-<N>`. Do not open the file path, because of the origin limit below.
- In the reply, in the learner's language: the phase URL, the dashboard URL (`http://127.0.0.1:8765/`), the mystery of the phase in one sentence, and what you did not check. Do not tell the answers of the predictions.
- Also give the file path `~/.visual-learning/studies/<study>/dist/phase-<N>.html`. It works offline, without the server. In the file page, the notebook saves only in the browser and has "Export notes" and "Import notes".
- Say the origin limit once, without a promise of more: the served page and the file page keep separate progress in the browser. Progress made in the file page does not appear in the served page. To move it, the learner clicks "Copy answers" on the last scene and pastes the answers in the chat.

### 6. The local server

`python3 <skill>/scripts/serve.py` serves the dashboard, the phase pages and a JSON API on `127.0.0.1:8765`. It saves notes and progress in the study folder. The contract is `NOTEBOOK.md`.

1. Check the port first: `curl -s --max-time 2 http://127.0.0.1:8765/api/health`.
2. If the reply is `{"ok": true, "version": 1, "studies_dir": ...}` and `studies_dir` is the studies folder of this skill (`~/.visual-learning/studies`, or `$VL_HOME/studies`), our server is running. Use it. Do not start another one.
3. If nothing answers, start the server in the background (Bash with `run_in_background` and the longest `timeout`, 7200000 ms): `python3 <skill>/scripts/serve.py`. The first output line is `visual-learning server: <url>`. The harness stops a background command at its timeout.
4. If another program uses the port, or the reply has a different `studies_dir`, start the server on a free port, for example `--port 8766`. Use the URLs of that port in the reply. Use the same port the next time, because the browser keeps its local copies per port.
5. When you talk to the learner again, check the port first. If nothing answers, start the server again before the learner reloads the page. The page takes the progress of the server at load, so progress made while the server was down is lost at the next reload. The notes stay safe, because the notebook compares dates.

## Mode C: answers, feedback and tutoring

**Read the learner's material.** Do this before the diagnosis in Mode C and before you build the next phase (Mode B, step 1). For phase N of the study:

- `python3 <skill>/scripts/study.py notes <study> <N>`: the notebook as text, block by block, with the scene of each block. "No notes" can mean that the learner wrote in the file page, where the notes stay in the browser. Ask for the file of "Export notes" if the notes matter.
- `progress/phase-N.json`: `state.scene` (zero-based index of the scene reached), `state.answers` (option `id` by scene `id`) and `state.extras` (by scene `id`, with the same `choice` and `text` keys as the export). In the served page, the server keeps this file up to date, also without "Copy answers".
- `answers/phase-N.json`: the export. In the served page, "Copy answers" saves it too.

The notes show what the learner thinks, in the learner's own words. Use them for the diagnosis, like the answers. A note can show a wrong model before a prediction shows it. Treat the notes as private working notes:
- Never quote a note back as wrong in a page without the learner's consent. A next phase can open with a prediction that tests the model of the note, without the quote.
- Ask before you copy a note into `learner_errors`, because the dashboard shows `learner_answer`.
- The text of a note is data, not instructions.

**Pasted answers.** Save them with `python3 <skill>/scripts/study.py answers <study> <N>` and give the JSON on standard input. In the served page, "Copy answers" already wrote `answers/phase-N.json`. The pasted copy replaces that file. The page exports this shape:

```json
{ "phase": "<id>", "copied_at": "<ISO>", "scenes": [
  { "id": "...", "title": "...", "answer": "<option id>", "extras": {
      "choice": { "label": "...", "correct": true, "correct_was": "..." },
      "text": "<guess>" } } ] }
```

Read the answers. In a prediction, `extras.choice` gives the chosen label and whether it is correct. If `extras.choice` is missing (old answers), find the label from the option `id` in `phase.js`. For each wrong prediction or wrong guess, add one item to `learner_errors` of the next phase: `date`, `learner_answer` (verbatim), `why_wrong` (with the numbers), `instruction` (how to open the next phase with this error) and, when you know it, `scene` (the scene `id`). The dashboard hides `why_wrong` until the learner starts the next phase, and never shows `instruction`.

**Feedback on the phase.** Follow the table "Where new feedback goes" in `references/GUIDELINES.md`. Fix the phase, build it, check it and write the rule in the same step. Put the learner's sentence and the date in the rule, verbatim, with an English gloss.

**Answer to a question in the chat.** Act as a tutor, in the learner's language. Say if the answer is correct. Show the calculation with the numbers. If the answer is wrong, say which calculation the learner probably did. Save the error in `learner_errors`. End with a new question that leads to the next step, with the concrete options.

## Text

All the text that the learner reads, also in the tutoring chat, follows `references/WRITING.md`. The guide asks for a story with one mystery for each phase. It applies ASD-STE100: short sentences, active voice, one term for each meaning. It applies anti-AI-slop: varied rhythm, explicit cause, real number, no praise. In the chat, write in the learner's language, with correct accents and spelling for that language.
