# Design types

Use this file for designs other than a simple A/B test.

## Randomized block and stratified designs

Group units by a nuisance factor that predicts the outcome (site, batch, baseline level). Randomize within each group. Include the block as a factor in the analysis, for example `y ~ treatment + C(block)`. Permuted blocks of a fixed size keep the arms balanced over time. Use a random block size when people who enroll units can guess the next assignment.

## Crossover

Each unit receives every condition in a random order. This removes variation between units. It needs a washout period and no lasting effect of the first condition. Analyze with a mixed model that has the unit as a random effect and the period as a fixed effect. Do not use a crossover when the treatment changes the unit for good (learning, cure).

## Cluster randomized

Assign whole groups. The effective sample size is close to the number of clusters when the intraclass correlation (ICC) is high. The design effect for equal clusters of size m is `1 + (m - 1) * ICC`. Analyze with cluster-robust SEs, a mixed model or summaries per cluster. Fewer than about 20 clusters in total makes inference fragile.

## Split plot

Some factors are hard to change (oven temperature), others are easy (recipe). Randomize hard factors over whole plots and easy factors within them. The analysis needs two error terms. A global shuffle of all runs is wrong for this design.

## Full factorial

All combinations of k factors at 2 levels need 2^k runs. It estimates all main effects and interactions. Randomize the run order to spread drift over time. Add center points to check for curvature.

## Fractional factorial

Runs a fraction of the full factorial. Some effects are aliased (confounded) with others. Resolution III aliases main effects with two-factor interactions. Resolution IV aliases two-factor interactions with each other. Resolution V separates main effects and two-factor interactions. Read the alias structure before you conclude that a factor has no effect.

## Plackett-Burman

Screens up to N minus 1 factors in N runs (N a multiple of 4). It estimates main effects only, under the assumption that interactions are small. Follow it with a factorial on the few active factors.

## Response surface

Use a central composite or Box-Behnken design to fit a quadratic model and find an optimum. A circumscribed central composite design puts axial points outside the stated low and high levels. If those levels are physical limits, use the inscribed or face-centered form. Box-Behnken never uses the corner points.

## Latin hypercube

Spreads points evenly over a continuous space. Use it for computer simulations, not for physical experiments with noise. `scipy.stats.qmc.LatinHypercube(d=k, seed=1).random(n)` gives points in the unit cube. Scale them with `scipy.stats.qmc.scale`.

## Sequential designs

A group sequential design fixes the number of interim looks and spends alpha over them (O'Brien-Fleming or Pocock boundaries). Always-valid methods (mixture sequential probability ratio tests) allow continuous monitoring. Both need the plan before the start. Ad hoc looks without a plan inflate the false positive rate.
