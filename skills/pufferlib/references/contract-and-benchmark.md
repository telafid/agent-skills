# Contract check and benchmark

## Contract check for a Gymnasium environment

Run this on the raw environment before you wrap it.

```python
import numpy as np

def check_contract(make_env, steps=500, seeds=(0, 1)):
    env = make_env()
    first = []
    for seed in seeds:
        obs, info = env.reset(seed=seed)
        assert env.observation_space.contains(obs), f"reset obs outside space: {obs!r}"
        assert isinstance(info, dict)
        first.append(np.array(obs, copy=True))
    obs_again, _ = env.reset(seed=seeds[0])
    assert np.array_equal(obs_again, first[0]), "same seed gives different reset"

    env.action_space.seed(0)
    episodes, length = 0, 0
    for _ in range(steps):
        obs, r, terminated, truncated, info = env.step(env.action_space.sample())
        assert env.observation_space.contains(obs), f"step obs outside space: {obs!r}"
        assert np.isfinite(r), "non-finite reward"
        assert isinstance(terminated, (bool, np.bool_)) and isinstance(truncated, (bool, np.bool_))
        length += 1
        if terminated or truncated:
            episodes += 1
            length = 0
            obs, info = env.reset()
    env.close()
    return {"episodes": episodes, "open_episode_length": length}
```

- If `episodes` is 0 after many steps, the episode may never end. Add a time limit that sets `truncated`.
- `observation_space.contains` fails on a dtype mismatch. Return arrays with the declared dtype.
- Run the same check on the wrapped and vectorized environment and compare the shapes.

## Benchmark steps per second

```python
import time
import numpy as np

def sps(vecenv, steps=10_000, warmup=1_000, repeats=3):
    vecenv.reset(seed=0)
    n = vecenv.num_agents
    sample = lambda: np.stack([vecenv.single_action_space.sample() for _ in range(n)])
    for _ in range(warmup // n):
        vecenv.step(sample())
    rates = []
    for _ in range(repeats):
        t0 = time.perf_counter()
        for _ in range(steps // n):
            vecenv.step(sample())
        rates.append((steps // n) * n / (time.perf_counter() - t0))
    return float(np.median(rates)), rates
```

- Action sampling in Python can cost more than a fast environment step. Pre-generate actions when you want the pure simulation rate.
- Report the median and all repeats.
- Report this simulation rate separately from the end-to-end training SPS that the trainer prints.
- Run each configuration on the same machine with no other heavy load.

## Evaluation plan

| Item | Value |
|---|---|
| Training seeds | For example 0 to 4 |
| Evaluation seeds | Disjoint, for example 10_000 and up |
| Episodes per evaluation | Fixed, for example 50 |
| Action mode | Deterministic (argmax) or sampled. State it |
| Checkpoint rule | Fixed before you look at test scores, for example the last checkpoint |
| Baselines | Random policy, simple heuristic |
| Report | Mean return per seed, mean and spread across seeds, episode length |
