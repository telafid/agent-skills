# Algorithms and tuning

These values are starting points. They do not guarantee results.

## Algorithm summary

| Algorithm | Type | Action spaces | Notes |
|---|---|---|---|
| PPO | On-policy | Box, Discrete, MultiDiscrete, MultiBinary | Stable default. Likes many parallel environments |
| A2C | On-policy | Box, Discrete, MultiDiscrete, MultiBinary | Fast per step, less stable than PPO |
| SAC | Off-policy | Box | Sample efficient for continuous control |
| TD3 | Off-policy | Box | Deterministic policy, target smoothing |
| DDPG | Off-policy | Box | Older. Prefer TD3 |
| DQN | Off-policy | Discrete | Replay buffer, epsilon-greedy exploration |
| HER | Replay buffer class | With SAC, TD3, DDPG or DQN | Goal-conditioned tasks with `Dict` observations |

sb3-contrib adds `RecurrentPPO`, `MaskablePPO`, `QRDQN`, `TQC`, `TRPO`, `ARS` and `CrossQ`.

## PPO

| Parameter | Start value | Notes |
|---|---|---|
| `n_steps` | 2048 (one env), 128 to 512 with many envs | Steps per env per update |
| `batch_size` | 64 | Must divide `n_steps * n_envs` |
| `n_epochs` | 10 | Fewer for noisy tasks |
| `learning_rate` | 3e-4 | Use a linear schedule for long runs |
| `gamma` | 0.99 | 0.995 to 0.999 for long horizons |
| `gae_lambda` | 0.95 | |
| `clip_range` | 0.2 | |
| `ent_coef` | 0.0 | 0.01 for more exploration on discrete tasks |

## SAC

| Parameter | Start value |
|---|---|
| `learning_rate` | 3e-4 |
| `buffer_size` | 1_000_000 (reduce when memory is short) |
| `batch_size` | 256 |
| `learning_starts` | 100 to 10_000 |
| `tau` | 0.005 |
| `ent_coef` | `"auto"` |
| `train_freq`, `gradient_steps` | 1, 1 |

## DQN

| Parameter | Start value |
|---|---|
| `learning_rate` | 1e-4 |
| `buffer_size` | 100_000 to 1_000_000 |
| `learning_starts` | 1_000 to 50_000 |
| `exploration_fraction` | 0.1 |
| `exploration_final_eps` | 0.01 to 0.05 |
| `target_update_interval` | 1_000 to 10_000 |

## Tuning rules

1. Change one thing at a time. Run at least 3 seeds per setting.
2. Normalize observations (`VecNormalize`) when their scales differ a lot.
3. Keep rewards in a moderate range. Very large rewards make value learning unstable.
4. Increase the training budget before you change many hyperparameters. Many tasks need millions of steps.
5. For tuning at scale, use Optuna with RL Zoo. Select on evaluation seeds and report on separate test seeds.

## Learning rate schedule

```python
def linear_schedule(start):
    def schedule(progress_remaining):  # goes from 1 to 0
        return progress_remaining * start
    return schedule

model = PPO("MlpPolicy", env, learning_rate=linear_schedule(3e-4))
```
