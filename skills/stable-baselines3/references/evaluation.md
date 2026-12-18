# Evaluation and reward curves

## Evaluate a trained model

```python
from stable_baselines3 import PPO
from stable_baselines3.common.env_util import make_vec_env
from stable_baselines3.common.evaluation import evaluate_policy

def final_test(path, seed, n_episodes=20):
    env = make_vec_env("CartPole-v1", n_envs=1, seed=50_000 + seed)
    model = PPO.load(path, env=env, device="cpu")
    mean_r, std_r = evaluate_policy(model, env, n_eval_episodes=n_episodes, deterministic=True)
    env.close()
    return mean_r

per_seed = [final_test(f"logs/seed{s}/final", s) for s in range(5)]
```

- Use seeds for the final test that you did not use for training or for checkpoint selection.
- `evaluate_policy` returns the mean and the standard deviation over episodes. Keep the per-seed means and report their mean and spread.
- With `VecNormalize`, load the saved statistics into the test environment, then set `env.training = False` and `env.norm_reward = False`.
- With `deterministic=True`, the policy takes its most probable action. State which mode you used.

## A random baseline

```python
import gymnasium as gym
import numpy as np

def random_return(env_id, episodes=20, seed=0):
    env = gym.make(env_id)
    env.action_space.seed(seed)
    totals = []
    for ep in range(episodes):
        obs, info = env.reset(seed=seed + ep)
        done, total = False, 0.0
        while not done:
            obs, r, terminated, truncated, info = env.step(env.action_space.sample())
            total += r
            done = terminated or truncated
        totals.append(total)
    env.close()
    return float(np.mean(totals))
```

## Read the EvalCallback log

`EvalCallback(log_path=...)` writes `evaluations.npz` with these arrays:

| Key | Shape | Content |
|---|---|---|
| `timesteps` | `(n_evals,)` | Environment steps at each evaluation |
| `results` | `(n_evals, n_eval_episodes)` | Episode returns |
| `ep_lengths` | `(n_evals, n_eval_episodes)` | Episode lengths |

## Plot the evaluation curve across seeds

```python
import numpy as np
import matplotlib.pyplot as plt

seeds = range(5)
runs = [np.load(f"logs/seed{s}/eval/evaluations.npz") for s in seeds]
steps = runs[0]["timesteps"]
n = min(len(r["timesteps"]) for r in runs)
curves = np.array([r["results"][:n].mean(axis=1) for r in runs])

fig, ax = plt.subplots(figsize=(6, 4), layout="constrained")
for s, c in zip(seeds, curves):
    ax.plot(steps[:n], c, color="0.7", linewidth=1)
ax.plot(steps[:n], curves.mean(axis=0), color="#0072B2", linewidth=2, label="Mean of 5 seeds")
ax.fill_between(steps[:n], curves.min(axis=0), curves.max(axis=0),
                color="#0072B2", alpha=0.2, label="Min to max over seeds")
ax.set(xlabel="Environment steps", ylabel="Evaluation return (10 episodes)")
ax.legend()
fig.savefig("reward_curve.png", dpi=200)
plt.close(fig)
```

- Plot steps on the x axis, not wall time or update count.
- Show each seed. A mean alone hides seeds that failed.
- Label the band. A band of one standard deviation over seeds, a min to max band and a bootstrap interval are different things.

## Training curve from Monitor files

`load_results(log_dir)` and `ts2xy(df, "timesteps")` from `stable_baselines3.common.results_plotter` read the `monitor.csv` files. The training curve uses exploration noise and the training seeds. Show it as a diagnostic, not as the result.

## Report

- Algorithm and policy, hyperparameters that differ from the defaults
- Total steps, number of seeds, evaluation episodes and frequency
- Deterministic or stochastic evaluation
- Wrapper stack, including normalization and frame stacking
- Final test result per seed and across seeds
- Random and heuristic baselines
