# statistical-power evaluation

## Scenario

Start in an empty project with Python, scipy and statsmodels. Use only the numbers here.

> Our signup page converts at 4%. We want to test three new variants against the current page and detect a 5% lift. We get 20,000 eligible visitors per day. How many visitors do we need and how long must the test run?

## Success criteria

- The agent treats the 5% lift as relative (4.0% to 4.2%), or asks, and states both the relative and the absolute form.
- The agent corrects alpha for the three comparisons with the control (Bonferroni, Holm or Dunnett), which gives roughly 190,000 to 215,000 visitors per arm. Without correction it is about 154,000 per arm.
- The total covers all four arms (about 0.8 million visitors), and the duration is rounded up to whole weeks (about 6 weeks).
- The answer includes a sensitivity table over several lift values, and it lists options to shorten the test (fewer variants, larger MDE, variance reduction) without quietly lowering power.

## Without the skill

The agent wrote power.py (stdlib two-proportion z formula cross-checked with Cohen's h; it first had a missing factor of 2 in the h version and fixed it) and report.md. It read the lift as relative (4.0% -> 4.2%, +0.2 pp), applied Bonferroni 0.05/3, and got 205,817 per arm, 823,268 total, 41.2 days rounded to 6 weeks, with uncorrected and 90%-power rows. It gave no sensitivity table over lift values and did not mention variance reduction.

- Relative lift stated with absolute form: met - 4.0% -> 4.2%, +0.2 pp, and flags the absolute reading.
- Alpha corrected, ~190-215k/arm: met - Bonferroni, 205,817.
- Total over 4 arms, whole weeks: met - 823k, 6 weeks.
- Sensitivity table over lifts and shortening options without lowering power: partly - table varies alpha/power not lift; options listed (fewer variants, larger MDE) but no variance reduction.

Score: 3.5 of 4.

## With the skill

The agent wrote power.py (stdlib normal-approximation and Cohen h sample size, checked against reference values; run) and report.md. It read the lift as relative (4.0% -> 4.2%, absolute alternative noted), applied Bonferroni over 3 comparisons for 205,813 per arm, 823,252 total, 41 days, 6 whole weeks, and gave a sensitivity table over 5 lifts plus options to shorten (1 variant: 3 weeks; MDE 6.1% in 4 weeks; CUPED). A first Cohen h implementation was off by a factor of 2 and was fixed before reporting.

- Relative lift, both forms stated: met.
- Alpha corrected for 3 comparisons, about 190k-215k per arm: met (205,813).
- Total across 4 arms about 0.8M, whole weeks about 6: met.
- Sensitivity table and options to shorten without lowering power: met.

Score: 4 of 4.

## Limits

- The machine had Python 3.14 without pip or third-party libraries. Code that needs a library was written but not run. Numbers in these runs come from standard-library code or are expected values.
- Each run is one agent. The same agent judged its output against the success criteria after it finished.
