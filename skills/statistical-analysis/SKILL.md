---
name: statistical-analysis
description: Select, run and report a statistical test when the user wants to compare groups, test a hypothesis, check assumptions, compute effect sizes or correct for multiple comparisons, for example a t-test, ANOVA, chi-square, Mann-Whitney, correlation or regression in Python with scipy, pingouin or statsmodels.
---

# Select, run and report a statistical test

Use this skill for data that the user already has. For sample size before data collection, use the `statistical-power` skill. For the study layout, use the `experimental-design` skill. For model APIs (OLS, GLM, mixed models), use the `statsmodels` skill.

## 1. Frame the question before you look at results

Write these items down before you run a test:

- The outcome, its type (continuous, binary, count, ordinal, time to event) and its unit.
- The comparison: how many groups, and whether they are independent, paired or repeated.
- The independent unit. This is the unit that received the treatment (user, patient, plot), not each measurement. Many rows per unit means dependence. Aggregate per unit or model the dependence.
- The family of hypotheses. Count every test that supports the same claim. This count sets the multiplicity correction.
- The direction. Use two-sided tests unless the user stated a one-sided hypothesis before the data existed.

If the user tested many things and reports only the "significant" one, say so. Treat it as exploratory.

## 2. Inspect the data

For each group, report n, missing values, mean, SD, median and IQR. Plot the raw data (histogram, box plot or strip plot). Look for skew, outliers, ceiling or floor effects, unequal group sizes and unequal spread. Do not delete outliers only because they are far from the mean. Delete a row only for a documented data error, and report it.

## 3. Select the test

Use [Test selection](references/test-selection.md) for the full table. The defaults are:

| Question | Default | Note |
|---|---|---|
| Two independent means | Welch t-test | Do not pool variances by default |
| Paired means | Paired t-test on the differences | Check the differences, not the raw groups |
| Three or more independent means | Welch ANOVA, then Games-Howell | Classic ANOVA and Tukey only with similar SDs |
| Ordinal outcome or strong skew with small n | Mann-Whitney or Kruskal-Wallis | These compare distributions, not medians |
| Two categorical variables | Chi-square, or Fisher exact if an expected count is under 5 | Report the table |
| Binary, count or time outcome | Regression with the correct likelihood | Logistic, Poisson or negative binomial, Cox |
| Association | Pearson for linear, Spearman for monotone | Select by the question, not by a normality test |

## 4. Check assumptions with judgment

- Independence comes from the design. No test can verify it.
- Normality: use a Q-Q plot of residuals or differences. A Shapiro-Wilk p above 0.05 does not prove normality. With large n, it rejects trivial departures.
- Equal variance: compare SDs and plots. If the largest SD is more than about twice the smallest, or the group sizes differ, use Welch methods.
- Do not switch tests automatically at a p-value threshold of a pretest. State the rule before the analysis, or report both results as a sensitivity check.
- For regression, check residuals against fitted values, leverage and Cook's distance, and VIF.

## 5. Run the test and compute the effect size

Always report an effect size with a confidence interval next to the p-value.

```python
import pingouin as pg

res = pg.ttest(a, b, correction=True)          # Welch t-test
d = pg.compute_effsize(a, b, eftype="hedges")   # signed, a minus b
lo, hi = pg.compute_esci(stat=d, nx=len(a), ny=len(b), eftype="hedges")

aov = pg.welch_anova(dv="time", between="flow", data=df)
post = pg.pairwise_gameshowell(dv="time", between="flow", data=df)
```

Pingouin column names change between versions (for example `p-val` and `p_val`). Print the columns before you index them.

Effect sizes by test: mean difference in original units and Hedges g for t-tests, omega squared or eta squared for ANOVA, odds ratio or risk difference for 2x2 tables, Cramer V for larger tables, r or rho for correlation, rank-biserial correlation for Mann-Whitney. Prefer the raw difference in original units for a business reader.

## 6. Correct for multiple comparisons

Apply a correction to every family of tests from step 1.

```python
from statsmodels.stats.multitest import multipletests

reject, p_adj, _, _ = multipletests(pvals, alpha=0.05, method="holm")
```

- Use Holm to control the family-wise error rate (confirmatory claims). It is always at least as powerful as Bonferroni.
- Use Benjamini-Hochberg (`fdr_bh`) to control the false discovery rate when there are many tests (screening many metrics or genes).
- Tukey and Games-Howell already correct all pairwise comparisons. Do not correct them again.
- Report both the raw and the adjusted p-values, and name the method.

## 7. Report the result

Report the test name, the statistic with degrees of freedom, the exact p-value (or p < .001), the effect size with its 95% CI, the n per group and the assumption checks. See [Reporting](references/reporting.md) for templates.

Interpret with care:

- A p-value above alpha does not show that there is no effect. Give the CI and the smallest effect that the data exclude.
- Statistical significance does not show practical importance. Compare the effect to a threshold that matters to the user.
- Observational data does not show causation. Name the likely confounders.
- Do not compute "observed power" after the test. Report the CI or a sensitivity analysis instead.

## Verify before you answer

- The independent unit is correct and no unit appears in two groups.
- The test matches the outcome type and the design.
- Every test in the family has an adjusted p-value.
- Each result has an effect size with a CI.
- The conclusion does not claim more than the design supports.
