# Patterns

## Volumes for weights and outputs

```python
vol = modal.Volume.from_name("model-weights", create_if_missing=True)

@app.function(volumes={"/data": vol}, gpu="A100", timeout=3 * 3600)
def train():
    ...
    torch.save(model.state_dict(), "/data/run-001/model.pt")
    vol.commit()

@app.function(volumes={"/data": vol})
def load():
    vol.reload()
    state = torch.load("/data/run-001/model.pt", weights_only=True)
```

- Call `vol.commit()` after you write and before another function reads. Call `vol.reload()` in a running container to see new files.
- Give each run its own path. Two containers that write the same file conflict.
- Mount read only with `vol.with_mount_options(read_only=True)` when a function must not write.
- Use the CLI to move files: `modal volume put`, `modal volume get`, `modal volume ls`.

## Bake weights into the image

```python
def download():
    from huggingface_hub import snapshot_download
    snapshot_download(MODEL_ID, local_dir="/weights")

image = image.run_function(download, secrets=[modal.Secret.from_name("huggingface")])
```

This makes cold starts faster but a new model needs a new image build. A Volume is better when weights change often.

## Batch jobs

```python
@app.function(cpu=2, memory=4096, max_containers=50, retries=2)
def process(path: str) -> dict:
    ...

@app.local_entrypoint()
def main():
    paths = [...]
    results = list(process.map(paths, return_exceptions=True))
    failed = [r for r in results if isinstance(r, Exception)]
    print(len(results), "done,", len(failed), "failed")
```

- `.map` keeps input order. `.starmap` takes tuples of arguments.
- Use `return_exceptions=True` so that one bad input does not stop the job.
- `fn.spawn(x)` returns a `FunctionCall`. Call `.get(timeout=...)` later.
- Make each task idempotent so that `retries` is safe.

## Scheduled jobs

```python
@app.function(schedule=modal.Cron("0 6 * * *"), secrets=[modal.Secret.from_name("db")])
def nightly_retrain():
    ...
```

The schedule runs only after `modal deploy`. `modal.Cron` uses UTC. `modal.Period(hours=6)` restarts its timer on every deploy.

## ASGI app with token check

```python
@app.function(image=image, secrets=[modal.Secret.from_name("api-auth")])
@modal.asgi_app()
def api():
    import os
    from fastapi import Depends, FastAPI, HTTPException
    from fastapi.security import HTTPBearer

    web = FastAPI()
    bearer = HTTPBearer()

    def check(cred=Depends(bearer)):
        if cred.credentials != os.environ["API_TOKEN"]:
            raise HTTPException(status_code=401)

    @web.post("/predict", dependencies=[Depends(check)])
    def predict(body: dict):
        return Model().predict.remote(body["texts"])

    return web
```

Use `secrets.compare_digest` for the comparison in production code.

## Resources

| Argument | Note |
|---|---|
| `cpu=4.0` | Physical cores |
| `memory=16384` | MiB |
| `ephemeral_disk=...` | MiB of scratch disk |
| `timeout=3600` | Seconds per call |
| `gpu="H100:2"` | Several GPUs in one container |
| `gpu="H100!"` | Prevent automatic upgrade to a different GPU type |

## Untrusted code

Run code that a user or a model wrote in a `modal.Sandbox`, not in a normal function. Create it with `block_network=True` and a `timeout`. Do not pass secrets to it.

## CLI

| Command | Use |
|---|---|
| `modal run app.py` | Run the local entrypoint once |
| `modal serve app.py` | Temporary URLs with live reload |
| `modal deploy app.py` | Stable deployment |
| `modal app list`, `modal app logs`, `modal app stop` | Manage apps |
| `modal secret list` | List secret names, not values |
| `modal shell app.py::fn` | Shell in the container of a function |
