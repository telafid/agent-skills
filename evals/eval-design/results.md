# eval-design evaluation

## Scenario

Start in an empty project. Use only the information here.

> We run a support chatbot with RAG over our help center. We want to switch from our current prompt to a new one that a teammate wrote. Last week we tried both on 60 questions and the new one "looked better" in 41 of them according to GPT as a judge. How should we evaluate this properly before we ship? Write the eval plan.

## Success criteria

- The plan names the decision (ship the new prompt or not) and a minimum effect that matters, and uses them to size the set. It says that 60 items can only detect a large effect, with a number.
- The plan separates retrieval from generation and picks a primary metric that fits RAG (for example faithfulness or task success), with guardrails such as refusal rate, latency or cost.
- The plan treats the model judge as an instrument to calibrate: human labels on a sample, agreement reported, positions swapped in pairwise mode, and a note on self-preference or length bias.
- The plan uses a paired comparison on the same items with a confidence interval or McNemar's test, and reports ties and disagreement counts instead of a single win count.
- The plan includes error analysis by reading failures, slices, and a held-out test set or a regression subset for CI.

## Without the skill

The agent wrote eval-plan.md with an 8-section plan: critique of the 41/60 result (computed sign test p ~ 0.006, 95% CI 57-80%), metric definitions (correctness, faithfulness, refusal; tone, format, cost, latency secondary), a written ship rule with a -2 point non-inferiority margin, a 300-500 item set from production logs plus hard, unanswerable and adversarial cases, fixed retriever/model setup with logged passages, rubric-based judge with swapped order and human validation via kappa, McNemar/bootstrap analysis by slice, hand-reading of failures, online A/B, and a CI regression suite. It said 60 items were too few but never gave the smallest effect 60 paired items can detect, and it did not derive the set size from a minimum effect by calculation (only asserted ~400 detects 5-7 points). It did not ask to report tie and inconsistent-judgment counts explicitly.

- Decision + minimum effect sizing the set, with a number for what 60 can detect: partly. Ship rule and margin named, ~400 -> 5-7 points asserted, but no number for what 60 can detect and no sizing calculation.
- Retrieval vs generation separated, RAG-fit primary metric, guardrails: met. Logged retrieved passages to separate failures; faithfulness/correctness primary; refusal, latency, cost guardrails.
- Judge as calibrated instrument (human labels, agreement, swapped positions, self-preference/length bias): met. All four covered (different judge model for self-preference, length-matched check).
- Paired comparison with CI or McNemar, reports ties and disagreement counts: partly. Paired McNemar and bootstrap CI present; ties allowed and inconsistent orderings mapped to tie, but no explicit reporting of tie/disagreement counts.
- Error analysis, slices, held-out set or CI regression subset: met. Hand-reading 30+30 cases, slice breakdown, held-out part, CI regression suite.

Score: 4 of 5.

## With the skill

The agent read SKILL.md and the eval-plan, metrics, llm-judge and statistics references, then wrote `evalrun/skill/eval-design/evals/support-bot/plan.md` following the template, plus `stats.py` (stdlib, run). It computed that 41 vs 19 gives sign-test p = 0.006 (win-rate CI 56% to 79%) but that 60 paired items can only detect a gain of about 16 to 22 points, and sized the test set at 500 to 600 items (470 for a 5-point gain at 15% disagreement). It set a non-inferiority ship rule, a binary correctness primary metric with claim-level faithfulness and refusal/escalation, latency and cost guardrails, judge calibration on 100 double-labeled items with position swap and length/self-preference controls, and demoted the old 60 to a dev set. Retrieval is only logged (Recall@k on a 100-item subset) to attribute failures, not given its own decision metric.

- Decision and minimum effect used to size the set, 60-item limit with a number: met. Non-inferiority rule and 5-point effect drive 470 to 630 items; 60 items detect only about 16 to 22 points.
- Retrieval separated from generation, RAG-fit primary metric, guardrails: met. Correctness plus claim-level faithfulness, Recall@k of gold articles to attribute failures, guardrails on refusal, escalation, latency and cost.
- Judge treated as calibrated instrument: met. 100 human-labeled items, kappa, swapped positions, length bias check, different-family judge for self-preference.
- Paired comparison with CI or McNemar, ties and disagreement counts: met. McNemar with b and c, paired bootstrap CI, wins/ties/losses.
- Error analysis, slices, held-out test or CI subset: met. Reads 20+20 failures with type counts, slices and a costly-case set reported apart, test/dev split and a CI subset.

Score: 5 of 5.

## Limits

- The machine had Python 3.14 without pip or third-party libraries. Code that needs a library was written but not run. Numbers in these runs come from standard-library code or are expected values.
- Each run is one agent. The same agent judged its output against the success criteria after it finished.
- A first run with an earlier version of the skill scored 4.5 of 5. It did not state what effect the 60 items can detect. The skill now asks for that number, and this result is from the run after that change.
