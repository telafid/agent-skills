# Partition and chunk sizing

## Worksheet

Fill these values before you choose a size.

| Value | How to get it |
|---|---|
| Memory limit per worker (M) | Container or scheduler limit, else free RAM divided by worker count |
| Threads per worker (T) | `threads_per_worker`, default is cores divided by workers |
| Expansion factor (E) | Memory of one loaded partition divided by its bytes on disk |
| Operation factor (F) | 2 for filters and maps, 3 to 5 for merges, sorts, shuffles and group by with many groups |

Maximum partition size in memory is about `M / (T × F)`. Use half of that as a start value. Leave the rest for the result, Python overhead and spill.

Example: a worker with 8 GB, 4 threads and a merge (F = 4) gives `8 GB / 16 = 500 MB`. Start with 250 MB or less.

## Measure one partition

```python
import dask.dataframe as dd

ddf = dd.read_parquet("data/", columns=["user_id", "amount", "ts"])
part = ddf.get_partition(0).compute()
print(ddf.npartitions, part.memory_usage(deep=True).sum() / 2**20, "MiB")
```

## Signals of a bad size

| Signal | Cause | Fix |
|---|---|---|
| Dashboard shows thousands of tasks of a few ms | Partitions too small | `repartition(partition_size="100MB")` |
| Workers restart, "memory exceeded" or heavy spill | Partitions too large, or a shuffle on large partitions | Smaller partitions, fewer threads per worker |
| Long wait before the first task | Graph too large | Fewer partitions, fuse steps with `map_partitions` |
| One task runs much longer than the others | Skewed key or one huge file | Split the large input, salt the key |
| Many empty partitions after a filter | Strong filter | Repartition after the filter |

## Arrays

- Start near 100 MB per chunk. For float64 that is about 12.5 million elements, for example `(3500, 3500)`.
- Chunk along the axis that operations keep. For a reduction over axis 0, many rows per chunk reduce the number of partial results.
- Rechunk one time with `x.rechunk(...)`. Do not rechunk inside a loop.
- Align Dask chunks with the stored chunks of Zarr or HDF5. A Dask chunk should be a whole multiple of the stored chunk.
- Use `da.map_blocks` for custom functions. Give `dtype` and, when the shape changes, `chunks` or `drop_axis`.

## Shuffles

`set_index`, `sort_values`, merges of two large tables and `groupby().apply()` move all data between workers. Budget at least two copies of the data in cluster memory, or plan for disk spill. When you need many joins on the same key, call `set_index` one time and persist the result. Pass `split_out=N` to `groupby(...).agg(...)` when the result has many groups, so that the result does not land in one partition.
