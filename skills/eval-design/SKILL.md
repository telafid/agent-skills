---
name: eval-design
description: Design, build and analyze evals for models, prompts, RAG systems and agents when the user asks how to measure quality, which metric to use, how to write an eval or benchmark, how to build a golden set, how to use an LLM as a judge, how many examples an eval needs, whether a score change is real, or how to add regression evals to CI.
---

# Design evals that support a decision

An eval is a measurement that supports one decision. Design the decision first, then the data, then the metric, then the grader. A large score table with no decision behind it gives no value.

Write the result as an eval plan. Use the [eval plan template](references/eval-plan.md). Save it where the user keeps project docs, for example `evals/<system>/plan.md`. Ask before you write files in a repository that is not the user's own project.

## 1. Name the decision and the minimum effect

Ask the user, or infer and state:

- The decision. Examples: ship model B instead of model A, choose a prompt, gate a release, detect a regression, compare vendors.
- The reader of the result and the action that each outcome causes.
- The smallest change that matters. Example: "a 3 point gain in task success". This number sets the size of the set in step 4.
- The constraints: cost per run, latency, run time, privacy of the data.
- The business value of a metric point. Read the business value section of the [method guide](references/llm-evaluation-methods.md) when the decision needs a launch threshold.

If no decision exists yet, say so. Propose one before you build anything.

## 2. Define the unit and the population

- Define one item. Examples: one user query, one conversation, one document, one agent episode, one pull request.
- Take items from real use when you can. If you build synthetic items, state the distribution that they copy and its gaps.
- Name the slices that matter: language, customer tier, query type, document length, difficulty. Plan enough items per slice to read each slice alone.
- Put rare but costly cases in a separate set. Examples are safety refusals, legal topics and destructive tool calls. Report this set apart from the average.

## 3. Choose one primary metric and a few guardrails

Pick the metric from the cost of each error, not from habit. Use the [metric guide](references/metrics.md) for each task type.

- Choose one primary metric. The decision uses this metric.
- Add two to four guardrails that must not get worse. Examples are latency, cost, refusal rate, format errors and a safety set.
- Prefer a metric that a person can check on one item. Average quality scores from 1 to 10 hide what changed.
- Always measure a baseline on the same items: the current system, a simple rule, or a random choice.

## 4. Build the eval set

- Write labeling guidelines with examples of hard cases before anybody labels.
- For subjective labels, get two labelers on at least 50 items. Measure agreement (Cohen's kappa or percent agreement). Fix the guidelines until agreement is acceptable. Low human agreement sets a ceiling for any grader.
- Split the set. Use a dev set to iterate on prompts and models. Keep a test set that you use only for decisions. Count how many times you use the test set.
- Check contamination. Search the training data, prompt examples and retrieval corpus for test items. For public benchmarks, assume that a model saw them and prefer fresh items.
- Size the set from the minimum effect in step 1. Use the [statistics guide](references/statistics.md). As a first estimate, to detect a gain from 80% to 85% accuracy with 80% power, a paired comparison needs about 300 to 500 items. The number depends on how often the two systems disagree. Two separate samples need about 900 items each. Small sets can only find large effects. When the user already has results on a set, calculate the smallest effect that this set can detect and tell the user the number.
- Give the set a version. Store the items, the labels and the guidelines together.

## 5. Choose the grader

Use the cheapest grader that gives correct grades. Go down this list only when the item above does not work.

| Grader | Use for | Check |
|---|---|---|
| Exact or programmatic check | Labels, numbers, JSON fields, code that has tests, tool call arguments | Normalize case, spaces and number format before you compare |
| Reference metric | Retrieval ranking, extraction with spans | Confirm that the metric agrees with people on 30 items |
| Model judge | Open text, helpfulness, faithfulness to a source | Calibrate against human labels. Read the [judge guide](references/llm-judge.md) |
| Human review | Final decisions on subjective quality, new failure types | Use guidelines and measure agreement |

For agents, grade the final state of the environment when you can, not only the text of the answer. Also grade the cost: steps, tokens, tool errors and time.

When the criterion needs component scores, functional correctness, similarity, perplexity, factual consistency, instruction following or a judge that changes over time, read the matching section of the [method guide](references/llm-evaluation-methods.md) before you pick the grader.

## 6. Run the eval so that runs compare

- Fix and record the model version, the prompt (or its hash), the decoding settings, the tool set, the data version and the grader version.
- For systems with random output, run each item more than one time, or use temperature 0 and say so. Report the spread across runs.
- Run the baseline and the candidate on the same items in the same week. Provider models change.
- Record cost and latency per item with the score.
- Save the raw outputs. You need them for error analysis and for a new grader later.

## 7. Analyze the result

- Compare paired results on the same items. Report the difference with a 95% confidence interval from a paired bootstrap, or use McNemar's test for pass and fail outcomes. See the [statistics guide](references/statistics.md).
- Report each slice and the costly-case set apart from the average.
- Read failures. Read at least 20 failed items from the candidate and 20 items where the candidate and the baseline disagree. Sort the failures into types. Report the counts of each type.
- When you compare many prompts or models, correct for the number of comparisons, or confirm the winner on a fresh set. The best of 10 candidates on one set is too optimistic.
- When you rank systems by votes or win rates, read the comparative section of the [method guide](references/llm-evaluation-methods.md) before you name a winner.
- Write the conclusion in terms of the decision from step 1. Include the effect, its interval, the guardrails and the known gaps of the set.

## 8. Keep the eval useful

- Add a regression subset to CI. Use items that run fast and that have a programmatic grader. Set a threshold with a tolerance that is larger than the run to run noise.
- Add each production failure that you fix as a new item.
- Refresh the test set when the team has used it for many decisions, or when real use changes.
- Track the score over time on a fixed version of the set.

## Related skills

Use `scikit-learn` for classic model metrics and cross-validation, `statistical-power` for sample size, `scientific-critical-thinking` to review a claimed benchmark gain, and `arbor` to run an improvement loop with a fixed evaluator and a held-out gate.
