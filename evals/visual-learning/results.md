# visual-learning evaluation

## Scenario

One learner studied LLM inference optimization with the skill, in Brazilian Portuguese.

> Quero aprender sobre otimização de inferência de modelos de linguagem.

The learner chose "implement it", "vague intuition" and "all the way down" in the diagnosis. The plan has eight phases. Phase 1 has 12 scenes about the memory and compute bottleneck. The learner gave feedback on four scenes. The skill wrote each piece of feedback as a rule in its guidelines and rebuilt the phase from those rules.

## Without the skill

No baseline run exists. The first version of the format was built by hand in the same conversation, before the skill existed. That version used long explanatory text and a formula that the learner read wrong. The rebuilt version, with predictions before each answer, was judged "less informative and more provocative" by the learner, who preferred it.

## With the skill

The phase-1 page passes these checks:

| Check | Result |
| --- | --- |
| `build.py inferencia-llm 1` | 320 learner-facing texts, 0 errors, 0 warnings, 480 KB page |
| `check.mjs` (light and dark, 1280 and 400 px, notebook open and closed) | exit 0, no layout, lock, advance or console problems |
| `check_server.mjs` (API, errors, round trip across a restart, dashboard screenshots) | 233 checks passed |

The acceptance numbers of phase 1 appear in the interaction records: 16.06 GB of weights, 4.79 ms per token, 209 tokens/s, 16.2 µs of compute, a turning point at batch 295 (H100) and 153 (A100), and about 13,300 tokens/s at batch 64.

## Independent verification

Two agents that wrote no code checked the work.

1. The English migration: every identifier matched the naming contract, the page was byte-identical after a fresh build, and a two-scene English study built with English interface text.
2. The notebook, server and dashboard: a fresh browser script typed "r", "p" and a space in the notebook without a change of scene, saved text, math and a diagram, restarted the server and found the note again. Script tags in a note rendered as text. Paths with `..`, a 6 MB body and an unknown study were refused.

The second agent found five defects: newer local progress lost after a server restart, a missing Host check, a phase outside the plan accepted, NaN in a progress file, and an import that replaced all notes. Each defect got a failing check first and is fixed.

## Limits

- `check_server.mjs` copies the study `inferencia-llm` from `~/.visual-learning/studies`. A new user must build one study before that check runs.
- The notebook was not tested with touch input, in Firefox or in Safari.
