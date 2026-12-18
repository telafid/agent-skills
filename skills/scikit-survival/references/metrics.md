# Metrics

Survival metrics must account for censoring. Plain accuracy, ROC AUC on a binary "churned" label, or RMSE on observed times are wrong for censored data.

## Metric contracts

| Metric | Function | Input | Measures |
|---|---|---|---|
| Harrell's C | `concordance_index_censored(event, time, risk)` | Risk score, higher is riskier | Ranking. Biased upward with heavy censoring |
| Uno's C | `concordance_index_ipcw(y_train, y_test, risk, tau=t)` | Risk score | Ranking up to time `tau`, weighted by censoring |
| Time-dependent AUC | `cumulative_dynamic_auc(y_train, y_test, risk, times)` | Risk score, 1D or (n, n_times) | Discrimination at each horizon |
| Brier score | `brier_score(y_train, y_test, surv_prob, times)` | Survival probabilities (n, n_times) | Error of the predicted probability at each time |
| Integrated Brier score | `integrated_brier_score(y_train, y_test, surv_prob, times)` | Survival probabilities (n, n_times) | Mean Brier score over the time grid. Lower is better |

All functions are in `sksurv.metrics`. Note that `concordance_index_censored` takes the event array and the time array, not the structured array.

## Time grid

- Use times inside the follow-up of the test set, for example from the 10th to the 80th percentile of observed test times.
- Keep all times below the largest observed time in the training set. The censoring estimate is zero after it.
- Use a strictly increasing grid.
- For AUC, each time needs at least one event before it and at least one row still at risk after it.

## Baseline for the Brier score

```python
import numpy as np
from sksurv.nonparametric import kaplan_meier_estimator
from sksurv.metrics import integrated_brier_score

t_km, s_km = kaplan_meier_estimator(y_train["event"], y_train["time"])
s_at = np.interp(times, t_km, s_km)  # step function, approximate
km_pred = np.tile(s_at, (len(y_test), 1))
ibs_km = integrated_brier_score(y_train, y_test, km_pred, times)
```

A useful model has a lower integrated Brier score than `ibs_km`. Report both values.

## Risk scores from different models

| Model | `predict` returns | Use for concordance and AUC |
|---|---|---|
| Cox, Coxnet | Linear predictor (log hazard) | Yes, higher is riskier |
| Random survival forest, gradient boosting | Risk score | Yes |
| `IPCRidge` | Predicted time | No. Negate it first |
| `FastSurvivalSVM` with `rank_ratio=1` | Ranking score | Yes. No survival probabilities |
| `FastSurvivalSVM` with `rank_ratio` under 1 | Predicted time | No. Negate it first |

## Calibration

No single sksurv function gives a calibration curve. At the main horizon t:

1. Predict survival at t for each test row.
2. Split the test rows into deciles of predicted survival.
3. In each decile, compute the Kaplan-Meier survival at t.
4. Plot the mean predicted survival against the Kaplan-Meier value. Points far from the diagonal show poor calibration.

## Hyperparameter search

Wrap the estimator so that the search uses a censoring-aware score:

```python
from sklearn.model_selection import GridSearchCV
from sksurv.metrics import as_concordance_index_ipcw_scorer

search = GridSearchCV(as_concordance_index_ipcw_scorer(model, tau=tau),
                      {"estimator__alpha": [0.01, 0.1, 1.0]}, cv=5)
```

Prefix parameter names with `estimator__`. For a pipeline, add the step name, for example `estimator__coxphsurvivalanalysis__alpha`.

## Competing risks

If other events stop the target event from happening, `1 - KM` with the other events censored overstates the risk. Use `sksurv.nonparametric.cumulative_incidence_competing_risks(event, time)` with an integer event code (0 for censored, 1 to K for the causes). scikit-survival has no Fine-Gray regression. For regression on cumulative incidence, use a cause-specific Cox model per cause and state that it models the hazard, not the incidence.
