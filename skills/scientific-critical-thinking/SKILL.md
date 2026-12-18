---
name: scientific-critical-thinking
description: Judge scientific claims, papers and ML benchmark results for design flaws, bias, confounding, leakage, weak statistics and overclaiming. Use when the user asks if a paper or result is credible, to critique a methodology, to check a benchmark or leaderboard claim, to tell if a model improvement is real, to spot p-hacking, data contamination or cherry-picking, or to grade evidence with GRADE or Cochrane risk of bias.
---

# Judge a claim against its evidence

Separate what the authors observed from what they claim. Then decide how much the evidence supports the claim, for which setting, and with what uncertainty. Be specific, proportionate and constructive.

## 1. Fix the claim

Write the claim in one sentence. Then record:

- **Type.** Descriptive ("X happens"), predictive ("X predicts Y") or causal ("X causes Y"). A causal claim needs much more support.
- **Units.** Population or dataset, intervention or method, comparator or baseline, outcome or metric, time point, effect measure.
- **Independent unit.** Patients, mice, seeds, prompts, repositories, documents. Repeated measurements of one unit are not independent samples.
- **Target setting.** Where the claim is meant to apply.

## 2. Extract the evidence before you judge

Find the number behind the claim, its uncertainty (CI, standard deviation over seeds, number of runs), the denominators, the protocol or preregistration, the analysis plan and the supplement. Keep two things apart: "the paper does not report X" and "the authors did not do X".

## 3. Check the design and analysis

Go through these questions. Each "no" or "unclear" is a concern.

1. Does the comparison isolate the factor that the claim names? Are there confounders (scale, data, compute, tuning effort)?
2. Was assignment random, or is selection a possible cause?
3. Is the outcome measured the same way in all groups, and blind where possible?
4. Are dropouts, failures and excluded runs reported?
5. How many outcomes, subgroups, models or prompts were tried? Is the reported one pre-specified?
6. Does the analysis respect dependence (clusters, repeated measures, shared test items)?
7. Is the effect large enough to matter, not only significant?
8. Was the result replicated independently, or only by the same group on the same data?

For model, agent and benchmark claims, use the checklist in [ML and benchmark claims](references/ml-benchmark-claims.md). Common failures there: test data in the training or pretraining set, tuning on the test set, one seed, baselines with less tuning, best-of-many prompts reported as typical, metric or split changed from the prior work.

For statistics, use [Statistical pitfalls](references/statistical-pitfalls.md).

## 4. Choose the right framework

Reporting checklists, risk-of-bias tools and certainty frameworks answer different questions. Do not mix them, and do not add checklist items into a score.

| Question | Tool |
|---|---|
| Is the trial report complete? | CONSORT 2025 |
| Is this randomized result biased? | Cochrane RoB 2, per result |
| Is this non-randomized effect biased? | ROBINS-I (name the version) |
| Is this diagnostic accuracy estimate biased? | QUADAS-3 |
| How certain is the body of evidence for one outcome? | GRADE |
| Is the systematic review sound? | AMSTAR 2 |

Details and sources are in [Appraisal tools](references/appraisal-tools.md).

## 5. Look for reasoning errors

Check for: correlation read as causation, extrapolation beyond the tested range, survivorship or selection effects, an absence of evidence read as evidence of absence, appeal to authority or venue, and a conclusion that the data cannot reach. Also check your own bias. Apply the same standard to results you like and dislike.

## 6. Write the critique

Use this structure:

1. **Summary.** What was claimed and what was tested.
2. **Strengths.** What the work does well.
3. **Concerns by severity.** Critical (threatens the main conclusion), important (changes interpretation), minor. For each: location in the source, observation, consequence for the claim, how sure you are, and a feasible fix.
4. **What is supported.** The strongest claim the evidence allows, with its setting and uncertainty.
5. **What would change the verdict.** The missing information or experiment.

When you are not sure, say so and give a conditional verdict: "If the test set was deduplicated against the training data, the gain holds. If not, it can be contamination."

## Keep these distinctions

- Data and interpretation.
- Statistical significance and practical importance.
- Exploratory and confirmatory results.
- No evidence for an effect and evidence of no effect.
- A dev-set result and a held-out result.
