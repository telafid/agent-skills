---
name: polars
description: Write and review Polars DataFrame code when the user asks for fast Python ETL, lazy queries with scan_csv or scan_parquet, group_by, joins, window functions with over, streaming of data larger than memory, or a migration from pandas to Polars.
---

# Polars: lazy queries and safe pandas migration

Polars is a columnar DataFrame library. It runs expressions in parallel and can optimize a full query plan before it reads data. Most bugs come from three sources: eager code on large files, pandas habits that do not apply, and null handling.

## 1. Check the context first

1. Get the Polars version (`pl.__version__`). APIs changed in 1.x. For example, `groupby` is now `group_by`, `melt` is now `unpivot`, and `count` in group context is now `pl.len()`.
2. Get the size of the input on disk and the memory of the machine. If the input is more than about a quarter of free RAM, use the lazy API.
3. Get the file format. Prefer Parquet. CSV needs explicit types.
4. Find the identifier columns. Keep them as strings when they can have leading zeros (zip codes, sample IDs, product codes).

## 2. Choose lazy or eager

| Situation | Use |
|---|---|
| File on disk, pipeline with filters, joins or aggregations | Lazy: `pl.scan_parquet` or `pl.scan_csv`, then `.collect()` once |
| Small data already in memory, interactive look | Eager: `pl.DataFrame`, `pl.read_*` |
| Result does not fit in memory | Lazy with `sink_parquet` or `sink_csv` |
| Intermediate state is large but the result is small | Lazy with `.collect(engine="streaming")` |

Rules for lazy code:

- Call `.collect()` one time at the end. Do not collect inside a loop or between steps.
- Use `lf.collect_schema()` to read column names and types. Do not use `lf.columns` in a loop, because it can resolve the plan each time.
- Call `lf.explain()` to see the plan. Confirm that the filters and the column selection appear at the scan (predicate and projection pushdown).
- A streaming collect still returns an in-memory DataFrame. If the output is large, sink it to a file.
- Some operations (a full sort, some joins, some pivots) still need much memory in streaming mode. Test on a sample first.

```python
import polars as pl

result = (
    pl.scan_parquet("events/*.parquet")
    .filter(pl.col("country") == "BR", pl.col("ts") >= pl.datetime(2026, 1, 1))
    .group_by("user_id")
    .agg(pl.len().alias("events"), pl.col("amount").sum().alias("total"))
    .sort("total", descending=True)
)
print(result.explain())
df = result.collect()
```

## 3. Write expressions, not Python loops

- Use `pl.col(...)` expressions in `select`, `with_columns`, `filter`, `group_by().agg()` and `over()`.
- Use `pl.when(...).then(...).otherwise(...)` for conditions. Do not use `np.where` or Python `if`.
- Do not use `map_elements` or `apply` with a Python function unless no expression exists. These calls run row by row in one thread.
- Expressions in one `with_columns` call read the same input. A new column cannot use another new column of the same call. Chain a second `with_columns` for that.

## 4. Pandas migration pitfalls

Read [Pandas migration pitfalls](references/pandas-migration.md) when you convert pandas code. The most common traps:

1. **No index.** `set_index`, `loc` and index alignment do not exist. Keep the old index as a normal column. Joins and concatenation never align on an index.
2. **Null is not NaN.** `fill_null`, `drop_nulls` and `is_null` ignore floating NaN values. Pandas `isna` catches both. Call `fill_nan(None)` first if NaN means missing.
3. **Counts differ.** `pl.len()` counts rows. `pl.col(x).count()` excludes nulls. `n_unique()` counts null as a value.
4. **Standard deviation.** Polars `std` uses `ddof=1`, like pandas. NumPy uses `ddof=0`. State `ddof` when results must match.
5. **Joins with null keys.** By default, null keys do not match. Pandas `merge` matches NaN keys. Use `nulls_equal=True` (older versions: `join_nulls=True`) only when this is correct.
6. **Join cardinality.** Pass `validate="m:1"` or `validate="1:1"` to catch duplicate keys that multiply rows.
7. **Order.** `group_by` does not keep input order. Pass `maintain_order=True` or sort the result.
8. **Types.** CSV inference reads a sample. Pass `schema_overrides` for IDs, dates and columns with late values.
9. **Chained assignment.** `df["col"] = ...` does not work. Use `with_columns`.

## 5. Time series and windows

- Sort by entity and time before `shift`, `rolling_*`, `cum_*` or `join_asof`.
- Use `over("entity")` for per-group lags so that values do not leak across entities.
- For `join_asof`, set `by` for the entity and a `tolerance` in real time units.
- Keep time zones explicit with `dt.replace_time_zone` or `dt.convert_time_zone`.

## 6. Verify the result

1. Compare row counts before and after each join and filter. Explain each change.
2. Count nulls and NaN per column before you fill or drop.
3. For a migration, run the pandas and Polars versions on the same small fixture. Compare with `polars.testing.assert_frame_equal`, after you sort by a stable key.
4. For streaming code, compare the streaming result with the in-memory result on a fixture.
5. Report the dtypes of the output columns.

For I/O options, cloud paths and data types, read [I/O and types](references/io-and-types.md).
