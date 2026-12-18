# Custom environments and vectorization

## Environment template

```python
import gymnasium as gym
import numpy as np
from gymnasium import spaces

class Corridor(gym.Env):
    metadata = {"render_modes": []}

    def __init__(self, length=10):
        super().__init__()
        self.length = length
        self.observation_space = spaces.Box(0.0, 1.0, shape=(1,), dtype=np.float32)
        self.action_space = spaces.Discrete(2)

    def _obs(self):
        return np.array([self.pos / self.length], dtype=np.float32)

    def reset(self, *, seed=None, options=None):
        super().reset(seed=seed)
        self.pos = int(self.np_random.integers(0, self.length // 2))
        return self._obs(), {}

    def step(self, action):
        self.pos = max(0, self.pos + (1 if action == 1 else -1))
        terminated = self.pos >= self.length
        reward = 1.0 if terminated else -0.01
        return self._obs(), reward, terminated, False, {}

gym.register(id="Corridor-v0", entry_point=Corridor, max_episode_steps=200)
```

- Use `self.np_random` for randomness. `super().reset(seed=seed)` seeds it.
- Return observations with the dtype of the space.
- Scale observations to a small range when you can.
- `max_episode_steps` at registration adds a `TimeLimit` wrapper. The wrapper sets `truncated=True`. Direct construction with `Corridor()` has no time limit.
- Do not hide the end of the episode in `info`.

## Image observations

- The default CNN expects `uint8` values from 0 to 255. SB3 divides by 255.
- Use channel-first layout `(C, H, W)` when you can. SB3 transposes channel-last images for you with `VecTransposeImage`.
- For float images that are already normalized, pass `policy_kwargs={"normalize_images": False}`.

## Dict observations

Use `"MultiInputPolicy"` for `spaces.Dict` observations.

## Vectorized environments

```python
from stable_baselines3.common.env_util import make_vec_env
from stable_baselines3.common.vec_env import SubprocVecEnv

if __name__ == "__main__":
    env = make_vec_env("Corridor-v0", n_envs=8, seed=0, vec_env_cls=SubprocVecEnv)
```

- `DummyVecEnv` runs the environments one after the other in one process. Use it for light environments.
- `SubprocVecEnv` uses one process per environment. Use it when a step is expensive. Put the creation under `if __name__ == "__main__":`.
- The vectorized API differs from Gymnasium:
  - `reset()` returns only the observations. The info dicts are in `env.reset_infos`.
  - `step()` returns `(obs, rewards, dones, infos)`. `dones` joins terminated and truncated.
  - The environments reset automatically. The last observation of an episode is in `infos[i]["terminal_observation"]`.
  - `infos[i]["TimeLimit.truncated"]` tells you that the episode ended by truncation.

## Wrappers

| Wrapper | Use |
|---|---|
| `Monitor` | Logs episode return and length. Put it on the base environment, under other wrappers |
| `VecNormalize` | Running mean and variance for observations and rewards |
| `VecFrameStack` | Stacks the last `n` observations |
| `VecVideoRecorder` | Records video. Needs `render_mode="rgb_array"` and moviepy |

Keep the same wrapper stack for training and evaluation, except for the normalization update flags.
