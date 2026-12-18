---
name: pufferlib
description: Use PufferLib for fast reinforcement learning when the user asks to vectorize Gymnasium or PettingZoo environments, wrap an environment for PufferLib, train with PuffeRL or the puffer CLI, write a native Ocean environment, benchmark steps per second or evaluate a PufferLib policy.
---

# Fast RL with PufferLib

PufferLib makes environment simulation and PPO training fast. Its API changed a lot between versions. Select the version first. Then check the environment contract, vectorize, benchmark and evaluate on separate environments.

## Select the version first

| Profile | What it is | Use it for |
|---|---|---|
| `pufferlib==3.0.0` (PyPI) | Python package, source build. Needs NumPy below 2, Gymnasium up to 0.29.1, PettingZoo up to 1.24.1 | Wrap existing Gymnasium or PettingZoo environments. Torch PuffeRL trainer |
| Native 5.0 (source) | C and CUDA environments, `./build.sh ENV` then `./puffer train` | Very high throughput on NVIDIA GPUs. CPU builds can evaluate only, not train |
| 4.0 (source, historical) | C Ocean interface with a Torch fallback | Old projects only |

Ask the user which profile they need when it is not clear. Do not mix the config names or the CLI of two profiles. Pin the version or the commit hash. Install in a separate environment, because the 3.0 pins conflict with current NumPy and Gymnasium.

Read [Versions and API](references/versions-and-api.md) for the install commands, the 3.0 Python API and the 5.0 native contract.

## Check the environment contract

Do this before you add PufferLib. A broken environment gives fast but wrong training.

1. `reset(seed=..., options=...)` returns `(obs, info)`. `step(action)` returns `(obs, reward, terminated, truncated, info)`.
2. Every observation is inside `observation_space`, with the declared shape and dtype. Every reward is a finite number.
3. `terminated` means a terminal state of the task. `truncated` means a time limit. Keep the two flags separate. A truncated episode can bootstrap the value. A terminated episode cannot.
4. The same seed gives the same first observations. Different seeds give different ones.
5. The environment resets correctly after an episode ends, and `close()` releases resources.

Read [Contract check and benchmark](references/contract-and-benchmark.md) for a short checker that you can run on any Gymnasium environment.

## Wrap and vectorize (3.0)

```python
import gymnasium
import pufferlib.emulation
import pufferlib.vector

def make_env(buf=None, seed=0):
    env = gymnasium.make("CartPole-v1")
    return pufferlib.emulation.GymnasiumPufferEnv(env=env, buf=buf, seed=seed)

vecenv = pufferlib.vector.make(make_env, backend=pufferlib.vector.Serial, num_envs=4, seed=42)
```

1. Start with the `Serial` backend. Check the shapes of the observations, rewards, terminals and truncations that come back.
2. Move to `Multiprocessing` only after the serial run is correct. Set `num_envs`, `num_workers` and `batch_size` explicitly. `num_envs` must be a multiple of `num_workers`.
3. For multi-agent environments, the batch size counts agent slots, not environments. Check the masks for inactive agents.
4. Use `PettingZooPufferEnv` for a PettingZoo Parallel environment.
5. Pass the creator function, not a dotted import string.

## Benchmark throughput

1. Measure steps per second (SPS) with a warm-up, a fixed number of steps and at least three repeats.
2. Report the environment SPS and the end-to-end training SPS separately. A fast simulator does not mean fast training.
3. Change one setting at a time: backend, `num_envs`, `num_workers`, `batch_size`.
4. Record the CPU, the GPU and the settings.

## Train

- 3.0: use the `puffer train ENV_NAME` CLI with section overrides such as `--train.total-timesteps`, or use `pufferlib.pufferl.PuffeRL(train_config, vecenv, policy)` and call `evaluate()` and `train()` in a loop.
- 5.0: `./build.sh ENV --cu` then `./puffer train --base.seed=42 --train.total_timesteps=...`. The environment is compiled into the binary.
- Seed Python, NumPy and Torch before you build the policy. The config seed alone does not seed the initial weights in 3.0.
- The 3.0 learner does not use the truncation flags and does not mask inactive agents. If your task depends on time-limit bootstrapping or on agents that leave, test this or use another trainer.
- Record the full resolved config, the version or commit and the seed.

## Evaluate on separate environments

`trainer.evaluate()` in 3.0 collects training rollouts. It is not a held-out evaluation.

1. Build new environment instances with seeds that training did not use.
2. Turn off learning, exploration noise that you do not want to measure, and normalization updates.
3. Run a fixed number of complete episodes. Count returns with the correct terminated and truncated handling.
4. Train several seeds. Report the result per seed and across seeds.
5. Compare with a random policy.
6. Plot the evaluation return against environment steps, one line per seed.

## Safety defaults

- Keep logging local. W&B sends config, metrics and, in 3.0, the model at the end of the run. Ask the user before you turn it on. Read the API key from `WANDB_API_KEY` only and never print it.
- A checkpoint loaded with `torch.load` can run code. Load only checkpoints that you trust. Record the SHA-256 hash and the config of each checkpoint. Do not evaluate `latest`. Use the exact file.
- Build native environments from a pinned commit. Read `build.sh` before you run it, because it downloads dependencies.
