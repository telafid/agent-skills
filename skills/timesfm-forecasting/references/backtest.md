# Backtest procedure for TimesFM

Use this loop before you report a TimesFM forecast as useful.

## Rolling-origin loop

```python
import numpy as np

def seasonal_naive(history, h, m):
    reps = int(np.ceil(h / m))
    return np.tile(history[-m:], reps)[:h]

def backtest(model, y, origins, h, m):
    rows = []
    for origin in origins:
        hist = y[:origin].astype(np.float32)
        actual = y[origin:origin + h]
        point, q = model.forecast(horizon=h, inputs=[hist])
        base = seasonal_naive(hist, h, m)
        last = np.full(h, hist[-1])
        rows.append({
            "origin": origin,
            "err_tfm": np.abs(point[0] - actual),
            "err_snaive": np.abs(base - actual),
            "err_last": np.abs(last - actual),
            "inside80": (actual >= q[0, :, 1]) & (actual <= q[0, :, 9]),
            "width80": q[0, :, 9] - q[0, :, 1],
        })
    return rows
```

- `m` is the season length in steps, for example 7 for daily data with a weekly cycle, 12 for monthly data.
- Space the origins by at least the horizon when you want origins that do not share test points. Overlapping origins are fine for an average, but they are not independent.
- Fill missing values in `hist` with a rule that uses `hist` only.
- Batch several series or origins in one `forecast` call to save time, but keep the order of the outputs.

## Metrics

- MAE per horizon step: stack `err_*` arrays with shape `(n_origins, h)` and take the mean over axis 0.
- MASE: divide MAE by the in-sample seasonal naive MAE of each history.
- Coverage per horizon step: mean of `inside80` over origins. Compare with 0.80.
- Width: mean of `width80`. A model with good coverage and very wide bands is not useful.

## Report table

| Horizon | MAE TimesFM | MAE seasonal naive | MAE last value | Coverage 80% | Mean width |
|---|---|---|---|---|---|

Add the number of origins, the first and last origin date and the series count.

## Interpret

- If TimesFM does not beat the seasonal naive forecast, say so. Do not hide it in an average over many series.
- Report the result per series group when the series differ (new products, intermittent demand, very short history).
- For intermittent series with many zeros, MAE favors a forecast of zero. Add a metric that matches the business question.
- Pretraining data can include public benchmark series. A good score on a public benchmark is weaker evidence than a score on private data.
