# A/B tests

Specific rules for online controlled experiments on websites and apps.

## Plan checklist

| Item | Rule |
|---|---|
| Hypothesis | One sentence: the change, the metric, the direction, the reason |
| Primary metric | One metric per user, for example conversion within 7 days of exposure |
| Guardrails | Latency, errors, refunds, unsubscribes, revenue per user |
| Unit | User ID or stable device ID |
| Exposure | Log the moment the user reaches the changed experience |
| Split | Usually 50/50. Unequal splits need more total traffic |
| Duration | Whole weeks, at least one full cycle, at least the computed sample size |
| Alpha and power | Usually 0.05 two-sided and 0.8 |
| Stop rule | Fixed sample, or a planned sequential method |
| Analysis | Intent to treat over all exposed users |

## Common failures

| Failure | Effect | Prevention |
|---|---|---|
| Peeking and stopping at the first p < 0.05 | False positive rate far above 5% | Fixed horizon or sequential test |
| Session-level randomization | One user sees both variants, dependence between rows | Randomize users |
| Sample ratio mismatch | Biased comparison | Chi-square check on assigned counts, find the cause |
| Novelty or learning effect | Early lift fades | Run whole weeks, plot the effect by day since exposure |
| Many metrics, one winner reported | Inflated false positives | One primary metric, FDR or Holm for the rest |
| Many variants | Inflated false positives | Correct for the number of comparisons with the control |
| Network effects between users | Biased estimate | Cluster or switchback design |
| Triggering on an outcome | Selection bias | Trigger on exposure, not on behavior after it |
| Ratio metric analyzed per row | SE too small | Delta method or bootstrap per user |
| Bot and internal traffic | Noise and bias | Filter by rules fixed before the start |

## Variance reduction with CUPED

Use the same metric from a period before the experiment as a covariate:

```python
import numpy as np

theta = np.cov(y, x_pre)[0, 1] / np.var(x_pre, ddof=1)
y_cuped = y - theta * (x_pre - x_pre.mean())
```

Estimate `theta` on the pooled data of all arms. The pre-period covariate must not be affected by the treatment. Plan CUPED before the start, not after you see the result.

## SRM check

```python
from scipy.stats import chisquare

stat, p = chisquare([n_control, n_treatment], f_exp=[total * 0.5, total * 0.5])
```

A p-value under about 0.001 means the split is broken. Common causes are redirects that lose users in one arm, bot filters and logging that differs between arms.
