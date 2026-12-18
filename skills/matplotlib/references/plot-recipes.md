# Plot recipes

All recipes use `import matplotlib.pyplot as plt`, `import numpy as np` and the object-oriented API.

## Multi-panel layouts

```python
fig, axd = plt.subplot_mosaic([["trend", "trend"], ["hist", "box"]],
                              figsize=(8, 6), layout="constrained")
axd["trend"].plot(t, y)
axd["hist"].hist(y, bins=30)
axd["box"].boxplot([g1, g2], tick_labels=["Control", "Treated"])
```

- Use `sharex=True` or `sharey=True` in `plt.subplots` when the reader compares panels on the same scale.
- Add panel letters with `ax.set_title("A", loc="left", fontweight="bold")`.
- For full control, use `fig.add_gridspec(rows, cols)` and `fig.add_subplot(gs[0, :])`.

## Shared colorbar with a common scale

```python
from matplotlib.colors import Normalize

norm = Normalize(vmin=min(a.min(), b.min()), vmax=max(a.max(), b.max()))
fig, axs = plt.subplots(1, 2, figsize=(8, 3.5), layout="constrained")
for ax, data, name in zip(axs, [a, b], ["Before", "After"]):
    im = ax.imshow(data, cmap="viridis", norm=norm, interpolation="nearest")
    ax.set_title(name)
fig.colorbar(im, ax=axs, label="Temperature (°C)")
```

For signed data with a meaningful zero, use `TwoSlopeNorm(vmin=..., vcenter=0, vmax=...)` and `cmap="RdBu_r"`. Use `LogNorm` only for strictly positive data.

## Gaps in a line

```python
y = np.array([3.1, 3.4, np.nan, 3.9, 4.2])  # NaN breaks the line
ax.plot(x, y, marker="o")
```

With pandas, reindex to the full date range first so that missing dates become `NaN`:

```python
s = s.reindex(pd.date_range(s.index.min(), s.index.max(), freq="MS"))
```

To show interpolated values, draw them with a different style and say so in the legend.

## Date axes

```python
import matplotlib.dates as mdates

ax.plot(dates, values)
ax.xaxis.set_major_locator(mdates.MonthLocator(interval=3))
ax.xaxis.set_major_formatter(mdates.ConciseDateFormatter(ax.xaxis.get_major_locator()))
```

## Error bars from interval bounds

```python
mean, lo, hi = np.array(means), np.array(lows), np.array(highs)
ax.bar(groups, mean, color="#0072B2")
ax.errorbar(groups, mean, yerr=[mean - lo, hi - mean], fmt="none", ecolor="black", capsize=4)
ax.set_ylim(bottom=0)
```

## Bars with a second cue

```python
hatches = ["", "//", "..", "xx"]
for i, (name, val) in enumerate(zip(names, vals)):
    ax.bar(i, val, color=palette[i], hatch=hatches[i], edgecolor="black", label=name)
```

## Annotations and direct labels

```python
ax.annotate("Launch", xy=(x0, y0), xytext=(x0, y0 * 1.2),
            arrowprops=dict(arrowstyle="->"), ha="center")
for line, name in zip(lines, names):
    ax.text(x[-1], line.get_ydata()[-1], f" {name}", va="center", color=line.get_color())
```

## Reference lines and spans

```python
ax.axhline(0, color="0.4", linewidth=0.8)
ax.axvspan(start, end, color="0.9", zorder=0, label="Holiday period")
```

## Scatter with many points

```python
ax.scatter(x, y, s=4, alpha=0.3, rasterized=True)
# or density:
hb = ax.hexbin(x, y, gridsize=50, cmap="viridis", mincnt=1)
fig.colorbar(hb, ax=ax, label="Count")
```

## Contour

```python
cs = ax.contour(X, Y, Z, levels=10, colors="black", linewidths=0.6)
ax.clabel(cs, inline=True, fontsize=8)
cf = ax.contourf(X, Y, Z, levels=10, cmap="viridis")
fig.colorbar(cf, ax=ax, label="Height (m)")
```

## Animation

```python
from matplotlib.animation import FuncAnimation

line, = ax.plot([], [])
ax.set(xlim=(0, 10), ylim=(-1, 1))
def update(i):
    line.set_data(t[:i], y[:i])
    return (line,)
anim = FuncAnimation(fig, update, frames=len(t), interval=30, blit=True)
anim.save("wave.gif", writer="pillow", fps=30)
```

Keep a reference to `anim` until it is saved. MP4 needs FFmpeg.

## Style for a whole script

```python
with plt.rc_context({"font.size": 10, "axes.spines.top": False, "axes.spines.right": False}):
    fig, ax = plt.subplots()
    ...
```

`rc_context` limits the change to the block. Global `plt.rcParams[...] = ...` changes every later figure.
