# Writing guide

This guide applies to all the text that the learner reads: titles, captions, questions, answers, derivation steps, notes and button labels. It joins the skill `anti-ai-slop-writing`, the ASD-STE100 standard and storytelling. The reviewer `scripts/review_text.py` applies the rules that a machine can check. The writer keeps the other rules.

## Language

- Write all the learner-facing text in the learner's language, from `plan.json` → `language`. The principles below apply in every language.
- The examples in this guide are in English or in Brazilian Portuguese. Apply the same principle in the learner's language. Do not translate an example word for word.
- The reviewer loads the word lists of the phase language (banned words, banned praise and the other language-dependent lists) from `scripts/lexicon/<language>.json`. Keep the sections "Banned words: pt-BR" and "Banned words: en" below in sync with `pt-BR.json` and `en.json`.
- If no lexicon exists for the language, the reviewer runs only the language-independent checks. Examples are sentence length, semicolons, em dashes and the forbidden terms of `plan.json`. Then you must review the text yourself against this guide, and ask a subagent that did not write the phase to do the same.

## Story

A phase is a story with one mystery.

- **Hook.** The first scene is a question with a surprising number. The learner answers before the explanation.
- **Conflict.** The middle scenes show the evidence, one piece in each scene. Each scene answers the question of the previous scene and leaves a question for the next scene.
- **Turn.** One scene changes the mental model of the learner.
- **Resolution.** The formal calculation comes only after the intuition. It explains what the learner saw already.
- **Hook of the next phase.** The last scene opens the mystery of the next phase.

Before you write, make the storyboard in a table, one row for each scene: the question that the scene receives, what it shows, the interaction and the question that it leaves. Remove a scene that does not receive or leave a question.

A scene that asks for a prediction has a title in the form of a question. A scene that shows evidence has a title that states what the evidence proves.

## Sentence and word (ASD-STE100)

- A descriptive sentence has a maximum of 25 words. An instruction has a maximum of 20 words.
- Use the active voice: "the GPU reads the weights", not "the weights are read".
- Use one word for one meaning in the full phase. The table of terms is in `plan.json` and in the section "Terms".
- Define a term before you use it, in words and with the number.
- Do not use semicolons, em dashes or metaphors.
- In a scene, the lead text has a maximum of two sentences.
- A sentence has a subject and a verb. Sentence fragments are not permitted.

## Rhythm and voice (anti-AI-slop)

- Change the length of the sentences inside the limit. Three sentences in a row with almost the same length sound like a machine.
- Link the ideas by their cause, with "because", "so", "but" and "for this reason" (in Portuguese: "porque", "então", "mas", "por isso"). The relation between the ideas is the content.
- Do not group items in threes by habit.
- Use the real number: "4.79 ms to read 16 GB", not "the reading takes a long time". Every number comes from a source or from a calculation on the page.
- Do not praise. A correct answer gets the word for "Correct." and the explanation. A wrong answer gets the phrase for "Not this time." and the explanation. In pt-BR the page uses "Certo." and "Não foi dessa vez.".
- A hypothetical case starts with "Suppose" or "Imagine" (in Portuguese: "Suponha" or "Imagine").

## Banned words: pt-BR

Kept in sync with `scripts/lexicon/pt-BR.json`.

**Banned words and phrases:** é importante notar, é importante ressaltar, vale ressaltar, vale notar, vale lembrar, em resumo, em suma, resumindo, basicamente, essencialmente, fundamentalmente, crucial, robusto, robusta, jornada, mergulhar, mergulho, desbloquear, alavancar, potencializar, além disso, ademais, outrossim, curiosamente, de fato, certamente, simplesmente, incrível, poderoso, poderosa, revolucionário, transformador, sinergia, utilizar, facilitar, é aqui que entra, no fim das contas, no fim do dia, não apenas, não só, sem esforço, de forma fluida, vamos lá, bora.

**Banned praise:** ótimo, ótima, excelente, parabéns, muito bem, mandou bem, perfeito, perfeita.

## Banned words: en

Kept in sync with `scripts/lexicon/en.json`.

**Banned words and phrases:** it is important to note, it is worth noting, it is worth mentioning, notably, in summary, in short, to sum up, basically, essentially, fundamentally, crucial, robust, journey, delve, dive into, deep dive, unlock, leverage, harness, empower, moreover, furthermore, additionally, interestingly, in fact, indeed, certainly, simply, incredible, powerful, revolutionary, transformative, game-changer, synergy, utilize, facilitate, seamless, seamlessly, at the end of the day, ultimately, not only, not just, effortless, effortlessly, let's dive in, let's go, in conclusion. The list also holds the inflected forms delves, delving, leveraging, leverages, unlocks, utilizes, utilizing, facilitates, facilitating, harnessing and empowers, because the reviewer matches whole words only.

**Banned praise:** great, excellent, congratulations, well done, nice job, perfect, awesome, amazing.

## Questions and answers

- The question gives the learner all the numbers that the learner needs.
- The caption of an option has only the unit. It gives no reasoning and does not repeat the number.
- The explanation of a wrong option says which calculation the learner probably did and where it fails.
- The explanation of the correct option shows the calculation with the numbers.
- The prediction comes before the scene that would give the answer.
- The final check uses a case that the phase did not show.
- A question that links two scenes shows the concrete options.

## Conflicts between the sources

| Subject | Rule |
| --- | --- |
| Semicolon | Not permitted. Link with "because", "so" or "but", or write two sentences. |
| Short sentences in a row | Short sentences, but linked by the cause. Never three short, unlinked sentences in a row. |
| Variation of vocabulary | One term for each meaning. The less obvious word is permitted only outside the technical terms. |
| Sentence fragment | Not permitted. A sentence has a subject and a verb. |

## Terms

Each study declares its terms in `plan.json`, in the field `terms`, as a list of `{"preferred": "...", "forbidden": ["..."]}`. The terms are in the learner's language. The reviewer reports a forbidden synonym as an error. Pick the terms before the storyboard of phase 1, and add new terms in each phase. The example in `references/example/` shows the terms of the inference study.
