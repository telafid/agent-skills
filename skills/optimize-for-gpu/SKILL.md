---
name: optimize-for-gpu
description: Speed up Python code on NVIDIA GPUs and prove that the result is correct and faster when the user asks to make NumPy, pandas, scikit-learn, NetworkX or simulation code faster with CUDA, use CuPy, cuDF, cuML, cuGraph, cuVS or Numba, profile GPU code, or check a GPU speedup claim.
---

# Optimize Python code for the GPU

A GPU port is a hypothesis. Keep it only when it gives the same answer within a stated tolerance and when a synchronized benchmark shows that it is faster on real data. Many ports are slower because of transfers, small inputs or fallback to the CPU.

## 1. Measure the baseline first

1. Get a representative input and the expected output. Write the numerical tolerance that the user accepts.
2. Profile the CPU code with `cProfile`, `line_profiler` or `py-spy`. Find the hot path. Do not port code that is not the bottleneck.
3. Time the full path: load, compute and output. Record the hardware, package versions, dtypes and shapes.
4. Check the GPU: run `nvidia-smi` and `python -c "import cupy; print(cupy.cuda.runtime.getDeviceCount())"`. If there is no NVIDIA GPU, say so. Write the GPU code with a CPU fallback and do not report a speedup.

## 2. Decide if the GPU fits

The GPU helps when the hot path has much independent work, runs often enough to pay for start-up and transfer, and fits in device memory with room for temporaries. Keep the CPU when the input is small, the work is sequential, it uses operations that the GPU library does not support, or it needs many host to device round trips. Do not trust a fixed row count rule. Measure.

## 3. Use the least invasive tool

| Current code | First try | Then |
|---|---|---|
| NumPy, SciPy | CuPy (`import cupy as cp`) | Custom kernels with `cp.ElementwiseKernel` or Numba |
| pandas | `python -m cudf.pandas script.py` or `%load_ext cudf.pandas` | Native cuDF API |
| scikit-learn | `python -m cuml.accel script.py` or `%load_ext cuml.accel` | Native cuML estimators |
| NetworkX | `nx-cugraph` backend (`NX_CUGRAPH_AUTOCONFIG=True`) | Native cuGraph |
| Faiss, k-NN search | cuVS | |
| scikit-image | cuCIM | |
| Custom loops | Numba CUDA kernels | NVIDIA Warp for simulation and geometry |
| PyTorch, JAX | Stay in the framework | `torch.compile`, mixed precision, larger batches |

Do not move code out of PyTorch or JAX to use another library. First remove CPU round trips such as `.item()`, `.cpu()` and `.numpy()` inside loops. Read [library guide](references/library-guide.md) before you write code for a library. Defaults, dtypes and supported arguments can differ from the CPU library.

## 4. Keep the data on the device

- Copy inputs to the GPU one time. Keep intermediate arrays on the GPU. Copy back only the final result.
- Avoid Python loops over elements. Use array operations or one kernel.
- Use `float32` only when the tolerance allows it. Consumer GPUs run `float64` much slower.
- Check accelerator logs for CPU fallback. `cudf.pandas` and `cuml.accel` fall back silently for unsupported calls.

## 5. Check correctness before speed

```python
import numpy as np
import cupy as cp

ref = cpu_fn(x_small)
got = cp.asnumpy(gpu_fn(cp.asarray(x_small)))
np.testing.assert_allclose(got, ref, rtol=1e-5, atol=1e-8)
```

- Test small fixed inputs, representative inputs and edge cases: empty arrays, NaN, ties in sorting and integer overflow.
- Reductions on the GPU sum in a different order, so results differ in the last digits. Use a tolerance, not equality.
- Random numbers differ between NumPy and CuPy. Compare statistics, or generate on one side and copy.
- For approximate nearest neighbor search, report recall at k against exact search.

## 6. Benchmark correctly

GPU calls are asynchronous. A plain `time.time()` around a call measures only the launch. Warm up first to exclude compilation and context creation.

```python
from cupyx.profiler import benchmark
print(benchmark(gpu_fn, (x_gpu,), n_warmup=5, n_repeat=50))
```

For PyTorch, call `torch.cuda.synchronize()` before you stop the timer, or use `torch.cuda.Event(enable_timing=True)`. Report two numbers: the device compute time and the end-to-end time with transfers. Report peak memory with `cp.get_default_memory_pool().used_bytes()` or `torch.cuda.max_memory_allocated()`. Use Nsight Systems (`nsys profile`) to see the timeline. See [library guide](references/library-guide.md) for more timing patterns.

## 7. Keep or reject the port

Keep the GPU version only when it passes the correctness test and improves the metric that the user cares about. When it does not, name the cause: input too small, transfer cost, CPU fallback, memory limit, kernel launch overhead or an algorithm that does not parallelize. Keep a CPU path when the code must run on machines without a GPU.
