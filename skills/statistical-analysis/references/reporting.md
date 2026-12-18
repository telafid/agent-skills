# Reporting

Give enough detail for a reader to repeat the analysis. Use the templates below and adapt the words to the reader.

## Required items

- The n per group after exclusions, and the reason for each exclusion.
- Descriptive statistics per group (mean and SD, or median and IQR).
- The test name and the reason for that test.
- The statistic, the degrees of freedom and the exact p-value. Write p < .001 for very small values.
- The effect size with a 95% CI, and the raw difference in original units.
- The multiplicity correction and the size of the family.
- The assumption checks and any sensitivity analysis.

## Templates

Welch t-test:

```
Users of flow B finished in less time (M = 41.2 s, SD = 9.8, n = 60) than users
of flow A (M = 47.9 s, SD = 15.1, n = 58). Welch t(98.4) = 2.85, p = .005.
Mean difference 6.7 s, 95% CI [2.0, 11.4]. Hedges g = 0.53, 95% CI [0.16, 0.89].
```

Welch ANOVA with Games-Howell:

```
Completion time differed across the three flows, Welch F(2, 104.3) = 6.12,
p = .003, omega squared = 0.06. Games-Howell comparisons: B was faster than A
(diff 6.7 s, p = .012). C did not differ from A (diff 1.1 s, p = .88).
```

Chi-square:

```
Conversion differed between variants, chi-square(1, N = 4,000) = 7.9, p = .005.
Variant B converted 11.2% against 9.4% for A. Risk difference 1.8 points,
95% CI [0.5, 3.0].
```

Null result:

```
The difference was not significant, t(118) = 0.9, p = .37. The 95% CI for the
mean difference, [-2.1, 5.6] s, does not exclude an effect of 5 s, which the
team considered important. The data are inconclusive, not evidence of no effect.
```

## Words to avoid

- "Proves" or "confirms". Write "supports" or "is consistent with".
- "Trend toward significance" for p = .06. Report the CI instead.
- "No difference" for a non-significant result. Write "no evidence of a difference at this sample size".
