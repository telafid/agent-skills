---
name: statsmodels
description: Fit and diagnose statistical models with statsmodels when the user asks for OLS or linear regression, logistic or Poisson regression, a GLM, negative binomial, mixed models, robust or clustered standard errors, residual diagnostics, ARIMA or SARIMAX forecasts, or a model summary with p-values and confidence intervals in Python.
---

# Fit and diagnose a statsmodels model

Use this skill to fit a model, check that it fits, and report inference that the diagnostics support. For the choice between simple tests, use the `statistical-analysis` skill.

## 1. Define the model before you fit it

- State the estimand: a coefficient, a predicted mean, a forecast or a rate ratio.
- Select the likelihood from the outcome. Continuous: OLS. Binary: Logit. Counts: Poisson, then negative binomial if overdispersed. Proportions of trials: Binomial GLM. Ordered categories: `OrderedModel`. Time series: ARIMA or SARIMAX.
- Identify the independent unit and the groups (user, store, patient). Repeated rows per group need cluster-robust SE or a mixed model.
- Identify exposure. Counts over different time or size need an offset or `exposure=`.

## 2. Prepare the data

- Prefer the formula API (`statsmodels.formula.api as smf`). It adds the intercept and encodes categories with `C(...)`.
- With the array API, add the intercept with `sm.add_constant`. For new data use `sm.add_constant(X_new, has_constant="add")`, so that a single row also gets the constant.
- Missing values: formulas drop rows with NaN silently. Count the rows before and after the fit (`res.nobs`). Compare models only on the same rows.
- Set the reference level on purpose: `C(plan, Treatment(reference="free"))`.
- Center or scale predictors when interactions or polynomial terms cause collinearity.

## 3. Fit

```python
import numpy as np
import statsmodels.api as sm
import statsmodels.formula.api as smf

ols = smf.ols("revenue ~ price + C(region)", data=df).fit(cov_type="HC3")
logit = smf.logit("churned ~ tenure + C(plan)", data=df).fit()
pois = smf.glm("tickets ~ C(plan) + seats", data=df,
               family=sm.families.Poisson(), exposure=df["weeks"]).fit()
clustered = smf.ols("y ~ treat", data=df).fit(
    cov_type="cluster", cov_kwds={"groups": df["store_id"]})
```

Read the warnings. A convergence warning, a perfect separation message or a singular matrix error means that the estimates are not usable yet.

## 4. Diagnose the fit

Run the checks that match the model. See [Diagnostics](references/diagnostics.md) for the function catalog.

- Linear models: residuals against fitted values (shape, funnel), Q-Q plot of residuals, Breusch-Pagan for heteroskedasticity, VIF above about 5 to 10 for collinearity, leverage and Cook's distance for influential rows.
- Poisson: compute `res.pearson_chi2 / res.df_resid`. A value well above 1 means overdispersion. Then the Poisson SEs are too small. Use `sm.families.NegativeBinomial` or `smf.negativebinomial`, or at least `cov_type="HC0"`. Check for excess zeros.
- Logit: check separation, compare predicted and observed rates by decile, and report a discrimination metric on held-out data if prediction matters.
- Time series: plot the series, test stationarity with ADF and KPSS together, then check that residuals have no autocorrelation with Ljung-Box. For SARIMAX use `res.plot_diagnostics()`.
- Mixed models: check that the fit converged and that the variance of the random effect is not on the boundary of zero.

If a check fails, change the model. Do not only report the failure next to the old p-values.

## 5. Interpret on the correct scale

- Logit coefficients are log odds ratios. Report `np.exp(res.params)` and the exponentiated CI. For a probability scale, use `res.get_margeff()`.
- Poisson and negative binomial coefficients are log rate ratios. Report `np.exp` of them.
- Log-transformed outcome in OLS: a coefficient b means about `100 * (exp(b) - 1)` percent change.
- Confidence interval for the mean and prediction interval for a new observation are different. In OLS, `res.get_prediction(new).summary_frame()` gives `mean_ci_*` and `obs_ci_*`. Use the prediction interval for a forecast of one unit.
- A coefficient in an observational model is an association, not a causal effect.

## 6. Compare models correctly

- Use AIC or BIC only for models on the same rows and the same response (not `y` against `log(y)`).
- Use a likelihood ratio test only for nested models fit by maximum likelihood.
- Correct p-values when you test many coefficients for separate claims (`statsmodels.stats.multitest.multipletests`).
- For prediction, compare on held-out data. For time series, use a rolling origin and never shuffle.

## Pitfalls

- Differencing a series by hand and also setting `d=1` in ARIMA differences it twice.
- Fitting a scaler or imputer on all rows before a train and test split leaks information.
- `summary()` p-values assume the model is correct. Robust SEs fix heteroskedasticity, not a wrong mean model or omitted confounders.
- Mixed models fit with REML cannot be compared by AIC when their fixed effects differ. Refit with `reml=False`.

## Verify before you answer

- The likelihood matches the outcome type and the dispersion.
- The SEs account for clustering and heteroskedasticity.
- Each diagnostic was run and the model changed when a check failed.
- Effects are reported on an interpretable scale with CIs.
