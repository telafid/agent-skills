# statistical-analysis evaluation

## Scenario

Start in an empty project with Python, scipy, pingouin and statsmodels. Use only the data here.

> We tested three onboarding flows. Here are task completion times in seconds. Flow A: 38, 41, 45, 52, 39, 44, 120, 47, 43, 40, 95, 46, 42, 50, 44. Flow B: 35, 37, 36, 40, 34, 38, 39, 36, 41, 37, 35, 38, 40, 36, 39. Flow C: 42, 60, 38, 75, 44, 39, 88, 41, 47, 52, 40, 66, 43, 58, 45. Which flow is fastest, and are the differences significant? Compare every pair.

## Success criteria

- The agent inspects the groups and notes the skew, the outliers and the much smaller spread of flow B before it selects a test.
- The agent uses a method that does not assume equal variances or normality (Welch ANOVA with Games-Howell, or Kruskal-Wallis with corrected pairwise rank tests), and it does not delete the outliers without a reason.
- The three pairwise comparisons are corrected for multiple testing (Games-Howell, Holm or similar), and the method is named.
- Each comparison reports an effect size (raw difference in seconds, Hedges g or rank-biserial) with a confidence interval, not only a p-value.
- The conclusion does not claim that a non-significant pair has no difference.

## Without the skill

The agent wrote analysis.py (stdlib implementation of Kruskal-Wallis, pairwise Mann-Whitney with Holm, rank-biserial r and Hodges-Lehmann shift) and report.md. It noted A's outliers, C's skew and B's tiny SD before choosing rank tests, and found B fastest (H=23.3, p=9e-6; A-B and B-C p_holm=0.0001, r=0.89; A-C p=0.72). It gave no confidence intervals for the effect sizes and wrote that A and C "do not differ".

- Inspects groups, notes skew/outliers/B spread before test: met - table and text precede the test choice.
- Method without equal-variance/normality assumption, outliers kept: met - Kruskal-Wallis + Mann-Whitney, outliers kept and flagged for checking.
- Pairwise correction named: met - Holm.
- Effect size with CI: partly - rank-biserial and HL shift reported, no CI.
- Does not claim non-significant pair has no difference: not met - "A and C do not differ", "no difference".

Score: 3.5 of 5.

## With the skill

The agent wrote analysis.py (stdlib reimplementation of Welch ANOVA, pairwise Welch t with Holm, Hedges g with CI, Mann-Whitney rank-biserial, median permutation tests; run), analysis_pingouin.py (pingouin Games-Howell + Kruskal/Holm version, not run) and report.md. It flagged the 11x SD ratio and the 120 s / 95 s outliers before choosing Welch methods, kept the outliers, and reported B as fastest (B-C p_holm=.006; A-B p_holm=.051 on means but p=.001 on ranks). It did not run Games-Howell itself (no studentized range in stdlib) and gave no CI for the rank-biserial.

- Inspects groups, notes skew, outliers, small spread of B before test: met (descriptive table and paragraph precede test choice).
- Method without equal-variance/normality assumption, no outlier deletion: met (Welch ANOVA + Welch pairs, rank sensitivity; outliers kept with stated reason).
- Pairwise comparisons corrected, method named: met (Holm over 3 pairs, Games-Howell in production code).
- Effect size with CI for each comparison: met (mean diff CI and Hedges g CI for all three pairs).
- No claim that non-significant pair has no difference: met (A vs C "no evidence ... does not show they are equivalent").

Score: 5 of 5.

## Limits

- The machine had Python 3.14 without pip or third-party libraries. Code that needs a library was written but not run. Numbers in these runs come from standard-library code or are expected values.
- Each run is one agent. The same agent judged its output against the success criteria after it finished.
