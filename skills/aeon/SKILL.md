---
name: aeon
description: Use aeon for time series machine learning when the user asks to forecast a series, classify or regress on time series, cluster sequences, detect anomalies or change points, search for motifs, compute DTW distances or extract ROCKET or catch22 features.
---

# Time series machine learning with aeon

aeon gives scikit-learn style estimators for time series. The library is easy to call. The common failures are a wrong data shape, a split that leaks the future and a model that does not beat a naive baseline.

## Check first

1. Identify the task:
   - **Forecasting.** One or more series. Predict future values of the same series.
   - **Collection tasks.** Many separate series (cases), each with a label or target. Classification, regression, clustering.
   - **Series tasks.** One long series. Anomaly detection, segmentation, similarity search.
2. Check the shape. Collections use `(n_cases, n_channels, n_timepoints)`. A single series uses a 1D array or `(n_channels, n_timepoints)`. A 2D collection input of shape `(n_cases, n_timepoints)` is univariate.
3. Check the time index. Sort it. Find duplicate stamps, gaps and changes of frequency. Do not drop missing rows from a series, because that changes the spacing.
4. Check the estimator tags for missing values, unequal length and multivariate support before you pass such data.
5. Pin the version. Forecasting, anomaly detection, segmentation and similarity search are experimental modules, and their API can change in minor releases.

## Split without leakage

- **Forecasting.** Split by time. Use a rolling origin: fit on data up to the origin, forecast `h` steps, move the origin forward, repeat. Never shuffle.
- **Windows cut from one long series.** Adjacent windows overlap and share points. Split by time, and leave a gap of at least one window length between train and test.
- **Repeated measurements.** Split by subject, patient or device. Use `GroupKFold` with the group ID. Cases from one subject must not appear in both train and test.
- **Benchmark archives (UCR, UEA).** Use the provided train and test split.
- Fit every scaler, imputer and feature transform on the training part only. Then apply it to the test part. Per-series z-normalization (`Normalizer`) uses each series alone, so it does not leak. Global scaling does.
- Tune hyperparameters inside the training data, with an inner time-ordered or grouped split.

## Always run a baseline

| Task | Baseline |
|---|---|
| Forecasting | `NaiveForecaster(strategy="last")` and, for seasonal data, `strategy="seasonal_last"` with `seasonal_period` |
| Classification | 1-NN with Euclidean distance, and the majority class |
| Regression | Mean of the training target, and 1-NN Euclidean |
| Anomaly detection | A rolling z-score threshold |

Report the model only next to its baseline. If the model does not beat the seasonal naive forecast, say so.

## Forecasting API semantics

- `predict(y)` returns **one** value, `horizon` steps after the end of `y`. It does not return a path.
- Use `iterative_forecast(y, prediction_horizon)` to get a path from a one-step model. It fits the model internally.
- Use `direct_forecast(y, prediction_horizon)` with an estimator that supports a horizon, such as `RegressionForecaster`. It fits one model per step.
- `ARIMA` takes `p`, `d`, `q`, not `order=`.
- Exogenous variables must be known at the forecast origin. A value that you observe later is leakage in a backtest.

```python
import numpy as np
from aeon.forecasting import NaiveForecaster
from aeon.forecasting.stats import AutoETS

y = np.asarray(series, dtype=float)
path_ets = AutoETS().iterative_forecast(y[:-12], 12)
path_snaive = NaiveForecaster(strategy="seasonal_last", seasonal_period=12).iterative_forecast(y[:-12], 12)
```

One holdout is weak evidence. Read [Forecast evaluation](references/forecast-evaluation.md) for the rolling-origin loop, MASE and per-horizon reporting.

## Collection tasks

1. Start with `MiniRocketClassifier` or `MiniRocketRegressor`. They are fast and strong.
2. For small data, use `KNeighborsTimeSeriesClassifier(distance="dtw", distance_params={"window": 0.1})`. Set a DTW window. A full window is slow and can over-warp.
3. Use `HIVECOTEV2` or `InceptionTimeClassifier` only when you have the compute time and the data size.
4. For interpretation, use `Catch22Classifier` or `ShapeletTransformClassifier`.
5. Use a `Pipeline` so that transforms fit inside each training fold.

Read [Estimator catalog](references/estimator-catalog.md) for the import paths per task.

## Series tasks

- Anomaly detection: `STOMP(window_size=w)` and other detectors give a score per point. Select the threshold on labeled or past data, not on the test period. Report the window size.
- Segmentation: `ClaSPSegmenter` returns change points. Compare with known events when you have them.
- Similarity search: `MASS` finds the nearest subsequences. Exclude trivial matches next to the query.

## Verify

1. Print the shapes and the date range of train and test for each fold. Check that every test time is after every train time.
2. Report error per horizon step, not only the mean.
3. Report the variance across folds or seeds.
4. Re-run with a different seed for stochastic estimators such as ROCKET.
