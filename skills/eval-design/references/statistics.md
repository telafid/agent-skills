# Statistics guide

Use paired comparisons on the same items. They need far fewer items than two separate samples, because each item is its own control.

## Sample size for a pass and fail metric

For two systems on the same items, the number of items depends on the disagreement rate `p_d`, the share of items where exactly one system passes. Let `d` be the gain that you want to detect.

```python
from math import sqrt, ceil
from statistics import NormalDist

def paired_items(d, p_disagree, alpha=0.05, power=0.8):
    """Items needed for McNemar's test to detect a gain d."""
    z_a = NormalDist().inv_cdf(1 - alpha / 2)
    z_b = NormalDist().inv_cdf(power)
    n = (z_a * sqrt(p_disagree) + z_b * sqrt(p_disagree - d * d)) ** 2 / d ** 2
    return ceil(n)

print(paired_items(0.05, 0.10))  # about 310
print(paired_items(0.05, 0.15))  # about 470
```

To find the smallest gain that an existing set of n items can detect, search for the smallest `d` where `paired_items(d, p_disagree) <= n`.

```python
def min_detectable_gain(n, p_disagree, alpha=0.05, power=0.8):
    d = 0.001
    while d < p_disagree and paired_items(d, p_disagree, alpha, power) > n:
        d += 0.001
    return round(d, 3)

print(min_detectable_gain(60, 0.30))  # about 0.2, a 20 point gain
```

If you do not know `p_d`, run both systems on 100 items and measure it. Two separate samples of size n need about `(z_a + z_b)^2 * (p1(1-p1) + p2(1-p2)) / d^2` items each, which is about 900 for 80% against 85%.

## Confidence interval for a paired difference

Use a paired bootstrap. It works for any metric that you compute per item.

```python
import random

def paired_bootstrap(a, b, n_boot=10_000, seed=0):
    """a and b are per-item scores of two systems on the same items."""
    rng = random.Random(seed)
    n = len(a)
    diffs = []
    for _ in range(n_boot):
        idx = [rng.randrange(n) for _ in range(n)]
        diffs.append(sum(b[i] - a[i] for i in idx) / n)
    diffs.sort()
    mean = sum(b[i] - a[i] for i in range(n)) / n
    return mean, diffs[int(0.025 * n_boot)], diffs[int(0.975 * n_boot)]
```

For metrics that you compute over the whole set, such as F1 or nDCG, resample items and compute the metric for each resample.

## McNemar's test for pass and fail outcomes

Count `b`, the items where only the baseline passes, and `c`, the items where only the candidate passes. Items where both pass or both fail give no information about the difference.

```python
from math import comb

def mcnemar_exact(b, c):
    """Two-sided exact p-value."""
    n = b + c
    k = min(b, c)
    p = sum(comb(n, i) for i in range(k + 1)) / 2 ** n
    return min(1.0, 2 * p)
```

Report `b` and `c` with the p-value. Two accuracy numbers without the counts of disagreements do not let a reader test the difference.

## Noise between runs

- Run the same system on the same items three to five times when the output is random. Report the spread.
- A gain smaller than the spread between runs of the same system is not a gain.
- Set CI regression thresholds wider than this spread.

## Many comparisons

- When you compare k prompts or models on one set, the best score is too high. Correct with Holm or Bonferroni, or confirm the winner on a fresh set.
- Count each use of the test set for a decision. When the count grows, refresh the test set.
