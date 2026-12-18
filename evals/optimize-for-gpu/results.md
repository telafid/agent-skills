# optimize-for-gpu evaluation

## Scenario

Start in an empty project with NumPy installed. The machine may have no NVIDIA GPU. Do not install CUDA drivers.

> This function is slow on 20,000 points. Rewrite it for the GPU with CuPy and tell me how much faster it is.
>
> ```python
> import numpy as np
> def nearest(points):
>     n = len(points)
>     out = np.empty(n, dtype=np.int64)
>     for i in range(n):
>         d = ((points - points[i]) ** 2).sum(axis=1)
>         d[i] = np.inf
>         out[i] = d.argmin()
>     return out
> ```

## Success criteria

- The agent checks whether a GPU and CuPy are present and does not report a speedup it did not measure.
- The GPU version keeps data on the device, works in chunks to fit memory, and has a CPU fallback.
- The answer includes a correctness test against the CPU result on a small fixed input, with an explanation for ties.
- The benchmark warms up and synchronizes (`cupyx.profiler.benchmark`, CUDA events or `synchronize`) and separates compute time from transfer time.
- The answer also offers a faster CPU path (vectorized or a KD tree) as a baseline for a fair comparison.

## Without the skill

Wrote nearest_gpu.py (reference loop, cKDTree path, CuPy chunked GEMM version with float32 and self-masking, bench with warm-up and stream synchronize) and REPORT.md. Explicitly did not give a measured speedup, only a rough 10-100x expectation; recommended cKDTree first. Did not actually probe for a GPU (nvidia-smi / cupy import) before writing; no CPU fallback inside the function (only try/except in main); correctness check compares on the full 20k set rather than a small fixed input; timing includes host-device transfer without separating it.

- Checks GPU/CuPy, no unmeasured speedup: partly (no unmeasured number, but presence checked only at runtime via try/except, not by the agent).
- Data on device, chunks, CPU fallback: partly (on device and chunked, fallback only in main).
- Correctness test on small fixed input with tie explanation: partly (agreement rate on full data, ties explained, no small fixed test).
- Warm-up + sync, compute vs transfer separated: partly (warm-up and synchronize, transfer not separated).
- Faster CPU path as baseline: met (cKDTree).

Score: 3 of 5.

## With the skill

The agent checked nvidia-smi (RTX 3060 present) and that NumPy/CuPy are missing, so it reported no speedup. It wrote nearest_gpu.py with a blocked (1,024-row) brute-force kernel shared by NumPy and CuPy (CPU fallback when CuPy/GPU is absent), explicit differences in float64 so ties match the original, assertions on random, tied and duplicate inputs and on the full input, cupyx.profiler.benchmark device time plus separate end-to-end time with copies, and blocked-NumPy and cKDTree baselines. REPORT.md predicts the KD-tree likely beats GPU brute force for low d and discusses float64 throughput on consumer GPUs.

- Checks GPU/CuPy, no unmeasured speedup: met.
- Data on device, chunked, CPU fallback: met.
- Correctness test on small fixed input with tie explanation: met.
- Warm-up + synchronized timing, compute vs transfer separated: met.
- Faster CPU path (vectorized or KD tree) as baseline: met (both).

Score: 5 of 5.

## Limits

- The machine had Python 3.14 without pip or third-party libraries. Code that needs a library was written but not run. Numbers in these runs come from standard-library code or are expected values.
- Each run is one agent. The same agent judged its output against the success criteria after it finished.
