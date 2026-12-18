---
name: modal
description: Deploy and run Python on Modal when the user asks to serve a model on a cloud GPU, create a web endpoint with modal.fastapi_endpoint or asgi_app, run batch jobs with .map, schedule a cron job, store weights in a Volume, pass API keys with modal.Secret, or reduce cold starts and cost.
---

# Deploy ML workloads on Modal

Modal runs decorated Python functions in containers in the cloud. Each GPU second costs money, and each cold start reloads the model. Design the app so that the model loads one time per container, secrets stay out of code and images, and endpoints have authentication.

## 1. Check access and cost first

1. Check for an existing Modal profile (`modal profile current`) or for `MODAL_TOKEN_ID` and `MODAL_TOKEN_SECRET`. Report only whether they exist. Do not print them or read other environment variables.
2. If there is no profile, ask the user to run `modal setup`. Do not create accounts or tokens yourself.
3. Tell the user that GPU runs are billed. Start with `modal run` on a small input before `modal deploy`.

## 2. Build a pinned image

```python
import modal

app = modal.App("sentiment-api")
image = (
    modal.Image.debian_slim(python_version="3.11")
    .uv_pip_install("torch==2.5.1", "transformers==4.46.3", "fastapi[standard]==0.115.6")
    .env({"HF_HOME": "/cache"})
)
cache = modal.Volume.from_name("hf-cache", create_if_missing=True)
```

- Pin every package version. Unpinned images change on the next build.
- Import heavy libraries inside the function or under `with image.imports():`. The local machine then does not need them.
- Add local code with `image.add_local_python_source("my_pkg")` or `add_local_dir`.
- Do not download weights at import time. Cache them in a Volume, or bake them into the image with `Image.run_function`.

## 3. Load the model one time per container

```python
@app.cls(gpu="L4", image=image, volumes={"/cache": cache},
         secrets=[modal.Secret.from_name("huggingface")],
         scaledown_window=300, timeout=600)
class Model:
    @modal.enter()
    def load(self):
        from transformers import pipeline
        self.pipe = pipeline("text-classification", model=MODEL_ID, device=0)
        cache.commit()

    def _run(self, texts: list[str]):
        return self.pipe(texts[:256], batch_size=32)

    @modal.method()
    def predict(self, texts: list[str]):
        return self._run(texts)

    @modal.fastapi_endpoint(method="POST", requires_proxy_auth=True)
    def web(self, body: dict):
        return self._run(body["texts"])
```

- Put model loading in `@modal.enter()`. A load inside the request handler runs on every request.
- Share logic through a plain helper method. A `.remote()` call from inside the class would start a new call.
- Call the class from Python with `Model().predict.remote(["text"])`.
- Choose the GPU by memory need. `T4` or `L4` fit small models, `L40S` fits mid-size inference, `A100` or `H100` fit large models and training. Pass a list such as `gpu=["L40S", "A100"]` to accept a fallback. Use a string, not the old `modal.gpu` objects.

## 4. Handle secrets

- Create secrets in the dashboard or with `modal secret create huggingface HF_TOKEN=...`. The user runs this command, not you, because it contains the value.
- Read them as environment variables inside the function: `os.environ["HF_TOKEN"]`.
- Never put a token in code, in `Image.env`, in a build command or in a log line. Values baked into an image stay in every layer.
- `modal.Secret.from_dotenv()` reads a local `.env`. Use it only when the user asks, and keep `.env` out of git.

## 5. Protect web endpoints

A deployed endpoint has a public URL. Add authentication:

- `requires_proxy_auth=True` makes Modal check `Modal-Key` and `Modal-Secret` headers from a proxy auth token.
- Or check a bearer token from a Secret in a FastAPI dependency inside `@modal.asgi_app()`.

Validate the input size and type. Set `timeout` on the function. Use `@modal.concurrent(max_inputs=n)` when one container can serve several requests at once, for example with an async server or dynamic batching.

## 6. Control scale and cost

| Setting | Effect |
|---|---|
| `min_containers=1` | One warm container, no cold start, billed all the time |
| `scaledown_window=300` | Idle seconds before a container stops |
| `max_containers=n` | Upper limit on parallel containers and on cost |
| `buffer_containers=n` | Extra warm capacity during bursts |
| `@modal.batched(max_batch_size=32, wait_ms=50)` | Group single requests into GPU batches |

Keep `min_containers=0` unless the user needs low latency. Use `fn.map(inputs)` for batch jobs and `fn.spawn(x)` for work that runs in the background.

## 7. Verify

1. `modal run app.py` with a small input. Check the output and the logs.
2. `modal serve app.py` for a temporary URL with live reload. Call it with `curl` and check that a request without credentials gets 401 or 403.
3. Check the cold start time and the warm latency in the logs.
4. `modal deploy app.py` for the stable URL. Run `modal app list` and `modal app logs <app-name>` to check it.

More patterns (Volumes, schedules, batch jobs, sandboxes for untrusted code) are in [patterns](references/patterns.md).
