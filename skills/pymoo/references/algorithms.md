# Algorithms

Import paths are for pymoo 0.6.

## Algorithms

| Algorithm | Import | Use for |
|---|---|---|
| GA | `pymoo.algorithms.soo.nonconvex.ga.GA` | One objective, general |
| DE | `pymoo.algorithms.soo.nonconvex.de.DE` | One objective, continuous |
| CMA-ES | `pymoo.algorithms.soo.nonconvex.cmaes.CMAES` | One objective, continuous, smooth |
| PSO | `pymoo.algorithms.soo.nonconvex.pso.PSO` | One objective, continuous |
| NSGA-II | `pymoo.algorithms.moo.nsga2.NSGA2` | 2 or 3 objectives |
| R-NSGA-II | `pymoo.algorithms.moo.rnsga2.RNSGA2` | 2 or 3 objectives, near reference points of the user |
| NSGA-III | `pymoo.algorithms.moo.nsga3.NSGA3` | 4 or more objectives |
| U-NSGA-III | `pymoo.algorithms.moo.unsga3.UNSGA3` | Many objectives, also one objective |
| MOEA/D | `pymoo.algorithms.moo.moead.MOEAD` | Many objectives, decomposition |
| AGE-MOEA | `pymoo.algorithms.moo.age.AGEMOEA` | Fronts with unknown geometry |
| SMS-EMOA | `pymoo.algorithms.moo.sms.SMSEMOA` | Hypervolume-based selection, small number of objectives |
| Mixed variables | `pymoo.core.mixed.MixedVariableGA` | Real, integer, binary and choice variables |

## Operators

The defaults of NSGA2 are simulated binary crossover (`SBX`) and polynomial mutation (`PM`) for real variables.

```python
from pymoo.operators.crossover.sbx import SBX
from pymoo.operators.mutation.pm import PM
from pymoo.operators.sampling.rnd import IntegerRandomSampling
from pymoo.operators.repair.rounding import RoundingRepair

algo = NSGA2(
    pop_size=100,
    sampling=IntegerRandomSampling(),
    crossover=SBX(prob=0.9, eta=15, vtype=float, repair=RoundingRepair()),
    mutation=PM(eta=20, vtype=float, repair=RoundingRepair()),
    eliminate_duplicates=True,
)
```

This setup keeps integer variables integer. For binary variables use `BinaryRandomSampling`, `TwoPointCrossover` and `BitflipMutation`. For permutations use `PermutationRandomSampling`, `OrderCrossover` and `InversionMutation`.

## Mixed variables

```python
from pymoo.core.variable import Real, Integer, Choice, Binary
from pymoo.core.mixed import MixedVariableGA

class P(ElementwiseProblem):
    def __init__(self):
        variables = {"x": Real(bounds=(0, 1)), "n": Integer(bounds=(1, 10)),
                "kind": Choice(options=["a", "b"]), "on": Binary()}
        super().__init__(vars=variables, n_obj=1)

    def _evaluate(self, X, out, *args, **kwargs):
        out["F"] = X["x"] ** 2 + X["n"] + (X["kind"] == "b") + X["on"]
```

For more than one objective with mixed variables, pass `survival=RankAndCrowding()` (from `pymoo.operators.survival.rank_and_crowding`) to `MixedVariableGA`.

## Constraints

- Inequalities: `out["G"]` with `n_ieq_constr`. Feasible when every value is 0 or less.
- Equalities: `out["H"]` with `n_eq_constr`. pymoo accepts a small tolerance. Prefer to remove an equality by substitution.
- Default handling: feasible solutions dominate infeasible ones, and infeasible ones are ranked by the total violation.
- If few solutions are feasible, try `ConstraintsAsObjective` or `ConstraintsAsPenalty` from `pymoo.constraints`, or a repair operator.
- Scale constraints so that a violation of 1 means about the same in each one.

## Termination

| Form | Meaning |
|---|---|
| `("n_gen", 200)` | Fixed number of generations |
| `("n_eval", 20000)` | Fixed number of evaluations. Use it to compare algorithms fairly |
| `DefaultMultiObjectiveTermination()` from `pymoo.termination.default` | Stops when the front stops moving |

## Parallel evaluation

For expensive `ElementwiseProblem` evaluations:

```python
from multiprocessing.pool import ThreadPool
from pymoo.parallelization.starmap import StarmapParallelization

pool = ThreadPool(8)
problem = Design(elementwise_runner=StarmapParallelization(pool.starmap))
```

Pass `**kwargs` from `__init__` to `super().__init__` so that the runner reaches the base class. Use a process pool when the evaluation holds the GIL.

## Decision making

| Method | Import | Note |
|---|---|---|
| ASF | `pymoo.decomposition.asf.ASF` | Normalize first. Pass `1 / weights` |
| Pseudo weights | `pymoo.mcdm.pseudo_weights.PseudoWeights` | `PseudoWeights(w).do(F)` returns the index closest to the weights |
| Knee point | `pymoo.mcdm.high_tradeoff.HighTradeoffPoints` | Points with high trade-off |

## Indicators

| Indicator | Import | Note |
|---|---|---|
| Hypervolume | `pymoo.indicators.hv.HV` | Needs a reference point worse than all solutions. Higher is better |
| IGD | `pymoo.indicators.igd.IGD` | Needs the true front. Lower is better |
| IGD+ | `pymoo.indicators.igd_plus.IGDPlus` | Pareto compliant form of IGD |
| GD | `pymoo.indicators.gd.GD` | Convergence only |
