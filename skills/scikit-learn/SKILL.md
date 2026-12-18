---
name: scikit-learn
description: Build, evaluate and tune classical machine learning models with scikit-learn when the user asks to train a classifier or regressor, cluster data, build a Pipeline or ColumnTransformer, run cross-validation, tune hyperparameters with GridSearchCV, choose metrics or fix data leakage.
---

# Train and evaluate models with scikit-learn

Treat the evaluation design as the main deliverable. A model with a leaky split or a wrong metric gives a number that nobody can use. Fix the split, the pipeline and the metric before you tune anything.

## 1. Define the task before you write code

Write these facts down first. Ask the user when you cannot infer them from the data.

- The target, its type (binary, multiclass, continuous) and the class balance.
- The unit of independence. Examples are a patient, a customer, a site, a molecule or a time period.
- The time of prediction. List the features that are not available at that time and drop them.
- The decision that the model supports and the cost of each error type.

## 2. Choose the split from the unit of independence

| Data | Splitter |
|---|---|
| Independent rows, classification | `StratifiedKFold` and `train_test_split(..., stratify=y)` |
| Repeated rows per group (patient, user, site) | `GroupKFold` or `StratifiedGroupKFold` with `groups=` |
| Future prediction | `TimeSeriesSplit`, or a split at a fixed date |
| Small data, unstable scores | `RepeatedStratifiedKFold` |

Keep all rows of one group in one fold. Class stratification alone does not stop group leakage. Use the same rule for the inner tuning loop and the outer evaluation loop. Put the test set aside once and use it one time, at the end.

## 3. Put every fitted step inside one Pipeline

A scaler, an imputer, an encoder, a feature selector or a resampler learns from data. If it sees the validation rows, the score is too optimistic. Put all these steps in a `Pipeline` and pass the whole pipeline to the cross-validation function.

```python
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import StratifiedGroupKFold, cross_validate
from sklearn.pipeline import Pipeline, make_pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

pre = ColumnTransformer([
    ("num", make_pipeline(SimpleImputer(strategy="median"), StandardScaler()), num_cols),
    ("cat", OneHotEncoder(handle_unknown="ignore"), cat_cols),
])
model = Pipeline([("pre", pre), ("clf", LogisticRegression(max_iter=1000, class_weight="balanced"))])

cv = StratifiedGroupKFold(n_splits=5, shuffle=True, random_state=0)
scores = cross_validate(model, X, y, groups=groups, cv=cv,
                        scoring=["average_precision", "roc_auc", "balanced_accuracy"],
                        return_train_score=True)
```

Do not call `fit_transform` on the full dataset before the split. Do not select features on the full dataset. For resampling such as SMOTE, use the `imblearn` pipeline so that the resampler runs only on training folds.

## 4. Choose metrics that match the decision

- Always fit a `DummyClassifier` or `DummyRegressor` baseline with the same CV. Report it next to the model.
- For imbalanced classes, do not report accuracy alone. Report average precision (PR AUC), ROC AUC, balanced accuracy and per-class precision and recall. State the prevalence.
- Choose the decision threshold on validation data. Use `TunedThresholdClassifierCV` (scikit-learn 1.5 or later) or tune it on out-of-fold probabilities. Do not use 0.5 by default when costs are not equal.
- When the user uses probabilities as risks, check calibration with `CalibrationDisplay` and fix it with `CalibratedClassifierCV`.
- For regression, report MAE and RMSE in the target unit, and compare them with the baseline.
- Report the mean and the standard deviation across folds, not one fold.

The full metric catalog and scorer names are in [metrics and validation](references/metrics-and-validation.md).

## 5. Tune with nested cross-validation

Tuning on the same folds that you report gives an optimistic score. Wrap the search in an outer CV.

```python
from sklearn.model_selection import GridSearchCV, cross_val_score

search = GridSearchCV(model, {"clf__C": [0.01, 0.1, 1, 10]},
                      cv=StratifiedGroupKFold(n_splits=3), scoring="average_precision")
outer = cross_val_score(search, X, y, groups=groups, cv=cv,
                        scoring="average_precision", params={"groups": groups})
```

Use `RandomizedSearchCV` or `HalvingRandomSearchCV` for large grids. Use the `step__param` syntax for parameters inside a pipeline. If your scikit-learn version rejects `params=`, use `fit_params=` in older releases, or enable metadata routing.

## 6. Choose a model family

Start with a linear model and `HistGradientBoostingClassifier` or `HistGradientBoostingRegressor`. The gradient boosting models handle missing values and need no scaling. Scale features for SVM, KNN, linear models with penalties and neural networks. Trees do not need scaling. See [model selection](references/model-selection.md) for a routing table for supervised and unsupervised tasks.

## 7. Check the result

1. Compare train and validation scores. A large gap shows overfitting.
2. Compare the model with the dummy baseline. If the gain is small, say so.
3. Look for leakage when a score is too good. Check for ID columns, target-derived features and duplicates across folds.
4. Fit the final pipeline on all training data, then score the held-out test set one time.
5. Set `random_state` on splitters and models. Record the scikit-learn version.

## Common problems

- `ConvergenceWarning`: scale the features, increase `max_iter` or change the solver.
- Unknown categories at predict time: set `OneHotEncoder(handle_unknown="ignore")`.
- Memory errors on large data: use `SGDClassifier`, `MiniBatchKMeans` or `partial_fit`.
- Clustering: scale features first, and validate clusters with silhouette scores and stability across seeds. Visual separation is not proof.
