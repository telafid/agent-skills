# Design guidelines

These rules apply to every phase of every study. They come from the learner's feedback, and each rule has the quote that caused it. A rule applies to every phase, not only to the scene that caused the feedback.

The rules of one topic only (colors, source boxes, terms, concept errors) stay in the study, in `~/.visual-learning/studies/<study>/GUIDELINES.md` and in `plan.json`.

The learner's quotes stay verbatim in Portuguese, the language that the learner used. An English gloss follows each quote in parentheses.

## 0. Where new feedback goes

| The feedback is about | Write it in |
| --- | --- |
| format, pace, text, formula, check, or anything that would apply to another topic | this file, as a new entry in section 3, with the quote and the date |
| a color, box, visual metaphor or term of this topic | the `GUIDELINES.md` of the study |
| a concept error of the learner in an answer | the `plan.json` of the study, field `learner_errors` of the next phase |
| a defect of the engine or of a component | fix it in `lib/` and add the failed case to `check.mjs` |

Fix the phase that caused the feedback and write the rule in the same step. The learner expects each fix to become a rule for the next phases.

## 1. Format: interactive video, one scene at a time

> "A sequencia em pagina html onde eu scrolo não era a intenção principal" (learner, 15/12/2026) ("The sequence in an HTML page where I scroll was not the main intention")

- One scene fills the full screen. Only one scene is visible at a time. The page does not scroll.
- The learner controls the pace: next scene, previous scene and replay of the animation, with the keyboard (arrows, space) and with a click.
- A progress bar shows the scenes of the phase and where the learner is.
- Each scene has one interaction: predict, drag a control, reveal a step or click an element. A scene without an interaction needs a reason written in the storyboard.
- A prediction scene locks the pace until the learner answers. The next scene shows the evidence.
- The animation starts when the scene enters, and it has pause and replay. With `prefers-reduced-motion`, the scene shows the final state.
- The answers stay in `localStorage`. On the last scene, the button "Copiar respostas" ("Copy answers", key `copy` in `interface_text`) copies all the answers. The learner pastes them in the chat.

## 2. The visual explains alone

> "as animações e visuais não estão ruins, mas acho que podem ser mais intuitivas" (learner, 15/12/2026) ("the animations and visuals are not bad, but I think they can be more intuitive")

- The test for each scene: without the text, does the learner understand what the animation shows?
- The size of an element is proportional to the quantity that it shows.
- The same color marks the same thing in all the scenes of the phase. The study declares its colors in its `GUIDELINES.md`.
- When the numbers come from different sources (for example: the model, the hardware and the load), each source shows in a box with its own header. This applies in all the scenes that mix the sources.

## 3. Feedback, one entry for each problem

### 3.1 Hints in the answer options

> "Essa parte aqui de centenas, dezenas e etc, ficou meio confuso" (learner, 15/12/2026) ("This part here with hundreds, tens and so on was a bit confusing")

The caption of an option has only the unit. It gives no reasoning and does not repeat the number.

### 3.2 Vague bridge question

> The question "O que custa numa passagem?" ("What costs in a pass?") was "estranha, confusa sobre o que pensar" ("strange, confusing about what to think") (learner, 15/12/2026)

A question that links two scenes shows the concrete options and the numbers. Example: "Em cada passagem, a GPU lê 16 GB de pesos e faz 16 bilhões de contas. Qual das duas demora mais?" ("In each pass, the GPU reads 16 GB of weights and does 16 billion operations. Which of the two takes longer?").

### 3.3 Term without a definition, and quantities without a relation

> "o que é o 'pico' e como as duas contas se relacionam, ficou confuso" (learner, 15/12/2026) ("what the 'peak' is and how the two calculations relate was confusing")

- Define the term before you use it, in words and with the number.
- When two quantities combine, say how: the slower of the two, the sum or the ratio. Pick one combination rule for each phase and use only that rule in all the numbers.
- In a lab, each bar or readout shows the calculation that made it, with live numbers.

### 3.4 Formula without a legend, and mixed sources

