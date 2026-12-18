# Forecast evaluation with a rolling origin

Use this procedure for every forecasting comparison in aeon.

## Rolling-origin loop

```python
import numpy as np
from aeon.forecasting import NaiveForecaster
from aeon.forecasting.stats import ARIMA, AutoETS

def rolling_origin(y, make_model, horizon, first_origin, step=1):
    """Return absolute errors with shape (n_origins, horizon)."""
    errors = []
    for origin in range(first_origin, len(y) - horizon + 1, step):
        history = y[:origin]
        path = np.asarray(make_model().iterative_forecast(history, horizon))
        errors.append(np.abs(path - y[origin:origin + horizon]))
    return np.array(errors)

models = {
    "naive": lambda: NaiveForecaster(strategy="last"),
    "seasonal_naive": lambda: NaiveForecaster(strategy="seasonal_last", seasonal_period=12),
    "ets": lambda: AutoETS(),
    "arima": lambda: ARIMA(p=1, d=1, q=1),
}
results = {name: rolling_origin(y, make, horizon=12, first_origin=72, step=3)
           for name, make in models.items()}
```

Rules:

- Create a new model for each origin. Do not reuse a fitted model across origins.
- Give the model only `y[:origin]`. Do not pass the test values as history.
- Fit every transform (log, differencing choice, scaling, imputation) inside the loop on `history` only.
- Select the first origin so that the first history holds at least two or three seasonal cycles.
- Use the same origins, horizons and inputs for every model, including the baselines.

## Metrics

- MAE and RMSE are in the unit of the series. Use them for one series.
- MASE scales the error by the in-sample error of the seasonal naive forecast on the training part. Use it to compare across series. MASE below 1 means the model beats the in-sample seasonal naive error.
- Do not use MAPE when the series has zeros or values near zero.

```python
def mase_scale(history, m):
    return np.mean(np.abs(history[m:] - history[:-m]))
```

Compute the scale for each origin from that origin's history only.

## Report

- A table with one row per model and one column per horizon step (or per group of steps).
- The mean and the spread across origins.
- The number of origins and the step between them.
- The baseline rows next to the model rows.
- For a model selection claim, the difference to the best baseline per origin, with its spread. A small mean difference with a large spread is not a win.

## Pitfalls

- A random `train_test_split` on lagged features puts future points in the training set.
- Cross-validation with `KFold` on a series has the same problem. Use `TimeSeriesSplit` from scikit-learn or the loop above.
- Selecting the model on the same origins that you report gives an optimistic score. Keep the last origins as a final test.
- `predict` on a model with `horizon=12` returns only the twelfth step. If you compare it with a 12-value test window, the result is wrong.
