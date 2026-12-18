# Diagnostics

Use this table to read each diagnostic and to select a fix. A clean result does not prove that the model is correct. It only shows that the sampler did not detect a problem.

| Symptom | Likely cause | Fix |
|---|---|---|
| Divergences, many near small `tau` | Funnel geometry in a centered hierarchical model | Use the non-centered form. Then raise `target_accept` to 0.95 |
| Divergences in a model without groups | Very wide priors, bad scale of predictors | Standardize predictors. Use priors in data units |
| `r_hat` above 1.01 | Chains in different modes, or too short | Look at `az.plot_trace`. Check for label switching or multimodality. Run longer only after that |
| Low `ess_bulk` | High autocorrelation, strong correlation between parameters | Reparameterize (center predictors, QR decomposition), use better priors |
| Low `ess_tail` | Heavy tails or a funnel | As above. Report tail quantiles with care |
| Energy BFMI under 0.3 | Poor exploration of the energy, often heavy tails | Reparameterize. Try StudentT with a prior on `nu` |
| Many draws at maximum tree depth | Very correlated or badly scaled posterior | Rescale predictors. Reparameterize |
| Initial evaluation fails | Data outside the support of the likelihood, NaN in data | Check the data. Check that counts are integers and rates are in (0, 1) |
| Posterior equal to the prior | Parameter not identified by the data | Remove or merge the parameter. Do not report it as a finding |
| Pareto k above 0.7 in LOO | Influential rows | Inspect those rows. Use K-fold cross-validation or a robust likelihood |

## Commands

```python
import arviz as az

az.summary(idata)                          # r_hat, ess_bulk, ess_tail, mcse
az.plot_trace(idata, var_names=["tau"])    # mixing
az.plot_pair(idata, var_names=["mu", "tau"], divergences=True)  # funnels
az.plot_energy(idata)                      # BFMI
az.bfmi(idata)
int(idata.sample_stats["diverging"].sum())
az.loo(idata, pointwise=True)              # needs a log_likelihood group
```

## Prior predictive check

1. Sample with `pm.sample_prior_predictive`.
2. Transform the draws to data units.
3. Plot a histogram of a summary that a domain expert can judge (mean rate, max count, share of zeros).
4. Change the priors if the draws include impossible or absurd values. Do this before the fit.

## Posterior predictive check

1. Sample with `pm.sample_posterior_predictive(idata, extend_inferencedata=True)`.
2. Plot `az.plot_ppc(idata)`.
3. Compare test statistics: mean, SD, share of zeros, max, and the same per group.
4. If a statistic of the data falls in the far tail of the simulated values, change the likelihood or the structure.
