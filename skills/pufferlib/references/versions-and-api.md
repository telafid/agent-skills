# PufferLib versions and API

## Published 3.0.0

Install in a new environment. The package is a source archive and compiles native code.

```bash
uv venv --python 3.11
uv pip install "pufferlib==3.0.0"
```

The package declares NumPy `<2`, Gymnasium `<=0.29.1` and PettingZoo `<=1.24.1`. It supports Linux and macOS. It does not pin Torch or CUDA.

### Wrappers

- `pufferlib.emulation.GymnasiumPufferEnv(env, buf=None, seed=0)` wraps one Gymnasium environment.
- `pufferlib.emulation.PettingZooPufferEnv(env, buf=None, seed=0)` wraps one PettingZoo Parallel environment.
- The wrappers flatten `Dict` and `Tuple` spaces into one array. The layout is in `env.emulated`. In the policy, recover the structure with `pufferlib.pytorch.nativize_dtype(env.emulated)` and `pufferlib.pytorch.nativize_tensor(obs, dtype)`.
- The wrapped environment exposes `single_observation_space` and `single_action_space`. Size the policy from these, not from the batched spaces.

### Vectorization

`pufferlib.vector.make(creator, env_args=None, env_kwargs=None, backend=..., num_envs=1, seed=0, **kwargs)`

| Backend | Use |
|---|---|
| `pufferlib.vector.Serial` | Debugging and exact comparisons. One process |
| `pufferlib.vector.Multiprocessing` | Speed. Shared memory between worker processes. Takes `num_workers`, `batch_size`, `zero_copy` |
| `pufferlib.PufferEnv` | A native environment that holds many agents. Use `num_envs=1` |
| `pufferlib.vector.Ray` | Distributed runs. Needs Ray. Not a local default |

Rules for `Multiprocessing`:

1. `num_envs` must be a multiple of `num_workers`.
2. `batch_size` must be a multiple of `num_envs / num_workers`.
3. With `zero_copy=True`, `num_envs` must be a multiple of `batch_size`.

The synchronous calls are `reset(seed=...)` and `step(actions)`. The asynchronous calls are `async_reset(seed)`, `recv()` and `send(actions)`.

### Native Python PufferEnv

Set `single_observation_space`, `single_action_space` and `num_agents` before you call `super().__init__(buf)`. The base class gives the buffers `observations`, `actions`, `rewards`, `terminals`, `truncations` and `masks`. Write into them in place in `reset` and `step`, and clear the old values on every step. `step` returns `(observations, rewards, terminals, truncations, infos)`, where `infos` is a list of dicts.

### Trainer

```python
from pufferlib import pufferl

args = pufferl.load_config("puffer_breakout")
vecenv = pufferl.load_env("puffer_breakout", args)
policy = pufferl.load_policy(args, vecenv)
trainer = pufferl.PuffeRL(dict(args["train"], env="puffer_breakout"), vecenv, policy)
try:
    while trainer.epoch < trainer.total_epochs:
        trainer.evaluate()   # collects training rollouts
        trainer.train()
finally:
    trainer.close()
```

CLI: `puffer train ENV_NAME --train.device cpu --train.total-timesteps 100000 --vec.backend Serial --vec.num-envs 2`. Run `puffer train ENV_NAME --help` to see the options of the installed version.

Known limits of the 3.0.0 learner:

- It allocates a truncation buffer but does not use it in the advantage targets.
- It does not mask inactive agents.
- The CLI parses booleans with `bool(string)`, so the text `False` becomes `True`. Set booleans in the INI file.
- The stock `puffer eval` path is a render loop, not a statistical evaluation.

## Native 5.0

- Build one environment from a pinned commit: `./build.sh breakout --cpu --debug` for a CPU smoke test, `./build.sh breakout --cu` for CUDA training.
- Train with `./puffer train --base.seed=42 --train.total_timesteps=100000`. Do not add an environment name. Overrides use `--section.key=value` with underscores.
- Evaluate a checkpoint with `./puffer eval checkpoints/ENV/RUN/FILE.bin --headless --base.eval_episodes=10`.
- CUDA training needs an NVIDIA GPU and the CUDA toolkit (nvcc, cuBLAS, NCCL). There is no CPU training mode.
- The C interface implements `puf_init`, `puf_reset`, `puf_step`, `puf_render`, `puf_close` and `puf_log`. Start from `ocean/minimal`.
- The interface has a terminal buffer but no truncation buffer. Decide how time limits work and test the value targets.
- The `.bin` weights are raw floats. They hold no architecture. Keep the environment INI and the policy size with each checkpoint.
- The standalone CPU runner does not use `base.seed` for the environment RNG at the reviewed commit. Check the seed wiring before you report multi-seed results.

## Historical 4.0

The config uses `[vec] total_agents`, `num_buffers`, `num_threads`. The CLI is `puffer train ENV_NAME` with `--slowly` for the Torch fallback. Use it only to maintain old projects. Pin the commit.
