# Figure recipes

All recipes use the object-oriented Matplotlib API inside the `rc_context` of the main skill.

## Two heatmaps with one diverging scale

```python
import numpy as np
import matplotlib as mpl
from matplotlib.colors import TwoSlopeNorm

lo = min(np.nanmin(a), np.nanmin(b))
hi = max(np.nanmax(a), np.nanmax(b))
norm = TwoSlopeNorm(vmin=lo, vcenter=0.0, vmax=hi)
cmap = mpl.colormaps["RdBu_r"].with_extremes(bad="#777777")

fig, axs = plt.subplots(1, 2, figsize=(120 * MM, 50 * MM), layout="constrained", sharey=True)
for ax, data, title in zip(axs, [a, b], ["Condition A", "Condition B"]):
    im = ax.imshow(np.ma.masked_invalid(data), cmap=cmap, norm=norm,
                   interpolation="nearest", aspect="auto")
    ax.set_title(title)
fig.colorbar(im, ax=axs, label="log2 fold change", shrink=0.9)
```

- One norm for both panels. One colorbar.
- `TwoSlopeNorm` keeps zero at the neutral color when the range is not symmetric. If the reader must compare the size of positive and negative changes, use a symmetric range (`CenteredNorm`) instead, because `TwoSlopeNorm` stretches the two sides by different amounts.
- Masked cells show in gray. Say so in the caption.

## Points with mean and interval

```python
rng = np.random.default_rng(0)
for i, (name, vals) in enumerate(groups.items()):
    jitter = rng.uniform(-0.12, 0.12, len(vals))
    ax.scatter(np.full(len(vals), i) + jitter, vals, s=8, color="0.6", zorder=1)
    m = np.mean(vals)
    lo, hi = ci_low[name], ci_high[name]
    ax.errorbar(i, m, yerr=[[m - lo], [hi - m]], fmt="o", color=COLORS[i],
                capsize=3, zorder=2)
ax.set_xticks(range(len(groups)), labels=list(groups))
```

Compute the interval at the independent unit before you plot. `errorbar` takes sizes, not end points.

## Line with a band and a gap

```python
ax.plot(t, mean, color="#0072B2", marker="o", label="Treated")
ax.fill_between(t, lo, hi, color="#0072B2", alpha=0.2, linewidth=0)
```

Keep `NaN` in `mean`, `lo` and `hi` at missing times. `fill_between` and `plot` both break at `NaN`.

## Scale bar on an image

```python
from mpl_toolkits.axes_grid1.anchored_artists import AnchoredSizeBar

ax.imshow(img, cmap="gray", interpolation="nearest")
px_per_um = 4.2
bar = AnchoredSizeBar(ax.transData, 10 * px_per_um, "10 µm", "lower right",
                      color="white", frameon=False, size_vertical=2)
ax.add_artist(bar)
ax.set_axis_off()
```

## Panel letters

```python
for label, ax in axd.items():
    ax.set_title(label, loc="left", fontweight="bold", fontsize=8)
```

## Export checks

```python
from pypdf import PdfReader

page = PdfReader("fig1.pdf").pages[0]
w_mm = float(page.mediabox.width) / 72 * 25.4
h_mm = float(page.mediabox.height) / 72 * 25.4
print(round(w_mm, 1), round(h_mm, 1))
```

List the fonts with `pdffonts fig1.pdf` (from poppler-utils). Every font must show `yes` in the `emb` column.

```python
from PIL import Image

im = Image.open("fig1.png")
print(im.size, im.info.get("dpi"), im.mode)
```

- The PDF page width must equal the planned width in mm.
- The PNG pixel width divided by the DPI must equal the width in inches.
- An `RGBA` mode means transparency. Save with `facecolor="white"` and convert with `im.convert("RGB")` when the target forbids alpha.

## Plotly static export

- `fig.write_image("fig.pdf", width=..., height=...)` needs Kaleido. Kaleido 1.x needs a Chrome or Chromium install.
- `scale=3` multiplies pixels. It is not "300 DPI".
- WebGL traces become raster images in PDF and SVG. Use `render_mode="svg"` in Plotly Express for vector markers.
- An interactive HTML figure is a separate deliverable. Hover text does not replace axis labels, a caption or alt text.
