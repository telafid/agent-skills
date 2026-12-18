# Snapshot fields

## Bundled scripts

| Script | Purpose |
|---|---|
| `scripts/detect_resources.py` | Collects the snapshot. Flags: `--output FILE.json`, `--force`, `--skip-accelerators`. |
| `scripts/plan_workload.py` | Turns a snapshot into a worker plan. Flags: `--workload`, `--tasks`, `--workers`, `--memory-per-worker-mib`, `--reserve-memory-mib`, `--accelerator`, `--output`. |
| `scripts/snapshot_tools.py` | `validate FILE` checks a snapshot. `diff BEFORE AFTER` compares two snapshots. |
| `scripts/_common.py` | Shared helpers. Not a command. |

`--output` accepts only one `.json` file name in the current directory. It writes with mode 0600 and refuses to overwrite without `--force`.

## CPU

Keep these values apart:

- Host logical CPUs: what the system shows.
- Host physical cores: null when unknown. Never guess it from the logical count.
- Process affinity: the CPUs where the process may run.
- cgroup cpuset: the CPUs allowed to the container.
- cgroup quota: CPU time per period. Limits bandwidth, not placement.
- Slurm allocation: from `SLURM_CPUS_PER_TASK` and related variables, when the scope is clear.
- Effective capacity: the smallest positive value of the above.

## Memory

- Host total and available memory.
- cgroup `memory.max` (hard limit, the out-of-memory killer acts here) and `memory.current`.
- cgroup `memory.high` (throttle threshold, not a hard limit).
- Slurm memory allocation.
- Effective hard limit and effective available memory: the most restrictive known source.

On Apple silicon, CPU and GPU share one memory pool. Never add GPU memory to RAM.

## Accelerators

A device in the snapshot is a candidate: NVIDIA for CUDA, AMD for ROCm, Apple GPU for Metal. Visibility does not prove:

1. permission from the scheduler or container,
2. access to the device node,
3. a compatible driver and runtime,
4. a compatible framework build,
5. support for the needed operations and data types.

Confirm with the framework in the target environment. Visibility variables such as `CUDA_VISIBLE_DEVICES` are summarized but their values are not printed.

## Disk

The snapshot shows capacity and free bytes of the filesystem of the working directory only. Quotas can be stricter. Check each other filesystem (scratch, cache, output) from its own directory.

## Platforms

- Linux: reads `/proc` and cgroup v2. cgroup v1 limits are not measured, and the result says unknown.
- macOS: uses fixed `sysctl` keys and `system_profiler` for displays.
- Windows: install psutil for physical cores, affinity and available memory.
- Slurm: reads an allowlist of allocation variables. It never prints job IDs, node names or paths.

## Unknown values

A null field means that the probe failed or does not apply. Read `warnings` and `provenance` for the reason. Never treat unknown as unlimited.
