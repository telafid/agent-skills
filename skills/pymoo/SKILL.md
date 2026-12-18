---
name: pymoo
description: Solve multi-objective or constrained optimization with pymoo when the user asks to optimize several conflicting objectives, find a Pareto front or trade-off curve, use NSGA-II, NSGA-III, MOEA/D or a genetic algorithm, handle constraints, compute hypervolume or select one solution from a Pareto set in Python.
---

# Solve a multi-objective problem with pymoo

When objectives conflict (cost against quality, latency against accuracy), there is no single best answer. Find the set of trade-offs (the Pareto front) first. Then select one solution with an explicit rule.

## 1. Formulate the problem

- List the decision variables, their types (real, integer, binary, categorical) and their bounds.
- List the objectives. pymoo minimizes every objective. For an objective to maximize, return its negative and record it.
- List the constraints. pymoo treats `g(x) <= 0` as feasible. Rewrite `cost <= 1000` as `cost - 1000`. Rewrite `reliability >= 0.95` as `0.95 - reliability`.
- Do not combine objectives into a weighted sum before the search. A weighted sum cannot find points on non-convex parts of the front, and it hides the trade-off from the user.
- Put objectives on similar scales if you can, or normalize them before you compare solutions.

## 2. Define the problem class

```python
import numpy as np
from pymoo.core.problem import ElementwiseProblem

class Design(ElementwiseProblem):
    def __init__(self):
        super().__init__(n_var=2, n_obj=2, n_ieq_constr=1,
                         xl=np.array([0.0, 0.0]), xu=np.array([10.0, 10.0]))

    def _evaluate(self, x, out, *args, **kwargs):
        cost = 3 * x[0] + 2 * x[1]
        reliability = 1 - np.exp(-0.3 * (x[0] + x[1]))
        out["F"] = [cost, -reliability]              # maximize reliability
        out["G"] = [0.9 - reliability]               # reliability >= 0.9
```

Use `Problem` with vectorized `_evaluate` (x has shape (pop_size, n_var)) when the objectives are cheap and NumPy can compute them for the whole population.

## 3. Select the algorithm

| Situation | Algorithm |
|---|---|
| 2 or 3 objectives | `NSGA2` |
| 4 or more objectives | `NSGA3` or `MOEAD` with reference directions |
| One objective, continuous | `GA`, `DE`, `CMAES`, or a gradient method from SciPy if the function is smooth |
| Integer or mixed variables | `MixedVariableGA`, or integer operators (see [Algorithms](references/algorithms.md)) |
| Very expensive objectives | Small population, parallel evaluation, or a surrogate model |

```python
from pymoo.algorithms.moo.nsga2 import NSGA2
from pymoo.optimize import minimize

res = minimize(Design(), NSGA2(pop_size=100), ("n_gen", 200), seed=1, verbose=False)
```

For NSGA3, create reference directions and set the population size near their count:

```python
from pymoo.algorithms.moo.nsga3 import NSGA3
from pymoo.util.ref_dirs import get_reference_directions

ref_dirs = get_reference_directions("das-dennis", 4, n_partitions=6)
algo = NSGA3(ref_dirs=ref_dirs, pop_size=len(ref_dirs))
```

## 4. Check the result

- `res.X` and `res.F` are `None` when no feasible solution was found. Check this before you plot. Then relax constraints, check their signs or start from feasible points.
- `res.F` holds the non-dominated feasible solutions. Convert negated objectives back before you show them.
- Run at least 3 seeds. Compare the fronts. If they differ a lot, run more generations or use a larger population.
- Track convergence with the hypervolume over generations (`save_history=True`, or a callback). Stop when it no longer grows.

```python
from pymoo.indicators.hv import HV

ref_point = np.array([60.0, 0.0])        # worse than every point on the front
print(HV(ref_point=ref_point)(res.F))
```

Use the same reference point for every run that you compare. On benchmark problems with a known front, also use `IGD` or `IGDPlus`.

## 5. Select one solution

Show the front to the user first (`pymoo.visualization.scatter.Scatter` for 2 or 3 objectives, `PCP` for more). Then apply a rule that the user agrees with:

- A hard limit on one objective, then the best value of the other.
- Weights over normalized objectives with `ASF` or `PseudoWeights`.
- The knee of the front, where a small gain in one objective costs a large loss in the other.

```python
from pymoo.decomposition.asf import ASF

F = res.F
nF = (F - F.min(axis=0)) / (F.max(axis=0) - F.min(axis=0))
weights = np.array([0.5, 0.5])
best = ASF().do(nF, 1 / weights).argmin()
print(res.X[best], F[best])
```

See [Algorithms](references/algorithms.md) for operators, constraints and parallel evaluation.

## Verify before you answer

- Every objective is minimized, and negated objectives are converted back in the report.
- Every constraint uses the `g(x) <= 0` form and the selected solution is feasible.
- The result covers several seeds, with the hypervolume and its reference point.
- The answer shows the Pareto front and the rule used to select one solution.
