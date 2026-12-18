# Pandas migration pitfalls

Use this table to translate pandas code. Then check the semantic notes below. A line by line translation that runs is not proof that the result is the same.

## Operation map

| Pandas | Polars |
|---|---|
| `df["a"]` (column as Series) | `df["a"]` or `df.get_column("a")` |
| `df[["a", "b"]]` | `df.select("a", "b")` |
| `df[df.a > 1]` | `df.filter(pl.col("a") > 1)` |
| `df.query("a > 1 and b == 'x'")` | `df.filter(pl.col("a") > 1, pl.col("b") == "x")` |
| `df["c"] = df.a * 2` | `df = df.with_columns(c=pl.col("a") * 2)` |
| `df.assign(c=lambda d: d.a * 2)` | `df.with_columns(c=pl.col("a") * 2)` |
| `np.where(cond, x, y)` | `pl.when(cond).then(x).otherwise(y)` |
| `df.groupby("k")["v"].mean()` | `df.group_by("k").agg(pl.col("v").mean())` |
| `df.groupby("k").size()` | `df.group_by("k").agg(pl.len())` |
| `df.groupby("k")["v"].transform("mean")` | `df.with_columns(pl.col("v").mean().over("k"))` |
| `df.groupby("k")["v"].shift(1)` | `df.with_columns(pl.col("v").shift(1).over("k"))` |
| `df.groupby("k")["v"].cumsum()` | `df.with_columns(pl.col("v").cum_sum().over("k"))` |
| `df.merge(o, on="id", how="left")` | `df.join(o, on="id", how="left")` |
| `pd.concat([a, b])` | `pl.concat([a, b], how="vertical")` |
| `pd.concat([a, b], axis=1)` | `pl.concat([a, b], how="horizontal")` (equal heights, no index alignment) |
| `pd.concat` with different columns | `pl.concat([a, b], how="diagonal")` |
| `df.sort_values("a", ascending=False)` | `df.sort("a", descending=True)` |
| `df.pivot(index="i", columns="c", values="v")` | `df.pivot(on="c", index="i", values="v")` |
| `df.melt(id_vars="id")` | `df.unpivot(index="id")` |
| `df.dropna()` | `df.drop_nulls()` (NaN not included) |
| `df.fillna(0)` | `df.fill_null(0)` (NaN not included) |
| `df.ffill()` | `df.select(pl.all().fill_null(strategy="forward"))` |
| `pd.to_datetime(s, format=f)` | `pl.col("s").str.to_datetime(f)` |
| `s.str.upper()` | `pl.col("s").str.to_uppercase()` |
| `s.isin(values)` | `pl.col("s").is_in(values)` |
| `df.apply(f, axis=1)` | Rewrite as expressions. `map_elements` is the last option. |
| `df.reset_index()` | Not needed. Use `with_row_index("idx")` if a row number is needed. |

## Semantic differences

### Index and alignment

Pandas aligns on the index in arithmetic, assignment and `concat`. Polars never does. If the pandas code depends on alignment, make the key explicit and use a join. Code that assigns a Series from another frame by index must become a join on a key column.

### Missing values

- Polars has `null` for all types. Floats can also hold `NaN`.
- Pandas often converts integers with missing values to float64. Polars keeps `Int64` with nulls. Downstream code that expects floats can change.
- Decide what NaN means. If it means missing, normalize with `pl.col(c).fill_nan(None)` before you count or fill.

### Aggregation

- Mean, sum and std skip nulls in both libraries.
- `group_by` output order is not stable. Use `maintain_order=True` or sort.
- Pandas `groupby` drops null keys by default. Polars keeps a null group. Filter it if the pandas behavior is the target.

### Joins

- Null keys do not match by default. Pandas matches NaN keys.
- Polars does not add `_x` and `_y`. It adds the `_right` suffix to the right columns.
- Use `validate` to assert cardinality.
- Use `how="anti"` and `how="semi"` to find unmatched keys instead of a left join with a null check.

### Strings and categories

- `pl.Categorical` and `pl.Enum` are different. Use `pl.Enum` when the category list is fixed and known.
- Regex functions take a `literal=True` flag when the pattern is plain text.

## Migration procedure

1. Freeze a small input fixture and the pandas output.
2. Translate one function at a time.
3. Compare outputs with `polars.testing.assert_frame_equal(left, right, check_dtypes=False)` after a sort by a key. Then compare dtypes one by one and explain each difference.
4. Convert at the boundary only with `pl.from_pandas` and `df.to_pandas()`. Do not convert back and forth inside the pipeline.
5. Move to the lazy API after the eager translation is correct.
