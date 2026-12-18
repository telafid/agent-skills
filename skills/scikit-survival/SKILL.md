---
name: scikit-survival
description: Build and evaluate time-to-event models with scikit-survival when the user asks for survival analysis, churn or time to failure with censored data, Cox proportional hazards, Coxnet, random survival forests, Kaplan-Meier curves, concordance index, time-dependent AUC, Brier score or integrated Brier score in Python.
---

# Build and evaluate a survival model with scikit-survival

Survival data has censored rows: the event did not happen during follow-up. These rows carry information. Never drop them, and never treat them as "no event" in a classifier.

## 1. Define the outcome

- The time origin (signup, diagnosis, install) and the event (churn, death, failure).
- The observed time for each row: the time to the event, or the time to the end of follow-up (censored).
- The horizon that the user cares about (for example 90 or 365 days).
- Competing events: if another event prevents the target event (a customer is acquired by another company, a patient dies of another cause), the target is a cause-specific cumulative incidence. See [Metrics](references/metrics.md#competing-risks).

Check the data before you model:

- Time is positive and finite. Fix zero or negative times at the source.
- The event rate and the censoring rate. Under about 10 events per predictor makes Cox estimates unstable.
- No predictor uses information from after the time origin (for example "number of support tickets in the last month before churn"). This is leakage.

## 2. Build the structured outcome

```python
from sksurv.util import Surv

y = Surv.from_arrays(event=df["churned"].astype(bool), time=df["days"])
```

The first field is a boolean event indicator (True means the event happened). The second field is the time. The order matters.

## 3. Split before any preprocessing

- Split train and test first. Stratify on the event indicator.
- Fit imputers, encoders, scalers and feature selection inside a scikit-learn `Pipeline`, on training data only.
- Use a group-aware split when one entity has many rows. Use a time-based split when the model will predict the future.
- Tune with an inner cross-validation on the training set. Keep the test set for one final evaluation.

```python
from sklearn.model_selection import train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sksurv.linear_model import CoxPHSurvivalAnalysis

X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.25,
                                          stratify=y["event"], random_state=0)
cox = make_pipeline(StandardScaler(), CoxPHSurvivalAnalysis(alpha=0.01))
cox.fit(X_tr, y_tr)
```

`Surv.from_arrays` names the fields `"event"` and `"time"` by default. Use `name_event=` and `name_time=` to change them.

## 4. Select a model

| Model | Use when |
|---|---|
| `CoxPHSurvivalAnalysis` | Interpretable hazard ratios, few predictors, proportional hazards holds |
| `CoxnetSurvivalAnalysis` | Many predictors, elastic net. Set `fit_baseline_model=True` for survival curves |
| `RandomSurvivalForest` | Nonlinear effects and interactions, moderate n |
| `GradientBoostingSurvivalAnalysis` | Nonlinear effects, larger n |
| `FastSurvivalSVM` | Ranking only. It gives no survival probabilities |
| `kaplan_meier_estimator` | Describe survival per group without covariates |

Start with Cox as the baseline. For Cox, check proportional hazards: plot the Kaplan-Meier curves per group, or check that the effect does not change over time (for example with Schoenfeld residuals in `lifelines`). Use permutation importance for forests, not impurity importance.

## 5. Evaluate with censoring-aware metrics

Use several metrics. Each one measures a different property. See [Metrics](references/metrics.md) for details.

```python
import numpy as np
from sksurv.metrics import (concordance_index_ipcw, cumulative_dynamic_auc,
                            integrated_brier_score)

risk = cox.predict(X_te)                        # higher means higher risk
lo, hi = np.percentile(y_te["time"], [10, 80])
times = np.linspace(lo, hi, 20)                 # inside test follow-up

c_uno = concordance_index_ipcw(y_tr, y_te, risk, tau=times[-1])[0]
auc_t, mean_auc = cumulative_dynamic_auc(y_tr, y_te, risk, times)

surv = np.vstack([fn(times) for fn in cox.predict_survival_function(X_te)])
ibs = integrated_brier_score(y_tr, y_te, surv, times)
```

- Pass the training outcome as the first argument. The metrics estimate the censoring distribution from it.
- Select the time grid inside the follow-up of the test set and below the largest training time. Times beyond the follow-up give errors or unstable values.
- Concordance and AUC need risk scores where higher means higher risk. The Brier score needs survival probabilities with shape (n_test, n_times).
- Compare the integrated Brier score to the Kaplan-Meier baseline (the same score with the same curve for every row). A model that does not beat it adds nothing.
- Prefer Uno's C (`concordance_index_ipcw`) over Harrell's C (`concordance_index_censored`) when censoring is heavy.
- Concordance measures ranking only. It does not show calibration. Check calibration at the main horizon: compare the mean predicted survival with the Kaplan-Meier estimate in risk deciles.

## 6. Report

Report the event and censoring counts, the time grid, Uno's C, the time-dependent AUC at the main horizons, the integrated Brier score with the Kaplan-Meier baseline, and a calibration check. For Cox, report hazard ratios (`np.exp(coef)`) with CIs and the check of proportional hazards. Do not present a model as causal or as a clinical decision tool.

## Verify before you answer

- Censored rows are in the data with event = False.
- No predictor uses information from after the time origin.
- Preprocessing was fit on training data only.
- The metrics received the training outcome and a time grid inside follow-up.
- The integrated Brier score is compared with the Kaplan-Meier baseline.
