# Explainers and maskers

## TreeExplainer options

| Option | Values | Effect |
|---|---|---|
| `feature_perturbation` | `"interventional"`, `"tree_path_dependent"`, `"auto"` | Interventional uses the background data. Path dependent uses the training cover in the trees and needs no background |
| `model_output` | `"raw"`, `"probability"`, `"log_loss"` | Probability and log loss need interventional masking and background data |
| `approximate` | Pass to `explainer(X, approximate=True)` | Faster, lower fidelity. Do not pass it to the constructor |

Default outputs differ by library. XGBoost and LightGBM classifiers give log odds by default. A scikit-learn random forest gives one output per class in probability units. Check `explainer.expected_value` and compare it with the mean model output on the background.

Interaction values: `explainer.shap_interaction_values(X)` works for tree models with path dependent perturbation. The cost grows with the square of the feature count.

## Model-agnostic explainers

```python
masker = shap.maskers.Independent(background, max_samples=200)
explainer = shap.Explainer(model.predict_proba, masker, algorithm="permutation",
                           output_names=[str(c) for c in model.classes_], seed=0)
exp = explainer(X_eval, max_evals=2 * X_eval.shape[1] + 1)
```

- Pass the exact function whose output you explain, for example `predict_proba` or `decision_function`.
- More `max_evals` gives more stable values. Run two seeds and compare the top features.
- Explain a sample of rows (100 to 1000) when the model is slow. Record how you chose the sample.

## Maskers

| Masker | Use |
|---|---|
| `shap.maskers.Independent(data, max_samples=...)` | Tabular data, features treated as independent |
| `shap.maskers.Partition(data, clustering="correlation")` | Tabular data with correlated features. Groups features by a hierarchical clustering |
| `shap.maskers.Text(tokenizer)` | Text. Masks tokens |
| `shap.maskers.Image("inpaint_telea", shape)` or `"blur(16,16)"` | Images. Masks pixel regions |

## Grouped features

After one-hot encoding, one original feature becomes many columns. Sum the SHAP values of these columns to get one value per original feature. The additivity check still holds after the sum.

## Text models

```python
explainer = shap.Explainer(pipe, shap.maskers.Text(pipe.tokenizer))
exp = explainer(["The service was slow but the food was great."])
shap.plots.text(exp[0, :, "POSITIVE"])
```

Here `pipe` is a Transformers text classification pipeline with `top_k=None`.

## Troubleshooting order

1. Check the SHAP version and the model library version.
2. Check that the explained rows have the same columns, order and dtypes as the training rows.
3. Check the output space with a direct call to the model on two rows.
4. Check the output index and the class label.
5. Check the background size and source.
6. Only then change explainer options.
