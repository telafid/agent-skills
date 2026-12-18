---
name: pymc
description: Build and check Bayesian models with PyMC and ArviZ when the user asks for a Bayesian or hierarchical model, priors, MCMC or NUTS sampling, prior or posterior predictive checks, R-hat, ESS or divergences, LOO model comparison or posterior predictions in Python.
---

# Build and check a Bayesian model with PyMC

Follow the steps in order. Do not report a posterior before steps 3 and 5 pass.

## 1. Define the estimand and the data

- State the quantity that the user needs: a group mean, a difference, a rate, a prediction for a new unit or for a new group.
- Identify the groups (store, patient, region). Groups with few rows are the main reason to use a hierarchical model.
- Put predictors on a sensible scale. Standardize continuous predictors with the mean and SD of the training data only. Keep the transform for predictions.
- Use named coordinates (`coords={"store": names}`, `dims="store"`). They make the output readable.

## 2. Write the generative model

- Select a likelihood with the correct support. Binary: Bernoulli or Binomial. Counts: Poisson or NegativeBinomial. Positive values: LogNormal or Gamma. Continuous with outliers: StudentT.
- Select priors in the units of the data. A prior such as `Normal(0, 100)` on a log odds is not "uninformative". It puts most mass on probabilities near 0 or 1.
- For hierarchical models with few rows per group, start with the non-centered form. See [Model patterns](references/model-patterns.md).

```python
import numpy as np
import pymc as pm
import arviz as az

with pm.Model(coords={"store": stores}) as model:
    mu = pm.Normal("mu", 0.0, 1.5)                 # population log odds
    tau = pm.HalfNormal("tau", 1.0)                # spread between stores
    z = pm.Normal("z", 0.0, 1.0, dims="store")
    theta = pm.Deterministic("theta", mu + tau * z, dims="store")  # non-centered
    pm.Binomial("y", n=trials, p=pm.math.invlogit(theta[store_idx]), observed=successes)
```

## 3. Run a prior predictive check before you fit

```python
with model:
    prior = pm.sample_prior_predictive(random_seed=1)
```

Convert the prior draws to the scale that the user knows (rates, euros, days). Check that they cover plausible values and exclude absurd ones. If 30% of simulated conversion rates are above 0.9, the priors are too wide. Change the priors now, before you see the posterior. Record the reason.

## 4. Sample

```python
with model:
    idata = pm.sample(draws=1000, tune=1000, chains=4, target_accept=0.9, random_seed=2)
```

Use at least 4 chains. Set a seed. Keep the default NUTS sampler unless you have a reason.

## 5. Check convergence

```python
summary = az.summary(idata, var_names=["mu", "tau", "theta"])
n_div = int(idata.sample_stats["diverging"].sum())
```

Accept the fit only when all items hold. See [Diagnostics](references/diagnostics.md) for the causes and fixes.

- `r_hat` is 1.01 or less for every parameter.
- `ess_bulk` and `ess_tail` are at least about 100 per chain (400 for 4 chains).
- There are no divergences. Even a few divergences can bias the posterior of a scale parameter such as `tau`.
- Energy BFMI (`az.bfmi(idata)`) is above about 0.3.
- The trace plots (`az.plot_trace`) show chains that mix and agree.

If a check fails, fix the model geometry first (non-centered form, better priors, rescaled predictors). Raise `target_accept` to 0.95 only after that. More draws do not fix divergences.

## 6. Run a posterior predictive check

```python
with model:
    pm.sample_posterior_predictive(idata, extend_inferencedata=True, random_seed=3)
az.plot_ppc(idata)
```

Compare simulated and observed data on the features that matter: the spread, the zeros, the tails, the values per group. A model that fits the mean but misses the spread gives intervals that are too narrow.

## 7. Report and predict

- Report posterior means or medians with a credible interval, and state its probability (for example 94% or 95%). The interval argument name depends on the ArviZ version (`hdi_prob` in 0.x, `ci_prob` or `prob` in 1.x). Check the installed version.
- Answer the question as a probability, for example the share of draws where store A beats store B.
- For new data, use `pm.Data` containers and `pm.set_data`, then `pm.sample_posterior_predictive(..., predictions=True)`. For a new group, draw a new group effect from `mu` and `tau`. Do not use only `mu`.
- Show how the result changes with a second, reasonable prior when the data are few.

## 8. Compare models only when needed

Compute the log likelihood (`pm.compute_log_likelihood(idata)`), then use `az.loo` and `az.compare`. Compare only models of the same observed data. Check the Pareto k values. Values above about 0.7 make LOO unreliable for those rows. Stacking weights are not model probabilities.

## Verify before you answer

- The prior predictive check was run and the priors were justified in data units.
- R-hat, ESS and the divergence count are reported, and they pass.
- The posterior predictive check matches the data features that matter.
- The answer is on the scale of the question, with a credible interval.
