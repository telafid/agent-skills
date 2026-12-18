# Recipes

Calls in `statsmodels.stats.power`. Each `solve_power` call solves for the one argument that you leave as `None`.

## Closed form

| Design | Effect size | Call | Returns |
|---|---|---|---|
| Two independent means | Cohen d | `TTestIndPower().solve_power(effect_size=d, alpha=a, power=p, ratio=r)` | n of group 1 |
| Paired or one sample | d of the differences | `TTestPower().solve_power(effect_size=d, alpha=a, power=p)` | Number of pairs |
| Two proportions | Cohen h from `proportion_effectsize(p1, p0)` | `NormalIndPower().solve_power(effect_size=h, alpha=a, power=p, ratio=r)` | n of group 1 |
| One-way ANOVA | Cohen f, `f = sqrt(eta2 / (1 - eta2))` | `FTestAnovaPower().solve_power(effect_size=f, k_groups=k, alpha=a, power=p)` | Total n |
| Chi-square goodness of fit | Cohen w | `GofChisquarePower().solve_power(effect_size=w, n_bins=k, alpha=a, power=p)` | Total n |
| Correlation | r | Use the Fisher z formula below | Total n |
| Regression R squared increment | f2 = delta R2 / (1 - R2 full) | Use the F test formula below or simulate | Total n |

Correlation, two-sided:

```python
import math
from scipy.stats import norm

def n_correlation(r, alpha=0.05, power=0.8):
    z = 0.5 * math.log((1 + r) / (1 - r))
    return math.ceil(((norm.ppf(1 - alpha / 2) + norm.ppf(power)) / z) ** 2 + 3)
```

Regression with the noncentral F distribution:

```python
from scipy.stats import f as f_dist, ncf

def power_regression(f2, n, k_tested, k_total, alpha=0.05):
    df1, df2 = k_tested, n - k_total - 1
    crit = f_dist.ppf(1 - alpha, df1, df2)
    return 1 - ncf.cdf(crit, df1, df2, f2 * n)
```

## Reference values

| Case | Inputs | n per arm |
|---|---|---|
| Two means | d = 0.5, alpha 0.05, power 0.8 | 64 |
| Two means | d = 0.2, alpha 0.05, power 0.8 | 394 |
| Two proportions | 5% to 5.5%, alpha 0.05, power 0.8 | about 31,200 |
| Two proportions | 10% to 12%, alpha 0.05, power 0.8 | about 3,840 |

Use these values to check a new calculation.

## Ratio metrics

For revenue per session or clicks per page view with users as the unit, compute the variance of the ratio with the delta method from per-user sums. Let `X` be the numerator per user and `Y` the denominator per user, with means `mx` and `my`:

```python
var_ratio = (np.var(X) / my**2 - 2 * mx * np.cov(X, Y)[0, 1] / my**3
             + mx**2 * np.var(Y) / my**4) / n_users
```

Then convert the MDE to a standardized effect with the per-user SD.

## Simulation template

```python
import numpy as np
from scipy import stats

def simulate_power(n, effect, sd, n_sims=2000, alpha=0.05, seed=0):
    rng = np.random.default_rng(seed)
    hits = 0
    for _ in range(n_sims):
        a = rng.normal(0, sd, n)
        b = rng.normal(effect, sd, n)
        hits += stats.ttest_ind(a, b, equal_var=False).pvalue < alpha
    return hits / n_sims

print(simulate_power(64, 0.0, 1.0))  # must be near 0.05
print(simulate_power(64, 0.5, 1.0))  # near 0.80
```

Replace the data generator and the test with the planned ones. For clusters, generate a random effect per cluster and analyze with the planned mixed model or cluster-robust SE. The Monte Carlo SE of a power estimate is `sqrt(p * (1 - p) / n_sims)`.
