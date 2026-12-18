# Chunking and codecs

## Chunk size by read pattern

| Main read | Chunk shape for (time, y, x) |
|---|---|
| Full time series of one pixel `[:, y, x]` | Long on time, small on space, for example `(all or 1000, 16, 16)` |
| One full image `[t, :, :]` | `(1, large, large)` |
| Both | A middle shape, for example `(100, 128, 128)`, or two copies with different layouts |
| Rows of a table-like 2D array `[i, :]` | `(small rows, all columns)` |
| Columns `[:, j]` | `(all rows, small columns)` |

Compute the touched chunks for each read: for each axis, divide the slice length by the chunk length and round up. Multiply over the axes. Fewer touched chunks means fewer decodes and fewer requests.

## Size targets

| Store | Start value per object |
|---|---|
| Local SSD | About 1 MiB uncompressed per chunk |
| Object storage without sharding | About 10 to 100 MB per chunk |
| Object storage with sharding | Small chunks (1 to 5 MB) inside shards of 50 to 500 MB |

These are start values. Benchmark the real reads. Memory per worker must hold the decoded chunks in flight, the output buffer and codec scratch space. For sharded writes, it must hold one full shard.

## Codecs in format 3

- Default for numbers: `BytesCodec` plus `ZstdCodec`. Set the codec explicitly so that the result is reproducible.
- `BloscCodec(cname="zstd", clevel=5, shuffle="bitshuffle")` is a good start for floats.
- `BloscCodec(cname="lz4", clevel=1)` is faster with a lower ratio.
- `compressors=None` turns off compression.
- Format 2 uses `numcodecs` objects, for example `numcodecs.Blosc(...)`. Format 2 codecs are not accepted for format 3 arrays.
- Lossy steps (quantize, cast to a smaller type) need a stated error budget and a check of the effect on downstream results.

## Sharding rules

- `shards` must be a whole multiple of `chunks` on each axis.
- One writer per shard. Workers that write different chunks in the same shard still conflict.
- A partial write can rewrite the whole shard.
- Reads use byte ranges inside a shard. Check that the store supports range requests (most object stores and HTTP servers do).

## Append and resize

- `z.append(data, axis=0)` grows one axis. Other dimensions must match.
- `z.resize(new_shape)` takes a tuple. Shrinking deletes chunks outside the new shape. It is not a secure delete.
- Keep a coordinate array (time stamps, sample IDs) next to the data and update it in the same step.
