# I/O and memory

## Formats

| Format | Open | Memory mapped | Notes |
|---|---|---|---|
| Vaex HDF5 | `vaex.open("f.hdf5")` | Yes | Best for repeated scans. Arbitrary HDF5 files are not Vaex tables. |
| Arrow IPC file | `vaex.open("f.arrow")` | Yes, if uncompressed | `export_arrow` writes a stream by default. Pass `as_stream=False` for a file. |
| Parquet | `vaex.open("f.parquet")` | No | Decoded on each pass. Good for exchange and compression. |
| CSV | `vaex.from_csv`, `vaex.from_csv_arrow(..., lazy=True)` | No | Convert to HDF5 or Arrow first. |
| Many files | `vaex.open_many([...])` or a glob in `vaex.open` | Per file | Columns must match. |

## Export

- `df.export_hdf5(path, chunk_size=...)`, `df.export_parquet(path)`, `df.export_arrow(path)`, `df.export_csv(path)`.
- Export evaluates virtual columns chunk by chunk. Do not call `materialize()` before an export.
- `export_hdf5` has no compression option. Use Parquet when disk size matters.
- Exports overwrite existing paths. Choose a new path.
- `mode="a"` in HDF5 export adds a new group. It does not append rows to a table.

## CSV in chunks

```python
import vaex

parts = []
for i, chunk in enumerate(vaex.from_csv("big.csv", chunk_size=2_000_000,
                                        dtype={"id": str})):
    path = f"part-{i:04d}.hdf5"
    chunk.export_hdf5(path)
    parts.append(path)
df = vaex.open_many(parts)
```

## SQL sources

Read with a bounded pandas or SQLAlchemy chunk iterator. Export each chunk to its own file. Then open all files with `vaex.open_many`. Use parameter binding for queries. Do not build SQL strings from user input.

## Memory per operation

| Operation | Plan for |
|---|---|
| Open HDF5 or Arrow | Metadata and pages that are read |
| Virtual column | Expression and per-chunk buffers |
| Filter or selection | One boolean mask per row |
| Reductions and grids | Chunk buffers and the grid. Grid size grows with each dimension. |
| `groupby`, `unique`, `join`, `sort` | Hash maps and index arrays that grow with rows or cardinality |
| `.values`, `.to_numpy()`, unchunked `to_pandas_df()` | The full arrays |
| `.materialize()` | The full virtual columns |

`df.byte_size()` gives data bytes. It is not the resident memory of the process.

## Caching and timing

The cache is off by default. Turn it on for repeated calls with `vaex.cache.memory(maxsize="1GiB")`. When you report a timing, say whether the run was cold or warm, because the operating system file cache changes the result.
