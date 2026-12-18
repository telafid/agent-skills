---
name: scientific-visualization
description: Design and review publication figures when the user asks for a journal or paper figure, a multi-panel scientific figure, colorblind-safe or accessible colors, honest axes and uncertainty, figure export at a given size, DPI or font, or a review of a chart for misleading encodings.
---

# Truthful and accessible scientific figures

A figure is evidence. Get the meaning right first, then the accessibility, then the look. Build with the Matplotlib object-oriented API, export at the final size, and inspect the file that you deliver.

## Guardrails

- Do not change, hide, invent or selectively enhance data to improve a figure.
- Keep the raw data, the exclusions, the transformations and the seeds next to the figure code.
- Do not guess journal rules. Ask for the exact journal, article type and phase (first submission or final). Check the live author guidelines. Until then, label size and format choices as provisional.
- Do not claim that a palette, a DPI value or a checklist makes a figure accessible or compliant.

## 1. Define the evidence and the destination

Record:

- the claim the figure must support
- the medium (paper, slide, poster, web) and the final width, for example 89 mm for one column or 183 mm for two columns in many journals
- each variable with its unit, the sample structure and the independent unit
- the estimator and the uncertainty type
- every transformation: filtering, normalization, binning, smoothing, image adjustment

## 2. Select an honest encoding

| Element | Rule |
|---|---|
| Position on a common scale | Prefer it. It is the most accurate encoding |
| Bars and areas | Start at zero |
| Lines and points | A non-zero start is valid. Show context. Mark axis breaks |
| Uncertainty | Name it (SD, SE, 95% CI, percentile range). Give `n` and the unit |
| Raw data | Show the points when `n` is small. Do not use a bar alone for `n` below about 10 |
| Missing data | Show missing, zero, censored and excluded as different things. Keep gaps |
| Area or volume | Scale the area, not the radius. No decorative 3D |
| Log scale | Label it. Say how you handled zero and negative values |
| Two y axes | Prefer two aligned panels |
| Compared panels | Same axis limits and the same color normalization |
| Images | Keep the original. Apply an adjustment to the whole image and report it. Add a scale bar |

Read [Integrity checks](references/integrity-checks.md) for the list of misleading encodings and how to detect them in an existing figure.

## 3. Design accessibility in

1. Use color plus a second cue: marker, line style, hatching, direct label or panel position.
2. Match the palette type to the data:
   - qualitative for categories (Okabe-Ito)
   - sequential for ordered values (`viridis`, `cividis`)
   - diverging for values around a meaningful center (`RdBu_r` with `TwoSlopeNorm`)
   - cyclic for angles and phases (`twilight`)
3. Do not use rainbow maps (`jet`) for ordered values.
4. Check contrast at the final size. For web delivery, WCAG 2.2 asks 3:1 for graphical objects that carry meaning and 4.5:1 for normal text.
5. Write alt text and a short description of the main pattern. For web, provide the data table.

Read [Color and contrast](references/color-and-contrast.md) for the palettes, the contrast calculation and a grayscale check.

## 4. Build with scoped style and exact size

```python
import matplotlib as mpl
import matplotlib.pyplot as plt

MM = 1 / 25.4
style = {"font.size": 7, "axes.labelsize": 7, "xtick.labelsize": 6, "ytick.labelsize": 6,
         "legend.fontsize": 6, "axes.linewidth": 0.6, "lines.linewidth": 1.0,
         "axes.spines.top": False, "axes.spines.right": False,
         "pdf.fonttype": 42, "ps.fonttype": 42, "svg.fonttype": "none"}

with mpl.rc_context(style):
    fig, axd = plt.subplot_mosaic([["a", "b"]], figsize=(183 * MM, 70 * MM), layout="constrained")
    ...
    fig.savefig("fig1.pdf")
    fig.savefig("fig1.png", dpi=600)
plt.close(fig)
```

- Set `figsize` to the final printed size. Then font sizes in points are the real sizes. Many journals ask 5 to 8 pt.
- Use `layout="constrained"`. Do not call `tight_layout()` after it.
- Do not use `bbox_inches="tight"` when the size must be exact. It changes the page size.
- `pdf.fonttype = 42` embeds TrueType fonts so that text stays editable.
- Add panel letters with `ax.set_title("a", loc="left", fontweight="bold")`.
- For seaborn, use axes-level functions with `ax=` inside this layout. Aggregate repeated measures to the independent unit before a CI.

Read [Figure recipes](references/figure-recipes.md) for multi-panel layouts, shared color scales, uncertainty displays, scale bars and export checks.

## 5. Export and inspect

1. Export the vector format (PDF or SVG) for line art. Export TIFF or PNG at the required DPI for images. The DPI must refer to the final size.
2. Do not upsample a low-resolution image to meet a DPI rule. It adds no detail.
3. Check the file: page size in mm, fonts embedded, raster resolution, no transparency when the journal forbids it.
4. View the file at 100% of the final size. Check cut labels, overlap, the smallest font and line widths.
5. Look at the figure in grayscale and with a color-vision simulator.

## Final review

- [ ] The figure supports the stated claim and only that claim.
- [ ] Raw data, exclusions and transformation code are kept.
- [ ] Uncertainty type, `n` and the independent unit are stated.
- [ ] Baselines, limits and scales are honest and the same across compared panels.
- [ ] Color has a second cue and the contrast is adequate at the final size.
- [ ] The size, fonts, DPI and format match the verified target, or are marked provisional.
- [ ] Alt text and a caption that states what the figure shows exist.
