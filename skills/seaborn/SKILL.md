---
name: seaborn
description: Make statistical plots with seaborn when the user asks for a distribution, histogram, KDE, box, violin, scatter, line plot with confidence bands, regression plot, pair plot, heatmap, clustermap or faceted chart from a pandas DataFrame.
---

# Statistical plots with seaborn

seaborn computes statistics for you: means, confidence intervals, densities and regression fits. That is its value and its risk. Check what each function computes, on which rows, before you trust the picture.

## Check the data first

1. Put the data in long form: one row per observation, one column per variable. Use `df.melt(...)` to convert wide data. Keep the subject or sample ID column.
2. Find the independent unit. Rows from the same subject, cell line, store or session are not independent. Count the units per group.
3. Find missing values. `lineplot` drops missing rows and can connect across a gap.
4. Check the support of each variable. Is it bounded (percent, concentration at or above 0) or discrete (counts, Likert scores)?
5. Load local data with pandas. `sns.load_dataset` downloads example data from the internet.

## Select the plot

| Question | Function |
|---|---|
| Distribution of one variable | `histplot`, `ecdfplot`, `kdeplot` |
| Distribution per group | `boxplot`, `violinplot`, `stripplot`, `swarmplot`, or `catplot` for facets |
| Relationship of two numeric variables | `scatterplot`, `regplot`, `relplot` for facets |
| Change over time or dose | `lineplot`, `relplot(kind="line")` |
| Mean per category with uncertainty | `pointplot` or `barplot`, with the raw points next to them |
| All pairwise relationships | `pairplot(corner=True)` |
| Matrix values | `heatmap`, `clustermap` |

- Axes-level functions (`scatterplot`, `histplot`, `boxplot`) draw on one `ax`. Pass `ax=ax` to place them in your own Matplotlib layout.
- Figure-level functions (`relplot`, `displot`, `catplot`, `lmplot`) make their own figure and facets with `col=` and `row=`. They return a grid object. Save with `g.savefig(...)`.

## Control the statistics

- `lineplot`, `barplot` and `pointplot` show the mean and a 95% bootstrap CI by default. Set the interval with `errorbar=`:
  - `("ci", 95)`: uncertainty of the mean (bootstrap).
  - `"se"`: standard error.
  - `"sd"`: spread of the data, not uncertainty of the mean.
  - `("pi", 50)`: percentile interval of the data.
- `ci=` is the old parameter. Use `errorbar=` for these functions. Only `regplot` and `lmplot` still use `ci=`.
- Set `seed=` for a repeatable bootstrap. A seed does not fix a wrong unit.
- Write the interval type and the number of independent units in the caption or the legend.

## Avoid pseudoreplication

When each subject has several rows, the default CI treats every row as independent. The interval is too narrow.

```python
subject_means = df.groupby(["group", "time", "subject"], as_index=False)["response"].mean()
ax = sns.lineplot(data=subject_means, x="time", y="response", hue="group",
                  style="group", markers=True, errorbar=("ci", 95), seed=1)
```

- Aggregate to one value per unit first. Then the bootstrap resamples units.
- To show each subject, use `units="subject", estimator=None, errorbar=None`, with thin lines.
- For a paired design, plot the within-subject differences. Separate CIs per time point do not show the CI of the change.

## Densities and bounded data

- A KDE can put density below 0 or above 100% for bounded data. Use `histplot` or `ecdfplot`, or use `cut=0` and say that the edge is still biased.
- Compare two or three `bw_adjust` values before you interpret a peak.
- For discrete values, use `histplot(discrete=True)` or a count plot. Do not use a KDE or a violin.
- A violin hides the sample size. Add the points (`stripplot`) or write `n` per group.

## Color and order

- Use a color-blind safe palette: `palette="colorblind"`. Add `style=` or `markers=` so that color is not the only cue.
- In 0.13, `palette` without `hue` is deprecated in categorical functions. Set `hue` to the same column as `x` and `legend=False`.
- Set `order=` and `hue_order=` so that categories keep the same order and color in every panel.
- For numeric or date categories, use `native_scale=True` to keep the real spacing.
- Use a diverging palette with `center=0` in `heatmap` only when zero has meaning.

## Finish with Matplotlib

```python
ax.set(xlabel="Time (hours)", ylabel="Response (mmol/L)")
sns.despine(ax=ax)
fig = ax.figure
fig.savefig("response.png", dpi=200, bbox_inches="tight")
```

Use the object-oriented Matplotlib API on the returned `ax` or `g.axes`. Read [Function guide](references/function-guide.md) for parameters per function, grids and the objects interface. Read [Recipes](references/recipes.md) for subject-level bands, gaps in lines, correlation heatmaps and faceted figures.

## Before you deliver

- Each interval has a stated type and a stated number of independent units.
- Rows from the same unit are aggregated or drawn as units.
- Gaps in time are visible.
- Category order and colors are the same in every panel.
- Axis labels have units.
