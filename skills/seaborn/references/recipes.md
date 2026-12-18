# seaborn recipes

All recipes use `import seaborn as sns`, `import matplotlib.pyplot as plt`, `import pandas as pd` and `import numpy as np`.

## Subject-level mean and band, with individual lines

```python
per_subject = df.groupby(["group", "time", "subject"], as_index=False)["y"].mean()

fig, ax = plt.subplots(figsize=(6, 4), layout="constrained")
sns.lineplot(data=per_subject, x="time", y="y", hue="group", units="subject",
             estimator=None, errorbar=None, linewidth=0.6, alpha=0.3, legend=False, ax=ax)
sns.lineplot(data=per_subject, x="time", y="y", hue="group", style="group", markers=True,
             errorbar=("ci", 95), n_boot=2000, seed=1, ax=ax)
n = per_subject.groupby("group")["subject"].nunique().to_dict()
ax.set(xlabel="Time (h)", ylabel="Response (unit)",
       title=f"Mean and 95% bootstrap CI over subjects, n = {n}")
```

## Gaps in a time line

`lineplot` drops `NaN` rows and joins the remaining points. To keep a gap, draw each observed run as its own segment:

```python
d = d.sort_values("date")
d["segment"] = d["value"].isna().cumsum()
obs = d.dropna(subset=["value"])
sns.lineplot(data=obs, x="date", y="value", units="segment", estimator=None, ax=ax)
```

Or draw the line with Matplotlib `ax.plot(dates, values)`, which breaks at `NaN`.

## Within-subject change

```python
wide = df.pivot_table(index="subject", columns="phase", values="y")
wide["change"] = wide["post"] - wide["pre"]
fig, ax = plt.subplots(layout="constrained")
sns.stripplot(y=wide["change"], ax=ax, color="0.3")
sns.pointplot(y=wide["change"], errorbar=("ci", 95), seed=1, color="#D55E00", ax=ax)
ax.axhline(0, color="0.5", linewidth=0.8)
ax.set(ylabel="Post minus pre (unit)")
```

## Correlation heatmap

```python
corr = df.select_dtypes("number").corr()
mask = np.triu(np.ones_like(corr, dtype=bool))
fig, ax = plt.subplots(figsize=(6, 5), layout="constrained")
sns.heatmap(corr, mask=mask, vmin=-1, vmax=1, center=0, cmap="RdBu_r",
            annot=True, fmt=".2f", square=True, cbar_kws={"label": "Pearson r"}, ax=ax)
```

## Box plot with raw points

```python
fig, ax = plt.subplots(layout="constrained")
sns.boxplot(data=df, x="group", y="y", hue="group", palette="colorblind",
            showfliers=False, legend=False, ax=ax)
sns.stripplot(data=df, x="group", y="y", color="0.2", size=3, jitter=0.2, ax=ax)
```

Turn off `showfliers` when you draw all points, so that outliers do not appear twice.

## Faceted distributions with the same order everywhere

```python
order = ["low", "mid", "high"]
g = sns.displot(data=df, x="y", hue="dose", hue_order=order, col="site",
                kind="ecdf", palette="colorblind", height=3)
g.set_axis_labels("Response (unit)", "Proportion")
g.set_titles("{col_name}")
g.savefig("ecdf_by_site.png", dpi=200)
```

## Seaborn in a custom Matplotlib layout

```python
fig, axd = plt.subplot_mosaic([["scatter", "hist"]], figsize=(9, 3.5), layout="constrained")
sns.scatterplot(data=df, x="x", y="y", hue="group", style="group", ax=axd["scatter"])
sns.histplot(data=df, x="y", hue="group", element="step", common_norm=False,
             stat="density", ax=axd["hist"])
```

Figure-level functions (`relplot`, `displot`, `catplot`) cannot go in an existing axes. Use the axes-level form.

## Common errors

| Error or symptom | Cause |
|---|---|
| `ValueError` about long-form or wide-form data | Columns passed by position or wrong names. Pass `data=`, `x=`, `y=` |
| CI band is very narrow | Rows are not independent. Aggregate to units |
| A palette warning in categorical plots | `palette` without `hue`. Set `hue` to the x column and `legend=False` |
| Categories in a different order per panel | Set `order` and `hue_order` |
| Numbers on a categorical axis are evenly spaced | Use `native_scale=True` |
