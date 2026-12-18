---
name: stable-baselines3
description: Train and evaluate reinforcement learning agents with Stable Baselines3 when the user asks to use PPO, SAC, DQN, TD3, A2C or DDPG, train on a Gymnasium or custom environment, plot reward or learning curves, tune RL hyperparameters, or check whether an RL agent learned.
---

# Train and evaluate RL agents with Stable Baselines3

A short training run that prints a high reward proves little. Check the environment first, evaluate on a separate environment, and use several seeds before you claim that an agent learned.

## Check the environment first

1. Run the checker on every custom environment before you train:

```python
from stable_baselines3.common.env_checker import check_env
check_env(MyEnv(), warn=True)
```

2. Fix every warning. The common ones:
   - The observation dtype or shape does not match `observation_space`. Return `np.array(..., dtype=np.float32)` for a `float32` Box.
   - `reset` must accept `seed` and `options`, call `super().reset(seed=seed)` and return `(obs, info)`.
   - `step` must return `(obs, reward, terminated, truncated, info)`.
   - A `Discrete` space must start at 0.
3. Check the episode end. `terminated` means the task reached a terminal state. `truncated` means a time limit or another outside cutoff. Add a time limit (`gymnasium.wrappers.TimeLimit` or `max_episode_steps` at registration) when an episode can run forever.
4. `check_env` checks the API only. It does not check that the reward is correct or that the task is learnable. Run a random policy and a simple scripted policy and compare their returns.
5. Normalize a continuous action space to `[-1, 1]` and scale it inside the environment.

## Select the algorithm

| Action space | First choice | Other options |
|---|---|---|
| Discrete | PPO | DQN, A2C |
| Continuous (Box) | SAC | TD3, PPO |
| MultiDiscrete, MultiBinary | PPO | A2C |
| Goal-conditioned, sparse reward | SAC or TD3 with `HerReplayBuffer` | |
| Partial observability | `RecurrentPPO` (sb3-contrib) | Frame stacking |
| Invalid actions | `MaskablePPO` (sb3-contrib) | |

Start with the default hyperparameters or the RL Zoo values for a similar task. Read [Algorithms and tuning](references/algorithms.md) before you tune.

## Train with monitoring

```python
from stable_baselines3 import PPO
from stable_baselines3.common.env_util import make_vec_env
from stable_baselines3.common.callbacks import EvalCallback

def train(seed, total=100_000, n_envs=4):
    train_env = make_vec_env("CartPole-v1", n_envs=n_envs, seed=seed,
                             monitor_dir=f"logs/seed{seed}/train")
    eval_env = make_vec_env("CartPole-v1", n_envs=1, seed=10_000 + seed)
    cb = EvalCallback(eval_env, n_eval_episodes=10, eval_freq=max(5_000 // n_envs, 1),
                      log_path=f"logs/seed{seed}/eval",
                      best_model_save_path=f"logs/seed{seed}/best", deterministic=True)
    model = PPO("MlpPolicy", train_env, seed=seed, device="cpu", verbose=0)
    model.learn(total_timesteps=total, callback=cb)
    model.save(f"logs/seed{seed}/final")
    return model
```

- `eval_freq` counts calls of the callback, one per vectorized step. With `n_envs` environments, divide the step interval by `n_envs`.
- Give the evaluation environment its own seed. Do not evaluate on the training environment.
- `make_vec_env` wraps each environment with `Monitor`. When you build environments yourself, wrap them with `Monitor` so that episode returns and lengths are logged. Without it, the reward curve and `evaluate_policy` can report wrapped or partial rewards.
- Use `device="cpu"` for `MlpPolicy` on small environments. It is often faster than a GPU.
- `total_timesteps` is a lower bound. The run can go slightly past it.

## Evaluate

1. Train 3 to 10 seeds. RL results vary a lot between seeds.
2. For each seed, run `evaluate_policy(model, eval_env, n_eval_episodes=..., deterministic=True)` on a separate environment with new seeds.
3. Report the mean and the spread of the per-seed means. The standard deviation over episodes of one seed is not uncertainty across training runs.
4. Compare with a random policy and, if possible, a simple heuristic policy.
5. When you select a checkpoint with `EvalCallback`, run a final test on other seeds. The best evaluation score is biased upward.
6. State: algorithm, total steps, seeds, episodes per evaluation, deterministic or stochastic actions, wrappers and reward unit.

## Plot reward curves

Plot the evaluation return against environment steps, one line per seed, plus the mean across seeds with a band. Label the band (for example "min to max over 5 seeds"). Read [Evaluation and reward curves](references/evaluation.md) for the plot code and the `Monitor` log format.

## Normalization and saving

- With `VecNormalize`, save its statistics next to the model (`vec_env.save("vecnormalize.pkl")`).
- For evaluation, load the statistics into a new environment and set `training = False` and `norm_reward = False`. Do not update the statistics on evaluation episodes.
- `model.save` does not save the replay buffer. Use `save_replay_buffer` when you continue off-policy training. Continue with `learn(..., reset_num_timesteps=False)`.
- Load only model files that you trust. They contain pickled data.

## Common failures

| Symptom | Check |
|---|---|
| Reward flat at the random level | Reward sign and scale, observation content, episode never ends, learning rate |
| Reward rises then collapses | Learning rate too high, missing observation normalization, too few steps per update |
| Good training reward, bad evaluation | Evaluation uses stochastic actions or another wrapper stack, or overfit to training seeds |
| Off-policy run uses too much memory | Reduce `buffer_size` |

Read [Custom environments and vectorization](references/environments.md) for the environment template, `SubprocVecEnv` and the vectorized API.
