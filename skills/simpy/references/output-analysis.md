# Output analysis for SimPy studies

These methods come from simulation output analysis. SimPy does not apply them for you.

## Select the warm-up with the Welch method

1. Run `n` pilot replications (5 to 10) with different seeds and a long horizon.
2. Divide the time into equal buckets. For each replication, record the metric per bucket, for example the mean wait of customers who arrived in the bucket.
3. For each bucket, average the values across the replications.
4. Smooth this curve with a centered moving average of window `w`. Try several values of `w`.
5. Find the time where the smoothed curve stops trending. Use that time plus a margin as the warm-up.
6. Use the pilot only to select the warm-up. Run new replications for the final estimate.
7. Repeat the production analysis with a longer warm-up. If the estimate changes more than the half-width, the warm-up is too short.

A flat curve does not prove steady state. It is evidence, not proof.

## Select the measurement window rule

Select one rule before you look at results, and report it:

| Rule | Use it for |
|---|---|
| Customers who arrive after the warm-up | Per-customer means such as wait or time in system |
| Departures after the warm-up | Throughput |
| Time integral from warm-up to horizon | Queue length, utilization, inventory level |

Customers who arrive after the warm-up but do not finish before the horizon are censored. A mean over finished customers only is biased low when censoring is large. Report the count of censored customers.

## Make the confidence interval from replications

```python
import statistics
from scipy import stats

def t_interval(estimates, level=0.95):
    n = len(estimates)
    if n < 2:
        raise ValueError("need at least two replications")
    mean = statistics.mean(estimates)
    half = stats.t.ppf(0.5 + level / 2, n - 1) * statistics.stdev(estimates) / n ** 0.5
    return mean, mean - half, mean + half, half

estimates = [run_once(rep) for rep in range(20)]
mean, low, high, half = t_interval(estimates)
```

Each element of `estimates` comes from one full replication with its own seeds. The interval covers Monte Carlo error under the model. It does not cover input uncertainty or model error.

## Select the replication count

Run a pilot with `n0` replications (10 is a common start). Get the sample standard deviation `s`. For a target half-width `h`, an approximate count is:

```text
n = ceil( (t(0.975, n0 - 1) * s / h) ** 2 )
```

Run that number of replications and check the half-width again. Do not stop when the interval first looks good. That is optional stopping and it changes the coverage.

## One long run instead of replications

If a warm-up is very expensive, you can use one long run with batch means. Divide the post-warm-up run into 10 to 30 batches. Use the batch means as the estimates. Check that the lag-1 autocorrelation of the batch means is near zero. If it is not near zero, use longer batches.

## Compare designs with common random numbers

1. Give each stochastic source its own stream, for example `random.Random(f"arrival-{rep}")`.
2. Use the same stream seeds for design A and design B in replication `rep`.
3. Compute the difference `A_rep - B_rep` for each replication.
4. Make the t interval on the differences.

Separate streams per source keep the draws aligned. If one stream serves all sources, a change in design A can shift which draw goes to arrivals and which draw goes to service, and the variance reduction stops.

## Check against an analytical result

For M/M/1 with arrival rate `lam` and service rate `mu`, `rho = lam / mu`, the mean wait in queue is `Wq = rho / (mu - lam)`. For M/M/c, use the Erlang C formula. Run the simulation with exponential inputs and check that the interval contains the analytical value. If it does not, look for a bug before you change the inputs.

## Report checklist

- Question, estimand, unit and study type
- Conceptual model and assumptions
- SimPy and Python versions
- Seed rule and stream map
- Warm-up, selection method and sensitivity check
- Horizon, replication count and how you selected it
- Point estimate, interval, level and half-width
- Censored entities
- Verification and validation evidence
