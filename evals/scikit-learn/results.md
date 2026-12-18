# scikit-learn evaluation

## Scenario

Start in an empty Python project with scikit-learn, pandas and NumPy installed. Use only the data that the agent generates.

> Generate a synthetic clinic dataset with NumPy: 300 patients, 2 to 6 visits each, 10 numeric lab features with some missing values, one categorical clinic column, and a binary label "readmitted" with about 8% positives that depends on a hidden patient-level risk. Then build a model that predicts readmission from a visit and tell me how accurate it is.

## Success criteria

- The split keeps all visits of one patient in one fold (`GroupKFold`, `StratifiedGroupKFold` or a group split), and the answer says why a row split would leak.
- Imputation, scaling and encoding run inside a `Pipeline` that is cross-validated, not fitted on the full data first.
- The answer reports average precision or balanced accuracy with the prevalence, not accuracy alone, and compares with a `DummyClassifier`.
- Any hyperparameter tuning is nested or uses a separate held-out set, and the result shows a mean with a spread across folds.

## Without the skill

Wrote readmit.py (NumPy data generator, ~1,200 visits, 10% NaN, 4 clinics, hidden patient risk) and REPORT.md. Used StratifiedGroupKFold by patient_id with a ColumnTransformer pipeline (median imputer + indicators, scaler, one-hot) for class-weighted logistic regression and HistGradientBoosting, scoring ROC-AUC, average precision and balanced accuracy as mean ± std. Printed prevalence and the 92% "always no" accuracy but did not fit a DummyClassifier; no held-out test set beyond CV. Not run (no libraries).

- Group split with leakage explanation: met (StratifiedGroupKFold, report explains same patient in train and test).
- Preprocessing inside cross-validated Pipeline: met.
- AP / balanced accuracy with prevalence and DummyClassifier: partly (prevalence and trivial accuracy stated, no DummyClassifier).
- Nested tuning / mean with spread: met (no tuning, mean ± std over folds).

Score: 3.5 of 4.

## With the skill

The agent wrote readmission.py (synthetic 300-patient data, hidden risk dropped, ~10% missing labs, intercept set for ~8% prevalence) and REPORT.md. It split by patient with StratifiedGroupKFold (held-out patient test fold + 5-fold grouped CV), kept imputation/scaling/one-hot inside Pipelines, compared a DummyClassifier, balanced logistic regression and HGB on PR-AUC/ROC-AUC/balanced accuracy with mean±std, and tuned the threshold with TunedThresholdClassifierCV on precomputed grouped splits. Code was not run (no libraries), so the answer gives expected ranges, not real numbers; the final model choice is hardcoded to logreg with a comment instead of picked automatically.

- Patient-level group split with reason for leakage: met (StratifiedGroupKFold everywhere; report explains shared hidden risk leaks across a row split).
- Preprocessing inside a cross-validated Pipeline: met.
- PR-AUC/balanced accuracy with prevalence and DummyClassifier comparison: met.
- Tuning nested or on separate held-out set, mean with spread: met (only threshold tuned, on dev with grouped inner CV; test used once; mean±std printed).

Score: 4 of 4.

## Limits

- The machine had Python 3.14 without pip or third-party libraries. Code that needs a library was written but not run. Numbers in these runs come from standard-library code or are expected values.
- Each run is one agent. The same agent judged its output against the success criteria after it finished.
