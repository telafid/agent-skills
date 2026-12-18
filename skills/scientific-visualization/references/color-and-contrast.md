# Color and contrast

A named color-blind safe palette does not make a figure accessible by itself. The background, the line width, the number of categories and a second cue all matter.

## Palettes

Okabe-Ito (Wong, Nature Methods 2011), qualitative:

```python
OKABE_ITO = ["#E69F00", "#56B4E9", "#009E73", "#F0E442",
             "#0072B2", "#D55E00", "#CC79A7", "#000000"]
```

Several of these colors (yellow `#F0E442`, orange `#E69F00`, sky blue `#56B4E9`) have less than 3:1 contrast on white. For thin lines and small markers on white, start with this subset:

```python
OKABE_ITO_ON_WHITE = ["#0072B2", "#D55E00", "#009E73", "#CC79A7", "#000000"]
```

Paul Tol schemes are another good source: "bright", "vibrant" and "muted" for categories, and "sunset" or "BuRd" for diverging data.

| Data type | Matplotlib colormaps |
|---|---|
| Sequential | `viridis`, `cividis`, `magma`, `Blues` |
| Diverging | `RdBu_r`, `PuOr`, `BrBG` |
| Cyclic | `twilight`, `twilight_shifted` |
| Qualitative | Use an explicit list such as Okabe-Ito |

## Normalization

The colormap and the normalization are two separate choices.

| Norm | Use |
|---|---|
| `Normalize(vmin, vmax)` | Linear scale. Use the same limits for compared panels |
| `TwoSlopeNorm(vmin, vcenter, vmax)` | Diverging data with unequal ranges around a center |
| `CenteredNorm(vcenter=0)` | Symmetric range around a center |
| `LogNorm` | Strictly positive values over orders of magnitude |
| `SymLogNorm(linthresh)` | Signed values over orders of magnitude. State the linear zone |
| `BoundaryNorm(bounds, ncolors)` | Classes with meaningful bounds |

Show masked or missing cells in a neutral color that is not on the colormap: `cmap = mpl.colormaps["RdBu_r"].with_extremes(bad="#777777")`.

## Contrast calculation (WCAG 2.2)

```python
def _lin(c):
    c = c / 255
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

def luminance(hex_color):
    h = hex_color.lstrip("#")
    r, g, b = (int(h[i:i + 2], 16) for i in (0, 2, 4))
    return 0.2126 * _lin(r) + 0.7152 * _lin(g) + 0.0722 * _lin(b)

def contrast(fg, bg="#FFFFFF"):
    a, b = sorted([luminance(fg), luminance(bg)], reverse=True)
    return (a + 0.05) / (b + 0.05)

for c in OKABE_ITO:
    print(c, round(contrast(c), 2))
```

| Element | Minimum ratio |
|---|---|
| Normal text | 4.5:1 |
| Large text (18 pt, or 14 pt bold) | 3:1 |
| Graphical objects needed to understand the figure | 3:1 |

These are web guidelines. Print journals may not require them, but they are a good minimum.

## Grayscale check

Convert the colors to CIE L* lightness and check that neighbor categories differ. A difference of less than about 10 to 15 L* units is hard to see in grayscale. This is a screening rule, not a standard.

```python
def lightness(hex_color):
    y = luminance(hex_color)
    return 116 * y ** (1 / 3) - 16 if y > 0.008856 else 903.3 * y
```

Also render the figure in grayscale and look at it:

```python
from PIL import Image
Image.open("fig1.png").convert("L").save("fig1_gray.png")
```

A grayscale view does not simulate color-vision deficiency. Use a simulator (for example the `colorspacious` package or a viewer tool) for that.
