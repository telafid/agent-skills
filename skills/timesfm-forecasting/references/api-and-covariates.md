# TimesFM 2.5 API and covariates

This file describes the TimesFM 2.5 PyTorch wrapper in the `timesfm` package 3.x. The `timesfm3` namespace for checkpoint 3.0 is a different API.

## Install

```bash
uv venv .venv-timesfm
uv pip install --python .venv-timesfm/bin/python "timesfm[torch]==3.0.2" numpy pandas
# For XReg covariates on CPU:
uv pip install --python .venv-timesfm/bin/python jax scikit-learn
```

The package has no reliable `timesfm.__version__`. Use `importlib.metadata.version("timesfm")`.

## Loader

`TimesFM_2p5_200M_torch.from_pretrained(repo_id, revision=..., cache_dir=None, local_files_only=False, torch_compile=False)`

- The loader uses `cuda:0` when CUDA is present. Otherwise it uses the CPU. It does not use Apple MPS.
- The wrapper is not an `nn.Module`. Do not call `model.to(device)`.
- Use `local_files_only=True` to load offline from a filled cache.
- `torch_compile=False` avoids a long compile step on the first smoke run.

## Compile

`model.compile(timesfm.ForecastConfig(...))` is required before `forecast`.

| Field | Meaning |
|---|---|
| `max_context` | History length that the model uses. Rounded up to a multiple of 32 |
| `max_horizon` | Longest horizon. Rounded up to a multiple of 128 |
| `per_core_batch_size` | Series per batch on each device |
| `normalize_inputs` | Scale each series before the model |
| `use_continuous_quantile_head` | Better quantiles for horizons up to 1,024 |
| `force_flip_invariance` | Average the forecast of the series and its negative |
| `infer_is_positive` | Default `True`. Clips the forecast at zero when the history is non-negative. Set `False` for signed quantities |
| `fix_quantile_crossing` | Sort the quantiles |
| `return_backcast` | Required for covariates. With plain `forecast`, it puts a backcast before the forecast. Slice the last `H` steps |

The rounded context plus the rounded horizon must not exceed 16,384.

## Forecast output

`point, q = model.forecast(horizon=H, inputs=list_of_arrays)`

| Output | Shape | Content |
|---|---|---|
| `point` | `(B, H)` | Median forecast, equal to `q[..., 5]` |
| `q` | `(B, H, 10)` | Index 0 is the mean. Indexes 1 to 9 are the 10% to 90% deciles |

The model removes leading `NaN` values and fills other `NaN` values by linear interpolation. Do not depend on this. Validate and fill the data yourself, inside each history only.

## Covariates (XReg)

```python
model.compile(timesfm.ForecastConfig(
    max_context=512, max_horizon=128, per_core_batch_size=1,
    normalize_inputs=True, use_continuous_quantile_head=True,
    infer_is_positive=False, fix_quantile_crossing=True,
    return_backcast=True))

point_list, quantile_list = model.forecast_with_covariates(
    inputs=list(histories),
    dynamic_numerical_covariates={"price": price_arrays},
    dynamic_categorical_covariates={"holiday": holiday_arrays},
    static_numerical_covariates={"store_area": areas},
    static_categorical_covariates={"region": regions},
    xreg_mode="xreg + timesfm",
    ridge=1.0,
    force_on_cpu=True,
)
```

| Argument | Contract |
|---|---|
| `inputs` | One target history per series |
| `dynamic_*_covariates` | Name to list of arrays. Array `i` has length `len(inputs[i]) + H` |
| `static_*_covariates` | Name to list with one value per series |
| `xreg_mode` | `"xreg + timesfm"` fits a linear regression first and forecasts the residuals. `"timesfm + xreg"` forecasts first and regresses the residuals. The second mode needs more than 32 history points |
| `ridge` | Regularization of the linear regression |

- The horizon comes from the length of the dynamic covariates minus the context length. All covariates must agree.
- The return value is a list of point arrays and a list of quantile arrays of shape `(H, 10)`.
- The bands do not include the uncertainty of the future covariate values.

## Timing rule for covariates

A covariate value at time `t` is valid in a backtest only if it was known at the forecast origin. Valid: a promotion calendar, a price list, holidays, a weather forecast issued at the origin. Not valid: weather observed later, actual foot traffic, the target of another series observed later.
