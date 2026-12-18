# Integrity checks

Use this list to build a figure and to review a figure that someone else made.

## Misleading encodings

| Problem | How to detect it | Fix |
|---|---|---|
| Bar axis does not start at zero | Read the value axis limits | Start at zero, or use points |
| Truncated line axis hides context | The change looks large, but the range is small | Show a wider range or state the absolute change |
| Different limits on compared panels | Compare tick labels between panels | Share axes (`sharey=True`) or set the same limits |
| Different color scales on compared heatmaps | Each panel has its own colorbar range | One `norm` and one colorbar |
| Diverging map with no meaningful center | Center color sits at an arbitrary value | Sequential map, or center at the reference value |
| Rainbow map | `jet`, `hsv` or `rainbow` for ordered values | `viridis`, `cividis` |
| Dual y axes tuned to suggest a relation | Two scales with no shared meaning | Two aligned panels |
| Area scaled by radius | Circle radius proportional to the value | Scale `s` (area) in `scatter` with the value |
| 3D bars or pies | Perspective distorts size | 2D position |
| Smoothing hides real variation | Only a smooth curve, no raw data | Show points, state the window or bandwidth |
| Gaps bridged | Line passes over missing times | Keep `NaN`, or mark interpolated points |
| Cherry-picked range | The time window starts or ends at a convenient point | Show the full range, or justify the window |
| Bars of means hide the distribution | Small `n`, bar plus error bar only | Points with mean and interval |
| Undefined error bars | No legend or caption for the bars | Name SD, SE or CI, and give `n` |

## Uncertainty

- SD describes the spread of the data. SE and CI describe the uncertainty of an estimate. Do not swap them.
- The CI must use the independent unit. Many cells from three mice give `n = 3` for a mouse-level claim.
- Overlapping 95% CIs do not prove that two means are equal. Non-overlap is a strict test. Show the difference with its CI when the comparison is the claim.
- For repeated measures, show the within-unit change.

## Images

- Keep the original files.
- Apply brightness and contrast changes to the whole image, and report them.
- Do not erase, clone or move parts of an image.
- Show the image with `interpolation="nearest"` and the correct `extent` and aspect.
- Add a scale bar with its length.
- Put spliced lanes or panels behind a visible divider and say so in the legend.

## Statistics in the figure

- Write the test, `n` and the exact p-value or interval in the caption.
- Do not add significance stars without the test and the correction for multiple comparisons.
- A fitted line needs its model and its uncertainty. The CI of a fitted line is not a prediction interval.
