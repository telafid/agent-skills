# seaborn function guide

This guide covers seaborn 0.13. Check the API page of the installed version for full signatures.

## Common arguments

| Argument | Meaning |
|---|---|
| `data`, `x`, `y` | DataFrame and column names. Pass them as keywords |
| `hue`, `style`, `size` | Map a column to color, marker or line style, and size |
| `units` | Column of the sampling unit. Draws one line per unit with `estimator=None` |
| `estimator` | `"mean"` by default. Can be `"median"` or a function |
| `errorbar` | `("ci", 95)`, `"se"`, `"sd"`, `("pi", 50)` or `None` |
| `n_boot`, `seed` | Bootstrap size and seed |
| `order`, `hue_order` | Category order |
| `palette` | Palette name, list or dict. Use with `hue` |
| `ax` | Target Matplotlib axes (axes-level functions only) |

## Relational

| Function | Notes |
|---|---|
| `scatterplot` | Use `alpha` and small `s` for many points |
| `lineplot` | Aggregates rows with the same x. Sorts by x by default (`sort=True`). Drops missing rows |
| `relplot` | Figure-level. `kind="scatter"` or `"line"`, with `col`, `row`, `col_wrap` |

## Distributions

| Function | Notes |
|---|---|
| `histplot` | `binwidth`, `bins`, `discrete=True`, `stat="density"`, `common_norm=False` to normalize per group |
| `kdeplot` | `bw_adjust`, `cut`, `clip`, `fill`. Not for discrete or bounded data without care |
| `ecdfplot` | No bins and no bandwidth. Good to compare groups |
| `rugplot` | Marks each observation on an axis |
| `displot` | Figure-level for the three functions above |

With `hue`, `common_norm=True` (the default) scales the groups together. A small group then looks flat. Set `common_norm=False` to compare shapes.

## Categorical

| Function | Notes |
|---|---|
| `stripplot`, `swarmplot` | Raw points. `swarmplot` fails to place many points |
| `boxplot` | Whiskers at 1.5 IQR by default. Outlier marks are not invalid data |
| `violinplot` | `density_norm=` replaces `scale=`. `inner="quart"` or `inner="point"` |
| `boxenplot` | `width_method=` replaces `scale=` |
| `barplot`, `pointplot` | Show an estimate and an interval. `err_kws=` replaces `errcolor` and `errwidth` |
| `countplot` | Counts per category |
| `catplot` | Figure-level, `kind=` selects the function |

## Regression

| Function | Notes |
|---|---|
| `regplot` | Linear fit with bootstrap `ci=`. `order=2` for polynomial, `logistic=True`, `lowess=True` (needs statsmodels) |
| `lmplot` | Figure-level `regplot` with facets |
| `residplot` | Residuals of a simple fit |

The band of `regplot` is the CI of the fitted line, not a prediction interval for new points.

## Matrix

| Function | Notes |
|---|---|
| `heatmap` | `annot=True`, `fmt=".2f"`, `vmin`, `vmax`, `center`, `cmap`, `mask` |
| `clustermap` | Hierarchical clustering of rows and columns. `z_score=` or `standard_scale=`. Needs scipy |

For a correlation matrix, mask the upper triangle and set `vmin=-1, vmax=1, center=0`.

## Grids

| Grid | Use |
|---|---|
| `FacetGrid` | One plot type per subset. `g.map_dataframe(sns.histplot, x="value")` |
| `PairGrid`, `pairplot` | Pairs of variables. `corner=True` removes duplicates |
| `JointGrid`, `jointplot` | Two variables with marginal distributions |

Grid objects have `g.figure`, `g.axes`, `g.set_axis_labels`, `g.set_titles` and `g.savefig`. Use `sns.move_legend(g, "upper left", bbox_to_anchor=(1, 1))` to move the legend.

## Themes

- `sns.set_theme(style="ticks", context="paper", palette="colorblind")` sets global defaults.
- `context` is `"paper"`, `"notebook"`, `"talk"` or `"poster"` and scales fonts and lines.
- `with sns.axes_style("white"):` limits a style to one block.

## Objects interface

`seaborn.objects` builds plots from layers. Upstream still calls it experimental in 0.13.

```python
import seaborn.objects as so

(
    so.Plot(df, x="dose", y="response", color="group")
    .add(so.Dots(alpha=0.4))
    .add(so.Line(), so.Agg("mean"))
    .add(so.Range(), so.Est(errorbar=("ci", 95)))
    .label(x="Dose (mg)", y="Response (unit)")
    .save("dose.png", dpi=200)
)
```

The same pseudoreplication rule applies. Aggregate to one row per unit before `so.Est`.
