---
name: statistical-power
description: Calculate sample size, power or minimum detectable effect (MDE) when the user asks how many users, samples or subjects are needed, how long an A/B test must run, what lift a test can detect, or wants a power curve, for t-tests, proportions, conversion rates, ANOVA or simulation-based designs in Python.
---

# Calculate sample size and power

Four quantities are linked: the sample size, the effect size, alpha and power. Fix three to solve for the fourth. Use this skill before data collection. For the design itself, use the `experimental-design` skill.

## 1. State the design and the planned test

- The independent unit (user, patient, cluster) and the number of arms.
- The outcome type: a mean, a proportion (conversion), a count or a ratio (revenue per user).
- The test that the analysis will use. Calculate power for that test, not for a simpler one.
- Alpha (usually 0.05, two-sided) and power (usually 0.8, or 0.9 for important decisions).

## 2. Get the effect size from the decision

Use, in this order:

1. The smallest effect that would change the decision (the minimum detectable effect, MDE). Ask the user for it.
2. An estimate from earlier tests or a pilot. Earlier "winning" tests overstate effects. Use a smaller value.
3. A convention (d = 0.2, 0.5, 0.8) only if nothing else exists. Say that you used it.

For conversion rates, confirm whether the MDE is relative or absolute. A 5% lift on a 4% baseline is 4.0% to 4.2% (relative), not 4% to 9% (absolute). Write both forms in the answer.

## 3. Compute

```python
import math
from statsmodels.stats.power import NormalIndPower, TTestIndPower
from statsmodels.stats.proportion import proportion_effectsize

# Two proportions: baseline 4%, relative lift 5%
p0 = 0.04
p1 = p0 * 1.05
h = proportion_effectsize(p1, p0)            # Cohen's h
n_per_arm = NormalIndPower().solve_power(effect_size=h, alpha=0.05, power=0.8, ratio=1.0)
print(math.ceil(n_per_arm))

# Two means: MDE in units divided by the SD of the metric per user
d = 2.0 / 25.0
n_per_arm = TTestIndPower().solve_power(effect_size=d, alpha=0.05, power=0.8)

# MDE for a fixed sample: leave effect_size empty
h_mde = NormalIndPower().solve_power(nobs1=50_000, alpha=0.05, power=0.8)
```

Round up to whole units. For more tests (paired, ANOVA, chi-square, correlation, regression) see [Recipes](references/recipes.md).

Check the result with the normal approximation for two proportions:

```
n per arm = (z_{1-alpha/2} + z_{power})^2 * (p0(1-p0) + p1(1-p1)) / (p1 - p0)^2
```

## 4. Apply the adjustments

- More than two arms: each comparison with the control uses alpha divided by the number of comparisons (Bonferroni), or a planned Holm or Dunnett procedure. This raises n per arm. Total n is n per arm times the number of arms.
- Unequal split: pass `ratio=n2/n1`. A 90/10 split needs much more total traffic than 50/50.
- Clusters: multiply by the design effect `1 + (m - 1) * ICC` for clusters of size m. For few or unequal clusters, simulate.
- Attrition or unusable data: `n_enrolled = ceil(n_analyzed / (1 - dropout_rate))`.
- Heavy-tailed metrics (revenue): use the SD of the metric per user from real data, cap outliers by a rule fixed in advance, or simulate. Variance reduction (CUPED) lowers the required n by about the factor `1 - rho^2`, where rho is the correlation with the pre-period metric.

## 5. Convert to a duration

For online tests, divide the total n by the eligible daily traffic that will reach the exposure point. Round up to whole weeks. If the duration is longer than the team accepts, show the options: a larger MDE, fewer arms, a more sensitive metric, variance reduction or more traffic. Do not lower power quietly.

## 6. Run a sensitivity analysis

Report a table or a curve of n (or duration) across a range of plausible effects, not one number.

```python
for lift in (0.03, 0.05, 0.08, 0.10):
    h = proportion_effectsize(p0 * (1 + lift), p0)
    print(lift, math.ceil(NormalIndPower().solve_power(h, alpha=0.05, power=0.8)))
```

## 7. Simulate when no formula fits

Use simulation for mixed models, logistic regression with covariates, survival outcomes, ratio metrics or sequential stops. Generate data under the assumed effect, run the planned analysis, and count rejections over at least 1,000 runs. First run it with zero effect and confirm that the rejection rate is near alpha. See [Recipes](references/recipes.md).

## Pitfalls

- Do not compute "observed power" from the result of a finished test. Report the CI or the MDE at the achieved n.
- Do not count page views or sessions as the unit when users are randomized.
- Do not plan to stop when the result becomes significant. That needs a sequential design.
- Power the test that you will run, including its multiplicity correction.

## Verify before you answer

- The MDE is stated in relative and absolute terms, with its source.
- Alpha, power, sidedness and the multiplicity correction are stated.
- n per arm, total n and the duration in whole weeks are given.
- A sensitivity table covers a range of effects.
