---
name: vaex
description: Write Vaex code when the user asks to explore or aggregate a tabular dataset larger than RAM on one machine, convert a large CSV to HDF5 or Arrow for memory mapping, add virtual columns, compute binned statistics or heatmaps over billions of rows, or prepare out-of-core features with vaex-ml.
---

# Vaex: out-of-core tables on one machine

Vaex opens memory-mapped HDF5 and Arrow files and streams over them in chunks. Expressions and virtual columns cost almost no memory. Reductions, binned statistics and filtered views run without a full copy. Not every operation is out of core, so plan memory per operation.

## 1. Check fit and versions

1. Check the Python version. vaex-core 4.19 supports Python 3.9 to 3.12 and pandas below 3. Use a separate virtual environment when the project uses newer versions.
2. Install only what you need: `vaex-core`, `vaex-hdf5`, and `vaex-viz` or `vaex-ml` if required.
3. Consider alternatives. Polars lazy with streaming or DuckDB are better maintained and handle joins and sorts well. Choose Vaex when the work is many repeated aggregations, histograms or heatmaps on one large local file.

## 2. Convert the source one time

Memory mapping works only for uncompressed columnar files (Vaex HDF5, Arrow IPC file). CSV and Parquet must be parsed or decoded on each pass.

```python
import vaex

# Convert a large CSV in chunks. This writes parts and one combined file.
df = vaex.from_csv("big.csv", convert="big.hdf5", chunk_size=5_000_000,
                   dtype={"customer_id": str})
df = vaex.open("big.hdf5")  # later sessions: instant open, memory mapped
```

- Give `dtype` for ID columns and late-appearing values. The reader infers types from the first chunk.
- Budget disk for the parts and the final file.
- Do not export to an existing path that holds source data. Write a new file, reopen it, and compare counts.

## 3. Work with expressions and filters

- `df["ratio"] = df.a / df.b` makes a virtual column. No array is stored.
- `sub = df[df.x > 0]` makes a filtered view. No copy is made.
- `df.x.mean()` runs now. It is a reduction, not a lazy expression.
- Batch several statistics in one pass with `delay=True`:

```python
mean = df.amount.mean(delay=True)
n = df.count(delay=True)
df.execute()
print(mean.get(), n.get())
```

- For grouped statistics, use explicit aggregators:

```python
summary = df.groupby("region", agg={"rows": vaex.agg.count(),
                                     "total": vaex.agg.sum("amount")})
```

- For approximate percentiles, use `df.percentile_approx("x", percentage=50)`.
- For binned statistics, use `df.count(binby=[df.x, df.y], limits=..., shape=...)`. State limits and shape. A count grid and a mean grid answer different questions.

## 4. Know what loads into memory

These operations can allocate full arrays or large structures. Check RAM before you call them:

| Operation | Risk |
|---|---|
| `.values`, `.to_numpy()`, `.to_pandas_df()` without `chunk_size` | Full column copy |
| `.materialize()` | Full copy of virtual columns |
| `sort`, `join`, `unique` and `groupby` with many groups | Index arrays and hash maps that grow with rows or cardinality |
| scikit-learn `Predictor.fit` | Full feature matrix |

Use `df.to_pandas_df(chunk_size=...)` as an iterator to stream to other tools. Do not collect all chunks into a list.

## 5. Machine learning steps

- Fit scalers and encoders (`vaex.ml.StandardScaler`, `vaex.ml.LabelEncoder` and others) on the training split only. Then call `transform` on test data.
- Transfer state with `df.state_get()` and `df_test.state_set(state)`. Load state files only from trusted sources, because they can carry serialized objects.

## 6. Verify

1. Compare row counts and key statistics against a small independent check (for example, Polars or pandas on a sample).
2. After a join, check the row count. Vaex `join` defaults to `how="left"`. Duplicate right keys multiply rows.
3. Count missing values with `df.x.countmissing()` and `df.x.countnan()` before you filter.
4. Reopen each exported file and compare schema and counts.

For the I/O details and the memory table, read [I/O and memory](references/io-and-memory.md).