> "ele diz que a quantidade de i é igual a uma fórmula, e ele não diz o que é p e b nessa fórmula" and "não fica muito claro como cada coisa se correlaciona entre si" (learner, 15/12/2026) ("it says that the quantity i is equal to a formula, and it does not say what p and b are in that formula" and "it is not very clear how each thing correlates with the others")

- Every formula comes after the legend of its symbols: name in words, value and unit.
- Separate the sources of the numbers with boxes that have different headers. The learner confused a property of the model with a property of the hardware when the page did not separate them.
- A new formula links to a calculation that the learner saw already.
- Show one formula for each step. The learner reveals the next step.

### 3.5 Text

> "Pra mim as explicações textuais elas precisam melhorar" and the guide "precisa ser sempre replicado pra montar o material onde estiver explicações textuais" (learner, 15/12/2026) ("For me the text explanations need to improve" and the guide "must always be applied to build the material wherever there are text explanations")

All text follows `references/WRITING.md`, in the learner's language. `build.py` does not save the page if the reviewer finds an error.

### 3.6 A concept error opens the next phase

> "Custo porque é quando a leitura dos pesos do modelo acontece" (learner, 15/12/2026, in a wrong answer) ("Cost because it is when the reading of the model weights happens")

When the learner gets a prediction wrong or writes a wrong guess, save the error in `plan.json`. Open the next phase with a prediction in which that answer looks correct. Then show the evidence that breaks the answer.

### 3.7 An error of fact that only the screenshot found

An inverted condition made the page say that a 16 GB model did not fit in an 80 GB GPU. The text reviewer does not catch errors of fact. For this reason, every phase gets a screenshot of each scene and a comparison of each number with the `FACTS.md` of the phase.

### 3.8 Less informative, more provocative

> "achei melhor, menos informativo e mais provocativo, eu particularmente gosto" (learner, 15/12/2026, about the scene version) ("I found it better, less informative and more provocative, I personally like it")

Prefer the question to the explanation. A scene shows one piece and lets the learner make the conclusion. The lead text gives the numbers, not the answer.

### 3.9 Reference without a name

> "Tá bem confuso ali já a primeira pergunta, as duas o que?" (learner, 17/12/2026) ("The first question there is already quite confusing, both of what?")

The first scene said "as duas partes" ("the two parts") and offered the option "As duas levam o mesmo tempo" ("Both take the same time"), but never named the two things.

- The title of a comparison names the things that it compares. The lead says what each one is, in the order in which they happen.
- Each option is clear when the learner reads it alone. Do not write only "as duas", "os dois", "both" or "the first one" in an option. Repeat the names.
- The first scene assumes no vocabulary of the phase.

## 4. Engine and data

- The phase is data: constants, derived calculations, texts and scenes. The engine and the components in `lib/` know nothing about the topic.
- Every derived number comes from a calculation in the browser, from the constants. The text refers to the calculation with `{expression|format}`, not with a number typed by hand.
- A new component needs a reason written in the storyboard, a branch in `check.mjs` and a review of the hidden keys (`HIDDEN_KEYS`) in `review_text.py`. The check fails when it finds a component without a branch.

## 5. Learner language

This rule comes from the migration of the skill to English on 15/12/2026. The learner writes in Portuguese, and other learners can write in other languages.

- The skill detects the learner's language from the learner's messages at the start of every interaction. It checks again when the learner writes in a different language. It stores the BCP 47 tag in `plan.json` → `language`.
- Everything that the learner reads is in that language: scene text, options, explanations, button labels, the chat and the tutoring.
- Everything that the skill author or an agent reads is in English: files, keys, storyboards, facts, guidelines and commit messages.
- A quote of the learner stays verbatim, with the date and an English gloss.
- `phase.js` sets `"language"`. The engine has built-in interface text for `pt-BR` and `en`. For any other language, the phase sets every key of `interface_text`.
- The writing rules of `references/WRITING.md` apply in every language. The text reviewer loads the word lists of the language from `scripts/lexicon/<language>.json`. Without a lexicon, it runs only the language-independent checks, so the agent reviews the text against `WRITING.md`.
- If the learner switches language during a study, the skill sets the top-level `language` to the new tag. New phases use it. Each built phase records its tag in `phases[].language`, so the plan shows the switch. Old phases stay as they are unless the learner asks for a rebuild.
