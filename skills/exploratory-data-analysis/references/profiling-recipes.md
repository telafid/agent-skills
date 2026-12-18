# Profiling recipes

Short templates. Adapt column names. Run them on the masked copy of the data.

## Mask identifiers first

```python
import hashlib
import os

import pandas as pd

SALT = os.environ["EDA_SALT"]  # a secret value, not stored with the report
direct_ids = ["name", "email", "phone"]
key = "customer_id"

df = pd.read_csv("data.csv", dtype={key: str})
df[key] = df[key].map(lambda v: hashlib.sha256((SALT + v).encode()).hexdigest()[:12])
df = df.drop(columns=direct_ids)
```

## Overview with pandas

```python
summary = pd.DataFrame({
    "dtype": df.dtypes.astype(str),
    "missing": df.isna().sum(),
    "missing_share": df.isna().mean().round(4),
    "unique": df.nunique(dropna=False),
})
print(df.shape, df.duplicated().sum(), df[key].duplicated().sum())
print(summary.sort_values("missing_share", ascending=False))
print(df.describe(percentiles=[0.01, 0.25, 0.5, 0.75, 0.99]).T)
```

## Coded missing values

```python
suspects = ["", "NA", "N/A", "null", "unknown", "-1", "999", "9999"]
for col in df.columns:
    hits = df[col].astype(str).str.strip().isin(suspects).sum()
    if hits:
        print(col, hits)
```

## Overview with Polars

```python
import polars as pl

lf = pl.scan_parquet("data.parquet")
schema = lf.collect_schema()
nulls = lf.select(pl.all().null_count()).collect()
stats = lf.describe()
```

## Outliers with a robust z-score

```python
import numpy as np

x = df["amount"].dropna()
med = x.median()
mad = (x - med).abs().median()
robust_z = 0.6745 * (x - med) / mad if mad > 0 else x * 0
print((robust_z.abs() > 3.5).sum(), "rows flagged")
print("mean with all:", x.mean(), "mean without flagged:", x[robust_z.abs() <= 3.5].mean())
```

## Small group suppression

```python
counts = df.groupby("region").agg(n=("target", "size"), rate=("target", "mean"))
counts.loc[counts["n"] < 10, "rate"] = np.nan  # do not show rates of tiny groups
```

## Split overlap and time order

```python
train, test = df[df.split == "train"], df[df.split == "test"]
overlap = set(train[key]) & set(test[key])
print(len(overlap), "entities in both splits")
print(train["event_time"].max(), test["event_time"].min())
```

## Single-feature leakage screen

```python
from sklearn.metrics import roc_auc_score

for col in df.select_dtypes("number").columns.drop("target"):
    s = df[[col, "target"]].dropna()
    if s["target"].nunique() == 2:
        auc = roc_auc_score(s["target"], s[col])
        if max(auc, 1 - auc) > 0.95:
            print("check for leakage:", col, round(auc, 3))
```
