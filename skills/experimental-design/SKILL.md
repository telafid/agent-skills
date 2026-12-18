---
name: experimental-design
description: Design an experiment before data collection when the user plans an A/B test, a controlled trial or a lab study, asks how to randomize or assign units to groups, or mentions blocking, stratification, randomization unit, controls, factorial or fractional factorial designs, DOE, crossover designs, cluster randomization or batch effects.
---

# Design an experiment before data collection

Design errors cannot be fixed in the analysis. Settle every item below before the first unit is assigned. For the sample size, use the `statistical-power` skill. For the analysis after the data exists, use the `statistical-analysis` skill.

## 1. State the decision and the hypothesis

- Write the decision that the result will change (ship the new checkout, keep the old dose).
- Write one primary metric, its unit and its direction. Name the guardrail metrics that must not get worse (latency, refunds, unsubscribes).
- Write the smallest effect that would change the decision. The power calculation needs it.

## 2. Select the randomization unit

The randomization unit is the unit that gets the treatment. It is also the independent unit in the analysis.

- Web and app tests: randomize users (logged-in ID or a stable device ID), not page views or sessions. Session-level assignment lets one user see both variants.
- If users affect each other (marketplaces, social features, shared accounts), randomize clusters (cities, teams, time slots) and analyze at the cluster level.
- If the metric is a ratio over a smaller unit (revenue per session), still randomize users. Analyze the ratio with the delta method or a bootstrap per user.
- Three mice with 100 cells each is n = 3 for a treatment given to the mouse. Treating measurements as independent units is pseudoreplication.

## 3. Select the design

| Situation | Design |
|---|---|
| Compare a few variants on independent units | Completely randomized (A/B or A/B/n) |
| A known nuisance factor (site, day, batch, device) | Randomized block or stratified randomization |
| Each unit can receive every condition, with washout | Crossover |
| Only groups can be assigned (stores, schools) | Cluster randomized |
| Effects of several factors and their interactions | Full factorial |
| Screen many factors with few runs | Fractional factorial or Plackett-Burman |
| Find an optimum with curvature | Response surface (central composite, Box-Behnken) |

See [Design types](references/design-types.md) for DOE details and [A/B tests](references/ab-tests.md) for online experiments.

## 4. Randomize

- Use a reproducible, seeded procedure. Record the seed and the code version.
- In online tests, assign with a deterministic hash of the unit ID and an experiment-specific salt. Then the same user always sees the same variant, and experiments do not correlate.
- Use stratified or block randomization when n is small or a covariate strongly predicts the outcome.
- Assign at the moment of exposure (when the user reaches the changed page), or analyze all assigned users (intent to treat). Do not drop assigned users who did not convert.

```python
import hashlib

def assign(user_id: str, salt: str = "checkout-v2", arms=("control", "treatment")):
    h = int(hashlib.sha256(f"{salt}:{user_id}".encode()).hexdigest(), 16)
    return arms[h % len(arms)]
```

## 5. Control confounders

- Run all arms at the same time. Never compare this week with last week.
- Spread batches, days, plates, operators and devices across arms. Never let a nuisance factor align with an arm.
- Use a concurrent control. Use blinding when people judge the outcome.
- Run at least one full business cycle (usually whole weeks) so that day-of-week effects are balanced.

## 6. Plan the analysis before the start

Write a short plan and freeze it:

- The primary metric, the test and the alpha.
- The sample size per arm and the stop date. Do not stop early when the p-value first drops below 0.05. If you need interim looks, use a group sequential design or an always-valid method, and plan it now.
- The multiplicity correction for more than two arms or several primary metrics.
- The variance reduction method, if any (CUPED with a pre-period covariate).
- The checks: sample ratio mismatch (SRM), the A/A test or the pre-period balance.
- How the analysis will include the blocks, strata or clusters of the design.

## 7. Check the running experiment

- Run an SRM test on the counts per arm with a chi-square test. A p-value under about 0.001 means the assignment or the logging is broken. Do not trust the result until you find the cause.
- Check that the exposure event fires the same way in all arms.
- Watch guardrails, but do not read the primary metric for a decision before the planned end.

## Verify before you answer

- The randomization unit equals the analysis unit, and it is stated.
- One primary metric, the minimum effect, alpha, power and the duration are stated.
- Nuisance factors are blocked or balanced across arms.
- The stop rule and the multiplicity correction are fixed before the start.
- An SRM check is in the plan.
