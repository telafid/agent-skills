---
name: matplotlib
description: Make plots and charts with Matplotlib when the user asks for a line, scatter, bar, histogram, heatmap, contour or multi-panel figure in Python, wants to customize axes, colors, legends or colorbars, or needs to save a figure as PNG, PDF or SVG.
---

# Make plots with Matplotlib

A chart must show the data truthfully and stay readable at its final size. Use the object-oriented API, check the data before you plot it, and look at the saved file.

## Check the data first

1. Check the units, the shapes and the order of x values. Sort time series by time.
2. Find missing values. Keep a gap as `NaN` in the array so that the line breaks. Do not drop the row, because the line then connects across the gap and hides it.
3. Find out what an uncertainty value is: standard deviation, standard error, confidence interval or percentile range. Find the sample size. Matplotlib does not compute these for you.
4. Decide the medium and the final size: report page, slide, web page or print column.

## Use the object-oriented API

```python
import matplotlib
matplotlib.use("Agg")  # for scripts without a display, before pyplot
import matplotlib.pyplot as plt
import numpy as np

fig, ax = plt.subplots(figsize=(6.4, 4), layout="constrained")
ax.plot(months, revenue_a, marker="o", color="#0072B2", label="Product A")
ax.plot(months, revenue_b, marker="s", linestyle="--", color="#D55E00", label="Product B")
ax.set(xlabel="Month", ylabel="Revenue (thousand USD)", title="Monthly revenue")
ax.legend(frameon=False)
fig.savefig("revenue.png", dpi=200)
plt.close(fig)
```

- Create every figure with `fig, ax = plt.subplots(...)` or `plt.subplot_mosaic(...)`. Call methods on `ax` and `fig`. Do not mix in `plt.xlabel` and other state calls.
- Use one layout engine. `layout="constrained"` handles colorbars and legends. Do not call `fig.tight_layout()` after it, because that turns constrained layout off.
- Close each figure with `plt.close(fig)` in loops and scripts.
- Pass `ax=ax` to functions that draw, and return `fig, ax` from your own plot functions.

## Encode the data honestly

| Chart | Rule |
|---|---|
| Bar, area | Start the value axis at zero. The bar length is the value |
| Line, scatter | A non-zero axis start is valid. Show enough context and do not cut to exaggerate a change |
| Two y axes | Prefer two aligned panels. If you use `ax.twinx()`, label both axes with units and color them like their lines |
| Heatmap, image | Use the same `vmin`, `vmax` or `norm` for panels that the reader compares. Add a colorbar with a label and unit |
| Log axis | Label it. Zero and negative values cannot appear on a log axis. Say how you handled them |
| Histogram | State the bin width. Try two or three bin widths before you interpret a shape |

## Show uncertainty correctly

- `ax.errorbar(x, y, yerr=err)` takes error **sizes**, not end points. For an asymmetric interval with bounds `lo` and `hi`, pass `yerr=[y - lo, hi - y]`, with shape `(2, N)`.
- `ax.fill_between(x, lo, hi)` takes the end points.
- Write what the bar or band is in the legend or the caption: "mean and 95% CI, n = 12 per group".
- Show the raw points with the summary when the groups are small.

## Use color with care

1. Use a color-blind safe qualitative palette for categories, for example Okabe-Ito: `#0072B2`, `#D55E00`, `#009E73`, `#CC79A7`, `#000000`. Light colors such as yellow have low contrast on white.
2. Add a second cue: a marker shape, a line style, hatching or a direct label. Color must not be the only way to tell groups apart.
3. Use a sequential colormap (`viridis`, `cividis`) for ordered values. Use a diverging colormap (`RdBu_r`) only when the center has meaning, and center it with `matplotlib.colors.TwoSlopeNorm` or `CenteredNorm`.
4. Do not use `jet` or other rainbow maps for ordered data.
5. Label lines directly with `ax.annotate` or `ax.text` when the legend is far from the data.

## Save and inspect

- PNG: pixels are `figsize * dpi`. Use 150 to 300 dpi for documents.
- PDF or SVG: vector output for print and editing. Use `rasterized=True` on very dense artists to keep the file small.
- `bbox_inches="tight"` crops the figure and changes its size. Do not use it when the final size must be exact.
- Set `facecolor="white"` unless the user wants a transparent background.
- Open the saved file at its final size. Check for cut labels, overlapping ticks, small fonts, a legend that hides data and missing glyphs.

## Before you deliver

- Axis labels have names and units.
- Gaps, zeros and excluded points are visible and explained.
- The uncertainty type and the sample size are stated.
- The chart works in grayscale or for a color-blind reader because of the second cue.
- The title or caption states what the chart shows, not only the variable names.

Read [Plot recipes](references/plot-recipes.md) for multi-panel layouts, shared colorbars, gaps in lines, date axes, annotations and animation. Read [Troubleshooting](references/troubleshooting.md) for backends, layout problems, fonts and memory.
