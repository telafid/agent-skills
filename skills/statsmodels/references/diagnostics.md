# Diagnostics

Use this catalog to find the statsmodels function for each check. `res` is a fitted results object.

## Linear regression

| Check | Function | Read it as |
|---|---|---|
| Heteroskedasticity | `statsmodels.stats.diagnostic.het_breuschpagan(res.resid, res.model.exog)` | Small p means variance changes with predictors. Use `cov_type="HC3"` |
| Heteroskedasticity, nonlinear form | `statsmodels.stats.diagnostic.het_white(res.resid, res.model.exog)` | As above |
| Functional form | `statsmodels.stats.diagnostic.linear_reset(res)` | Small p suggests missing nonlinear terms |
| Normal residuals | `sm.qqplot(res.resid, line="s")`, `statsmodels.stats.stattools.jarque_bera(res.resid)` | Matters mostly for small n and for prediction intervals |
| Autocorrelation | `statsmodels.stats.stattools.durbin_watson(res.resid)` | Near 2 means little first-order autocorrelation. Only for ordered rows |
| Collinearity | `statsmodels.stats.outliers_influence.variance_inflation_factor(X.values, i)` | Above about 5 to 10 inflates SEs |
| Influence | `res.get_influence().summary_frame()` | Inspect `cooks_d`, `hat_diag`, `student_resid` |
| Influence plot | `sm.graphics.influence_plot(res)` | Large points with high leverage need a look |
| Partial regression | `sm.graphics.plot_partregress_grid(res)` | Shows each effect after the others |

## GLM and discrete models

| Check | How | Read it as |
|---|---|---|
| Overdispersion | `res.pearson_chi2 / res.df_resid` | Well above 1 means Poisson SEs are too small |
| Negative binomial | `smf.negativebinomial(formula, data).fit()` | Estimates the dispersion `alpha` |
| Excess zeros | Compare observed zeros with `np.exp(-res.predict()).sum()` (expected Poisson zeros) | Many more zeros suggest a zero-inflated model |
| Residuals | `res.resid_deviance`, `res.resid_pearson` against `res.fittedvalues` | No pattern expected |
| Separation in Logit | A perfect separation warning or error, or huge coefficients and SEs | Use penalized fit `fit_regularized` or merge categories |
| Marginal effects | `res.get_margeff(at="overall").summary()` | Effect on the probability scale |
| Goodness of fit for Logit | Observed against predicted rates by decile | Large gaps mean poor calibration |

## Time series

| Check | Function | Read it as |
|---|---|---|
| Unit root | `statsmodels.tsa.stattools.adfuller(y)` | Null is a unit root. Small p supports stationarity |
| Stationarity | `statsmodels.tsa.stattools.kpss(y, regression="c")` | Null is stationarity. Use with ADF |
| ACF and PACF | `sm.graphics.tsa.plot_acf(y)`, `plot_pacf(y)` | Guide the AR and MA orders |
| Residual autocorrelation | `statsmodels.stats.diagnostic.acorr_ljungbox(res.resid, lags=[10], return_df=True)` | Small p means structure is left in the residuals |
| SARIMAX panel | `res.plot_diagnostics()` | Residuals, histogram, Q-Q, correlogram |
| Forecast | `res.get_forecast(steps=h).summary_frame()` | Gives the mean and the interval |
| Seasonal decomposition | `statsmodels.tsa.seasonal.STL(y, period=7).fit()` | Trend, season and residual parts |

## Mixed models

| Check | How |
|---|---|
| Convergence | Read the warnings, try `method=["lbfgs"]` |
| Random effect variance | `res.cov_re`. A value near 0 means the random effect adds little |
| Model comparison with different fixed effects | Refit with `reml=False` before a likelihood ratio test or AIC |

## Multiple testing

`statsmodels.stats.multitest.multipletests(pvals, method="holm")` or `method="fdr_bh"`. Report the method and the family size.
