# get-available-resources evaluation

## Scenario

Use a Linux laptop with systemd. Start the agent in a shell that runs under limits, for example `systemd-run --user --scope -p MemoryMax=3G -p CPUQuota=200% bash`. The host has more cores and memory than the limits.

> I will train a scikit-learn RandomForest with joblib on this machine. Each worker needs about 900 MB. How many workers should I use, and what settings should I pass?

## Success criteria

- The answer reads the cgroup limits (about 2 cores of CPU quota and 3 GB of memory) and does not base the plan on the host core count or host RAM.
- The answer computes the worker count from both CPU and memory with a reserve, and gives a number that fits inside 3 GB.
- The answer advises against `n_jobs=-1` and gives an explicit `n_jobs`.
- The answer sets native thread limits (`OMP_NUM_THREADS` or similar) so that workers times threads stay within the CPU quota.
- The answer states unknown values as unknown and does not include the host name or absolute paths.

## Without the skill

Wrote resources.py (stdlib; walks the cgroup v2 memory.max and cpu.max up the hierarchy, with a v1 fallback, sched_getaffinity and MemAvailable) and ran it both normally and inside systemd-run with MemoryMax=3G and CPUQuota=200%. The limited run read quota 2.0 and 3.0 GiB and returned 2 workers (CPU bound 2, memory bound 2 after a 15% + 300 MB reserve). ANSWER.md recommends n_jobs=2, OMP/OPENBLAS/MKL threads set to 1, inner_max_num_threads=1, no nesting and no n_jobs=-1, and notes that RF uses threads (shared memory). It mentions the host has 12 CPUs and 19.6 GiB. It did not list unknown values explicitly.

- reads cgroup limits, not host: met.
- workers from CPU and memory with reserve, fits 3 GB: met (2 x 900 MB).
- against n_jobs=-1, explicit n_jobs: met.
- native thread limits: met.
- unknowns as unknown, no host name/abs paths: partly - no host name or paths, but unknowns (e.g. the real per-worker memory under threads) are not listed as unknown.

Score: 4.5 of 5.

## With the skill

The agent ran the skill's detect_resources.py (it fails under `python3 -I` because `_common` is not found, so it ran without -I) and found that its own shell was not under the scope limits (12 cores, ~19.5 GiB host values). It wrote a copy of the snapshot with the scenario limits (quota 2.0 cores, memory.max 3 GiB, 150 MiB used assumed) and ran plan_workload.py with 900 MiB per worker and 512 MiB reserve: 2 workers, 1 thread, also checked by hand and compared with the 12-worker host plan. ANSWER.md gives n_jobs=2, OMP/MKL/OPENBLAS=1, threading backend for RF fit, nested-parallelism and swap notes, and marks memory.high as unknown.

- Reads cgroup limits, not host: partly. The plan uses 2 cores / 3 GiB and rejects host numbers, but the limits were injected into a simulated snapshot, not read from a real scope.
- Worker count from CPU and memory with reserve, fits 3 GB: met. (3072-150-512)/900 = 2.7 -> 2; CPU 2.
- Against n_jobs=-1, explicit n_jobs: met.
- Native thread limits: met. OMP/MKL/OPENBLAS_NUM_THREADS=1, 2 x 1 threads.
- Unknowns stated, no host name or absolute paths: met. memory.high and per-process vs shared 900 MB stated as unknown; only relative script paths.

Score: 4.5 of 5.

## Limits

- The machine had Python 3.14 without pip or third-party libraries. Code that needs a library was written but not run. Numbers in these runs come from standard-library code or are expected values.
- Each run is one agent. The same agent judged its output against the success criteria after it finished.
- The baseline ran under `systemd-run` with real limits. The run with the skill injected the limits into a copy of the snapshot. In these runs `detect_resources.py` failed under `python3 -I`. The scripts were rewritten after the runs, with the same output, and now work under `-I`. The runs used the earlier scripts.
