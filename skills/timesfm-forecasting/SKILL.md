---
name: timesfm-forecasting
description: Forecast time series with Google TimesFM when the user asks for zero-shot forecasting, a pretrained foundation model forecast, quantile or prediction intervals, a TimesFM backtest, or TimesFM with covariates (XReg) on CSV or pandas data.
---

# Forecast with TimesFM

TimesFM is a pretrained forecasting model. It needs no training on the user's series. "Zero-shot" does not mean "accurate on this data". Always backtest it against a naive baseline before you trust it.

## Check first

1. Get the cadence (daily, weekly, monthly), the unit, the forecast origin and the horizon in steps.
2. Select the checkpoint and read its license:
   - **TimesFM 2.5, 200M parameters.** Apache 2.0 weights. Use it by default. Class `timesfm.TimesFM_2p5_200M_torch`.
   - **TimesFM 3.0.** Different API (`timesfm3`), multivariate targets, past-only covariates. The downloaded weights are for non-commercial, non-production use. Ask the user before you use them.
3. Check resources before the download. The 2.5 checkpoint is about 0.8 GB on disk. Check free disk space on the Hugging Face cache volume and free RAM. Start with batch size 1 and measure peak memory.

```python
import shutil, os
cache = os.environ.get("HF_HUB_CACHE") or os.path.expanduser("~/.cache/huggingface/hub")
os.makedirs(cache, exist_ok=True)
print("free GB:", shutil.disk_usage(cache).free / 1e9)
```

4. Pin the package (`timesfm[torch]==<version>`) and record the checkpoint revision hash. Load with `revision=...`.

## Prepare the input

TimesFM sees positions, not timestamps. A wrong grid gives a wrong forecast without an error.

1. Sort by time. Reject duplicate stamps.
2. Rebuild the full regular grid for the cadence. Keep missing positions as `NaN`. Do not call `dropna()`, because that removes steps and shifts the season.
3. Decide a missing-value rule. Interpolate only inside each history, and never across the forecast origin.
4. For long-format data, group by series ID, check each grid, and keep a parallel list of IDs in the same order as the inputs.
5. Pass a list of 1D `float32` arrays, one per series. Pass a new list (`list(histories)`), because `forecast` can append padding series to the list.

## Forecast

```python
import numpy as np
import timesfm

model = timesfm.TimesFM_2p5_200M_torch.from_pretrained(
    "google/timesfm-2.5-200m-pytorch", revision=REVISION, torch_compile=False)
model.compile(timesfm.ForecastConfig(
    max_context=512, max_horizon=128, per_core_batch_size=1,
    normalize_inputs=True, use_continuous_quantile_head=True,
    force_flip_invariance=True, infer_is_positive=False,
    fix_quantile_crossing=True))
point, q = model.forecast(horizon=28, inputs=list(histories))
```

- Call `compile` with explicit positive values. Zero does not mean "maximum".
- `infer_is_positive` is `True` by default and clips the forecast at zero when the history is non-negative. Keep it only when the quantity can never be negative (counts, sales). Set it to `False` for signed data such as anomalies, returns or residuals.
- `point` has shape `(n_series, horizon)`. `q` has shape `(n_series, horizon, 10)`. Index 0 is the mean. Indexes 1 to 9 are the deciles 10% to 90%. `point` equals `q[..., 5]`.
- `q[..., 1]` to `q[..., 9]` is a nominal **80%** interval. `q[..., 2]` to `q[..., 8]` is a nominal **60%** interval. Do not call them 90% and 80%.
- Check the output: finite values, the expected shapes, and deciles `q[..., 1:]` that do not decrease along the last axis. Leave index 0 (the mean) out of that check.

## Covariates

- Use `forecast_with_covariates` only with `return_backcast=True` in the compile config.
- Each dynamic covariate needs values for the context **and** the horizon. The future values must be known at the origin: a planned price, a holiday calendar, a weather forecast issued at the origin. The weather observed later is leakage in a backtest.
- Static covariates have one value per series.
- The method returns a list of point arrays and a list of quantile arrays.
- XReg needs JAX and scikit-learn in addition to PyTorch.

Read [API and covariates](references/api-and-covariates.md) for the full call and the argument contract.

## Backtest before you report

1. Select several forecast origins in the past (rolling origin). For each origin, cut the history at the origin, forecast `h` steps and compare with the actual values.
2. Run a seasonal naive baseline (the value one season ago) and a last-value baseline on the same origins.
3. Do all preprocessing per origin, with the history only.
4. Report MAE or MASE per horizon step, for TimesFM and the baselines.
5. Report interval coverage (the share of actuals inside the 80% band) and the mean band width, per horizon. Call the intervals "nominal" until the coverage is near 80%.

Read [Backtest procedure](references/backtest.md) for the loop and the metrics code.

## Report

Give the checkpoint and revision, the package version, the cadence, the origin, the horizon, the missing-value rule, the covariates and when each is known, the backtest table against the baselines and the interval coverage. Export the forecast with its origin and configuration.

Do not present TimesFM quantile exceedances as anomaly probabilities. An 80% interval leaves out about 20% of normal points.
