---
name: get-available-resources
description: Detect the real CPU, memory, disk and GPU limits of the current process before a heavy job, when the user asks how many workers or threads to use, why a job runs out of memory in a container, Docker, Kubernetes or Slurm, whether a GPU is available, or how to size n_jobs, Dask workers or batch size for this machine.
---

# Detect real resource limits before heavy work

The host can show 64 cores and 256 GB while the container may use 2 cores and 4 GB. `os.cpu_count()`, `free`, `nproc` and `nvidia-smi` report what is visible, not what is allowed. Plans based on visible numbers cause out-of-memory kills and CPU throttling.

## 1. When to run

Run the detector when:

- the user asks about resources, worker counts, `n_jobs`, threads or batch sizes,
- a job will use many processes, much memory or a GPU,
- a job failed with an out-of-memory kill (exit code 137, "Killed") or ran very slowly in a container.

Do not run it for small tasks. Do not run stress tests, benchmarks or large allocations to "measure" capacity.

## 2. Run the detector

Run from this skill directory. The script uses the standard library, reads `/proc` and cgroup v2 files on Linux, `sysctl` on macOS, and calls `nvidia-smi`, `amd-smi` or `rocm-smi` only if they exist. It makes no network calls and prints JSON to stdout.

```bash
python3 scripts/detect_resources.py
python3 scripts/detect_resources.py --skip-accelerators          # faster, no GPU queries
python3 scripts/detect_resources.py --output resource-snapshot.json
```

psutil is optional. If it is installed, the script uses it for physical cores, affinity and swap.

## 3. Read the snapshot

Read the effective values first. Use host values only as context.

| Field | Meaning |
|---|---|
| `cpu.effective.capacity_cores` | Smallest observed CPU limit (affinity, cpuset, cgroup quota, Slurm). Can be fractional. |
| `cpu.effective.worker_ceiling` | Safe upper bound for CPU process workers |
| `cpu.cgroup_v2.quota_cores` | CPU time quota. 1.5 means 1.5 cores of time, not 1.5 physical cores. |
| `cpu.host.logical` | What the host shows. Not a limit for this process. |
| `memory.effective.hard_limit_bytes` | Smallest hard memory limit (cgroup `memory.max`, Slurm, host total) |
| `memory.effective.available_bytes` | Memory that this process can still use, by the most restrictive source |
| `memory.effective.pressure_threshold_bytes` | cgroup `memory.high`. Above it the kernel throttles the process. |
| `memory.model` | `unified_cpu_gpu` on Apple silicon. Do not add GPU memory to RAM. |
| `accelerators.devices` | GPU candidates seen by management tools |
| `accelerators.runtime_usable_devices` | Always null. The detector does not prove that a framework can use a GPU. |
| `warnings`, `completeness`, `provenance` | Probes that failed. A null value means unknown, not unlimited. |

For more field rules and platform notes, read [Snapshot fields](references/snapshot-fields.md).

## 4. Plan the workload

Use the planner to turn the snapshot into a worker plan. It runs no work.

```bash
python3 scripts/detect_resources.py --output resource-snapshot.json
python3 scripts/plan_workload.py resource-snapshot.json --workload cpu \
  --tasks 200 --memory-per-worker-mib 2048 --reserve-memory-mib 1024
```

- `--workload cpu|mixed|io` selects the heuristic. I/O plans allow some oversubscription.
- `--accelerator none|any|cuda|rocm|metal` asks for a GPU candidate.
- `recommendation.status: insufficient_memory` means that one worker does not fit. Do not launch.
- `review_required` means that a key value is unknown. Ask the user or use a conservative value.
- Use `suggested_workers` together with `threads_per_worker`.

If you cannot run the script, compute by hand: workers equal the minimum of the effective cores and `(available memory minus reserve) / memory per worker`, rounded down.

## 5. Apply the plan

- Set native thread counts so that processes multiplied by threads do not exceed the effective cores: `OMP_NUM_THREADS`, `MKL_NUM_THREADS`, `OPENBLAS_NUM_THREADS`, and `torch.set_num_threads`.
- Pass the worker count explicitly: `n_jobs` in scikit-learn and joblib, `n_workers` and `memory_limit` in `dask.distributed.LocalCluster`, `num_workers` in a PyTorch `DataLoader`.
- Do not use `n_jobs=-1` in a container. It reads the host count in many libraries.
- For a GPU, run the official check of the framework in the same environment, for example `torch.cuda.is_available()` and a small tensor on the device. A GPU in `nvidia-smi` can still be blocked by the container or a driver mismatch.
- Check disk space for temporary and output files on each target filesystem. The snapshot covers only the working directory filesystem.

## 6. Report

State the effective cores, the effective memory limit, the GPU status (candidate or verified by the framework), the chosen workers and threads, and every unknown value with its assumption. Do not include host names, paths, job IDs or device UUIDs in the report.
