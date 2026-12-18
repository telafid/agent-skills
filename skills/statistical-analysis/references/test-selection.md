# Test selection

Select the test from the outcome type, the number of groups and the dependence between observations. Then confirm that the test answers the question of the user.

## Continuous outcome

| Design | Parametric | Rank or robust alternative | Python |
|---|---|---|---|
| One sample against a value | One-sample t-test | Wilcoxon signed-rank | `pg.ttest(x, 0)`, `scipy.stats.wilcoxon` |
| Two independent groups | Welch t-test | Mann-Whitney U, permutation test, bootstrap CI | `pg.ttest(a, b, correction=True)`, `pg.mwu` |
| Two paired measurements | Paired t-test | Wilcoxon signed-rank on differences | `pg.ttest(a, b, paired=True)`, `pg.wilcoxon` |
| Three or more independent groups | Welch ANOVA | Kruskal-Wallis | `pg.welch_anova`, `pg.kruskal` |
| Three or more repeated conditions | Repeated-measures ANOVA or mixed model | Friedman | `pg.rm_anova`, `pg.friedman`, `smf.mixedlm` |
| Two or more factors | Factorial ANOVA or OLS with interactions | Aligned rank transform | `pg.anova(between=[...])`, `smf.ols` |
| With a covariate | ANCOVA or OLS | Robust regression | `pg.ancova`, `smf.ols` |
| Nested or clustered data | Mixed model or cluster-robust SE | Cluster bootstrap | `smf.mixedlm`, `fit(cov_type="cluster")` |

## Post hoc tests after a group comparison

| Situation | Test | Python |
|---|---|---|
| All pairs, similar SDs | Tukey HSD | `pg.pairwise_tukey` |
| All pairs, unequal SDs or sizes | Games-Howell | `pg.pairwise_gameshowell` |
| Each treatment against one control | Dunnett | `scipy.stats.dunnett` |
| Pairs after Kruskal-Wallis | Mann-Whitney pairs with Holm | `pg.pairwise_tests(parametric=False, padjust="holm")` |

## Categorical outcome

| Design | Test | Python |
|---|---|---|
| 2x2 table, all expected counts 5 or more | Chi-square or two-proportion z-test | `scipy.stats.chi2_contingency`, `proportions_ztest` |
| 2x2 table, small expected counts | Fisher exact | `scipy.stats.fisher_exact` |
| Larger table | Chi-square of independence | `scipy.stats.chi2_contingency` |
| Paired binary outcome | McNemar | `statsmodels.stats.contingency_tables.mcnemar` |
| Binary outcome with covariates | Logistic regression | `smf.logit` |

## Count, rate and time outcomes

| Outcome | Model | Check |
|---|---|---|
| Counts | Poisson GLM | Dispersion near 1. If larger, use negative binomial |
| Counts with different exposure | Poisson or negative binomial with an offset | Use log exposure as the offset |
| Time to event with censoring | Kaplan-Meier, log-rank, Cox model | Never drop censored rows. See `scikit-survival` |
| Ratio metric (revenue per session) | Delta method or bootstrap per unit | The unit of randomization is the user |

## Association

| Question | Measure | Python |
|---|---|---|
| Linear association | Pearson r | `pg.corr(x, y)` |
| Monotone association or ordinal data | Spearman rho | `pg.corr(x, y, method="spearman")` |
| Many outliers | Robust correlation (skipped, biweight) | `pg.corr(method="skipped")` |
| Association with control for a third variable | Partial correlation | `pg.partial_corr` |

## Effect size benchmarks

Use these only when there is no domain threshold. A "small" effect can matter a lot, and a "large" one can be trivial.

| Measure | Small | Medium | Large |
|---|---|---|---|
| Cohen d or Hedges g | 0.2 | 0.5 | 0.8 |
| Eta squared | 0.01 | 0.06 | 0.14 |
| r | 0.1 | 0.3 | 0.5 |
| Cramer V (df 1) | 0.1 | 0.3 | 0.5 |
