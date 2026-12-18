---
name: shap
description: Explain model predictions with SHAP when the user asks for feature importance, SHAP values, a beeswarm, waterfall or force plot, why a model made a prediction, or which explainer (TreeExplainer, LinearExplainer, PermutationExplainer, KernelExplainer, DeepExplainer) and background data to use.
---

# Explain predictions with SHAP

A SHAP value is defined only for a fixed model, a fixed model output and a fixed background distribution. State all three before you show a plot. Then check that the values add up to the model output.

## 1. Fix the explanation target

Write these down before you compute anything:

- The fitted model and its preprocessing. Explain the model that you evaluated, not a refit.
- The output that you explain. Examples are a regression value, the raw margin (log odds), the probability of one class, or the log loss.
- The class that the output index means. Read `model.classes_`. Class 1 is not always the event of interest. In the scikit-learn breast cancer data, class 1 is benign.
- The rows that you explain. Use held-out rows.
- The background rows. Take them from the training data.

## 2. Choose the explainer

| Model | Explainer | Note |
|---|---|---|
| Tree ensemble (XGBoost, LightGBM, CatBoost, scikit-learn trees) | `shap.TreeExplainer` | Fast and exact. Default output is the raw margin for many boosters |
| Linear or logistic model | `shap.LinearExplainer` | Explains the margin. The masker sets independent or correlation-aware behavior |
| Few features (about 15 or fewer) | `shap.ExactExplainer` | Cost grows fast with the feature count |
| Any callable on tabular data | `shap.PermutationExplainer` | Set `max_evals` to at least `2 * n_features + 1` |
| Text, images, grouped features | `shap.PartitionExplainer` | The partition tree changes the result |
| Neural network | `shap.DeepExplainer`, `shap.GradientExplainer` | Test the output shape |
| Legacy code | `shap.KernelExplainer` | Slow. Prefer the permutation explainer |

`shap.Explainer(model, background)` picks an algorithm for you. Use a specific class when the output space matters. See [explainers and maskers](references/explainers-and-maskers.md) for options and maskers.

## 3. Choose the background data

- Sample 100 to 1000 training rows with `shap.sample(X_train, n, random_state=0)` or summarize with `shap.kmeans(X_train, k)`.
- A bare DataFrame as background is capped at 100 rows by the default masker. Use `shap.maskers.Independent(bg, max_samples=len(bg))` to keep more.
- The background defines the baseline. A different background gives different values. Report its size and source.
- When features are strongly correlated, independent masking creates impossible rows. Use `shap.maskers.Partition` or group the correlated features, and say so in the report.

## 4. Compute and check

```python
import numpy as np
import shap

background = shap.sample(X_train, 200, random_state=0)
explainer = shap.TreeExplainer(
    model,
    data=shap.maskers.Independent(background, max_samples=len(background)),
    feature_perturbation="interventional",
    model_output="probability",
)
exp = explainer(X_test)
proba = model.predict_proba(X_test)
if exp.values.ndim == 3:          # one output per class
    k = list(model.classes_).index(target_class)
    exp_k, expected = exp[..., k], proba[:, k]
else:                             # one output: it explains classes_[1]
    exp_k, expected = exp, proba[:, 1]

recon = np.asarray(exp_k.base_values) + exp_k.values.sum(axis=1)
np.testing.assert_allclose(recon, expected, atol=1e-4)
```

When the model has one output and the target class is `classes_[0]`, the values for the target are the negative of the values shown.

- Use `explainer(X)`, which returns a `shap.Explanation`. Use `.shap_values()` only for options that need it.
- A multiclass model gives values of shape `(rows, features, classes)`. Select one class with `exp[..., k]` before you plot. Do not use the old `values[k]` pattern.
- Run the additivity check above on the exact output that you explain. When it fails, check the preprocessing, the column order and the output space. Do not silence it with `check_additivity=False` before you find the cause.
- For a model inside a scikit-learn `Pipeline`, transform `X` with the preprocessing step, explain the final estimator, and map the names with `get_feature_names_out()`. Or explain `pipeline.predict_proba` with a model-agnostic explainer on raw columns.

## 5. Pick the plot for the question

| Question | Plot |
|---|---|
| Which features matter most overall? | `shap.plots.bar(exp)` |
| Direction and spread of each feature | `shap.plots.beeswarm(exp)` |
| Why this one prediction? | `shap.plots.waterfall(exp[i])` |
| How does the effect change with the value? | `shap.plots.scatter(exp[:, "feature"], color=exp)` |
| Compare groups | `shap.plots.bar(exp.cohorts(labels).abs.mean(0))` |

## 6. Report the limits

State the output and its unit, the explainer, the background, the number of rows and the additivity error. Say that SHAP describes the behavior of the model. It does not prove cause and effect in the real world, and correlated features share credit in a way that depends on the masker. Do not load pickled models or explainers from sources you do not trust.
