# Metrics and validation

Use this file to pick a scorer string, a splitter and a check for the result.

## Classification scorers

| Question | Scorer string | Note |
|---|---|---|
| Ranking quality, imbalanced data | `average_precision` | Compare with the prevalence, which is the score of a random model |
| Ranking quality, balanced data | `roc_auc` | Can look good when positives are rare |
| Multiclass ranking | `roc_auc_ovr`, `roc_auc_ovo` | Needs `predict_proba` |
| Mean recall per class | `balanced_accuracy` | Good single number for imbalance |
| Thresholded quality | `f1`, `f1_macro`, `precision`, `recall` | Depends on the threshold |
| Probability quality | `neg_log_loss`, `neg_brier_score` | Use when risks matter |
| Overall agreement | `accuracy` | Use only for balanced classes |

## Regression scorers

| Question | Scorer string |
|---|---|
| Typical error in target units | `neg_mean_absolute_error` |
| Penalty on large errors | `neg_root_mean_squared_error` |
| Variance explained | `r2` |
| Relative error | `neg_mean_absolute_percentage_error` (avoid near zero targets) |

Scikit-learn maximizes scores, so error metrics have the `neg_` prefix. Flip the sign when you report them.

## Splitters

| Splitter | Use |
|---|---|
| `KFold(shuffle=True)` | Independent rows, regression |
| `StratifiedKFold` | Independent rows, classification |
| `GroupKFold` | Rows that share a group must stay together |
| `StratifiedGroupKFold` | Groups and class balance |
| `LeaveOneGroupOut` | Few groups, such as sites |
| `TimeSeriesSplit(gap=...)` | Ordered data. Use `gap` to skip rows near the boundary |
| `RepeatedStratifiedKFold` | Small data, to measure variance |

## Leakage checklist

- Preprocessing, feature selection and resampling run inside the pipeline.
- No column encodes the target or the future (status after the event, total after the period).
- No ID column that maps to the label.
- Duplicates or near duplicates do not cross folds.
- The hyperparameter search does not use the test set.
- The threshold is chosen on validation data only.

## Useful tools

- `cross_val_predict(model, X, y, cv=cv, method="predict_proba")` gives out-of-fold probabilities for threshold tuning and calibration plots.
- `permutation_importance(model, X_test, y_test)` measures importance on held-out data. Impurity importance from trees favors high cardinality features.
- `learning_curve` shows whether more data would help.
- `classification_report` and `ConfusionMatrixDisplay.from_predictions` show per-class errors.
- `TunedThresholdClassifierCV(model, scoring="balanced_accuracy")` tunes the threshold with internal CV.
- `FixedThresholdClassifier(model, threshold=t)` applies a known threshold.
