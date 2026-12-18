# Library guide

## Install

Match the CUDA major version of the driver. Run `nvidia-smi` and read the CUDA version in the header. RAPIDS runs on Linux and WSL2 only.

```bash
pip install cupy-cuda12x                      # CuPy for CUDA 12
pip install cudf-cu12 cuml-cu12 nx-cugraph-cu12 --extra-index-url=https://pypi.nvidia.com
pip install numba-cuda
```

## CuPy

- `cp.asarray(np_array)` copies to the device. `cp.asnumpy(x)` or `x.get()` copies back.
- Most NumPy functions exist with the same name. `cupyx.scipy` covers parts of SciPy (`sparse`, `signal`, `ndimage`, `fft`, `linalg`).
- Write array code that runs on both with `xp = cp.get_array_module(x)`.
- Fuse elementwise steps with `@cp.fuse` or `cp.ElementwiseKernel` to remove temporary arrays.
- The memory pool keeps freed blocks. A high `nvidia-smi` value after you free arrays is not a leak. Call `cp.get_default_memory_pool().free_all_blocks()` to release them.

## cudf.pandas and cuDF

- Accelerator mode runs pandas code on the GPU and falls back to the CPU for unsupported calls. Run `python -m cudf.pandas --profile script.py` to see which calls ran where.
- Native cuDF is faster but differs from pandas in places: row order after `groupby` is not guaranteed unless you pass `sort=True`, and some string and object dtype operations are missing.
- Read files directly with `cudf.read_parquet` or `cudf.read_csv` to skip the host copy.

## cuml.accel and cuML

- Accelerator mode runs scikit-learn estimators on the GPU when they are supported. Use `python -m cuml.accel script.py` or `%load_ext cuml.accel` before you import scikit-learn.
- Native cuML estimators accept CuPy arrays and cuDF frames. Set `output_type="numpy"` or `"cupy"` to control the result type.
- Results can differ from scikit-learn because of solvers and defaults. Compare scores, not coefficients, and check that the difference is within the fold variance.

## cuGraph and nx-cugraph

- Set `NX_CUGRAPH_AUTOCONFIG=True` before you import NetworkX, or pass `backend="cugraph"` to supported algorithms.
- Graph build time can exceed algorithm time on small graphs. Time both.

## cuVS

- Use brute force search for exact results and as ground truth. Use CAGRA or IVF-PQ for approximate search on large sets.
- Report recall at k against brute force for every index setting that you test.

## Numba CUDA

```python
from numba import cuda

@cuda.jit
def add(a, b, out):
    i = cuda.grid(1)
    if i < out.size:
        out[i] = a[i] + b[i]

threads = 256
blocks = (out.size + threads - 1) // threads
add[blocks, threads](d_a, d_b, d_out)
cuda.synchronize()
```

- Always guard the index with a bounds check.
- The first call compiles the kernel. Exclude it from the timing.
- Pass device arrays (`cuda.to_device` or CuPy arrays) to avoid an implicit copy on each call.

## Timing patterns

CuPy events:

```python
start, end = cp.cuda.Event(), cp.cuda.Event()
start.record()
gpu_fn(x_gpu)
end.record()
end.synchronize()
ms = cp.cuda.get_elapsed_time(start, end)
```

PyTorch:

```python
import time, torch
for _ in range(5):
    fn(x)                      # warm-up
torch.cuda.synchronize()
t0 = time.perf_counter()
for _ in range(50):
    fn(x)
torch.cuda.synchronize()
ms = (time.perf_counter() - t0) / 50 * 1000
```

End to end: put the host to device copy, the compute and the device to host copy inside the timed region, and synchronize at the end.

## Profilers

| Tool | Use |
|---|---|
| `nsys profile -o report python script.py` | Timeline of kernels, copies and CPU gaps |
| `ncu` | Detail for one kernel: occupancy, memory throughput |
| `torch.profiler.profile` | Operator times inside PyTorch |
| `python -m cudf.pandas --profile` | GPU or CPU per pandas call |
