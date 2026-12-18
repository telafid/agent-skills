---
name: dask
description: Plan and write Dask code when the user asks to scale pandas or NumPy past memory, process many CSV or Parquet files in parallel, size partitions or chunks, choose a scheduler, use dask.distributed, or decide whether Dask is needed at all.
---

# Dask: decide first, then size partitions

Dask splits a pandas DataFrame into partitions and a NumPy array into chunks. It builds a task graph and runs it in parallel. It helps only when the data or the work is too large for one process. In other cases it adds overhead and new failure modes.

## 1. Decide if Dask is the right tool

Do not use Dask when one of these is true:

- The data fits in memory with margin (less than about a quarter of free RAM). Use pandas or Polars.
- The task is a single machine query on Parquet or CSV. Try Polars lazy or DuckDB first. They are often faster on one node.
- The work is slow because of a bad algorithm, a Python row loop or CSV parsing. Fix that first. Convert CSV to Parquet. Vectorize.
- The job is many tiny tasks (millions of items of microseconds each). Scheduler overhead (about 1 ms per task on distributed) is larger than the work. Batch the items.
- The code needs global row order, `iloc` row access or a pandas feature that Dask does not implement.

Use Dask when the data is larger than memory, when many files must run together, when a NumPy computation needs blocked algorithms, or when the job must scale to a cluster.

Before you write code, get the free RAM, the CPU count and any container limit. Use the `get-available-resources` skill if it is installed.

## 2. Pick the collection

| Data | Collection |
|---|---|
| Tables | `dask.dataframe` |
| N-dimensional numbers | `dask.array` |
| Text, JSON lines, logs | `dask.bag`, then convert to a DataFrame early |
| Independent Python calls, parameter sweeps | `dask.delayed` or `client.submit` / `client.map` |

## 3. Size partitions and chunks

The main rule: many partitions must fit in the memory of one worker at the same time.

1. Measure the size in memory, not on disk. Parquet and compressed CSV can expand 3 to 10 times. Read one partition and call `df.memory_usage(deep=True).sum()`.
2. Start near 100 MB in memory per partition or chunk. Go smaller when the operation makes large temporary copies (sort, shuffle, merge, `map_partitions` with copies).
3. Check the budget: `threads per worker × partition size × 3 to 5` must stay well below the memory limit of the worker.
4. Keep the task count reasonable. Fewer than about 100,000 tasks is safe. Check with `len(ddf.dask)` or the dashboard.
5. For CSV, `blocksize="64MB"` counts bytes of source text, not pandas memory.
6. After a strong filter, call `ddf.repartition(partition_size="100MB")` so that later steps do not run on many empty partitions.
7. For arrays, align chunks with the access pattern. Rechunk one time before a reduction along an axis that the chunks cut into small pieces.

For the full sizing worksheet and array chunk rules, read [Partition and chunk sizing](references/partition-sizing.md).

## 4. Write the graph correctly

- Load with Dask readers (`dd.read_parquet`, `dd.read_csv`, `da.from_zarr`). Do not load with pandas and then call `from_pandas` on large data.
- Pass `columns=[...]` and `filters=[...]` to `read_parquet`.
- Pass `dtype=` to `read_csv` for columns that can change type in later files. A good `head()` checks only the first partition.
- Use `map_partitions` with vectorized pandas code. Give `meta` when Dask cannot infer the output.
- Call `dask.compute(a, b, c)` one time for related results. Do not call `.compute()` in a loop.
- Call `.persist()` only on a reused result after filters and column selection. Persist blocks later optimization.
- Avoid `set_index` on an unsorted column unless you need many joins on it. It triggers a full shuffle.
- Merges on the index or with a small table (broadcast) are cheap. Merges of two large unsorted tables shuffle everything.

## 5. Choose the scheduler

| Work | Scheduler |
|---|---|
| NumPy and pandas operations that release the GIL | Threads (default for arrays and DataFrames) |
| Pure Python code (text parsing, dicts) | Processes or distributed with many workers |
| Debugging | `dask.config.set(scheduler="synchronous")` |
| Dashboard, memory limits, cluster | `dask.distributed.Client` |

On a single machine with `Client()`, put the code inside `if __name__ == "__main__":`. Set `n_workers`, `threads_per_worker` and `memory_limit` from the measured resources. Do not let BLAS threads multiply with Dask threads. Set `OMP_NUM_THREADS=1` when each worker has several threads.

## 6. Verify

1. Run the pipeline on a small sample with pandas and with Dask. Compare results.
2. Watch the dashboard (`client.dashboard_link`). Look for memory spill, many small tasks or one long straggler.
3. Check the output partition count and file sizes after `to_parquet`.
4. Report partition size, partition count, worker setup and peak memory.
