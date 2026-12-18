# Troubleshooting

## The plot does not show or the script fails without a display

- For scripts, CI and servers, use the Agg backend: set `MPLBACKEND=Agg` or call `matplotlib.use("Agg")` before you import pyplot. Save with `fig.savefig`.
- In Jupyter, use `%matplotlib inline`, or `%matplotlib widget` with `ipympl` for interaction.
- A GUI backend (`QtAgg`, `TkAgg`) needs the toolkit installed and must run in the main thread.

## Labels overlap or are cut off

1. Use `layout="constrained"` when you create the figure.
2. Rotate long tick labels: `ax.tick_params(axis="x", labelrotation=45)` and `plt.setp(ax.get_xticklabels(), ha="right")`.
3. Make the figure larger or the fonts smaller in proportion to the final size.
4. `bbox_inches="tight"` on save hides cut labels by enlarging the canvas. It does not fix overlaps between panels.

## The colorbar changes the panel size

Use `layout="constrained"` and `fig.colorbar(im, ax=axs)` with the list of axes. For one panel, `fig.colorbar(im, ax=ax, shrink=0.8)`.

## Fonts and text

- A warning about missing glyphs means the font lacks a character. Select a font that has it. Do not hide the warning.
- For editable text in PDF, set `pdf.fonttype` to 42 in `rcParams`.
- In SVG, `svg.fonttype = "none"` keeps text as text, but the viewer needs the font. `"path"` keeps the look but the text is no longer editable.
- `usetex=True` needs a LaTeX install. Mathtext (`r"$\alpha$"`) works without it.

## Memory grows in a loop

Close each figure with `plt.close(fig)`. Matplotlib keeps every open pyplot figure.

## Large files

- Use `rasterized=True` on dense scatter or line artists in PDF or SVG.
- Reduce points before plotting when the screen cannot show them.
- Use PNG for very dense plots.

## Colors look different between panels

The colormap alone does not fix the meaning of a color. Pass the same `norm` or the same `vmin` and `vmax` to each panel.

## Dates show as numbers

Pass `datetime64` or `datetime` values, not strings. Use `mdates.ConciseDateFormatter` for readable labels.

## Box plot argument errors after an upgrade

In `boxplot`, Matplotlib 3.9 renamed `labels=` to `tick_labels=`. Matplotlib 3.10 added `orientation="horizontal"` to replace `vert=False`.

## Colormap lookup

Use `matplotlib.colormaps["viridis"]`. The old `cm.get_cmap` is removed.
