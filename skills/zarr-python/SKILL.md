---
name: zarr-python
description: Design and write Zarr arrays with zarr-python when the user asks to store chunked N-dimensional arrays, choose chunk and shard sizes, compress with Blosc or Zstd, read or write Zarr on S3 or GCS, append to a Zarr store, migrate from Zarr v2 to v3, or connect Zarr to Dask or Xarray.
---

# Zarr: chunk for the reads, then store safely

Zarr stores an N-dimensional array as many compressed chunks plus JSON metadata. Each read decodes every chunk that it touches. The chunk layout therefore decides speed and cost, mostly on cloud storage.

## 1. Check the context first

1. Get the zarr-python version. Version 3 changed the API. Use `zarr.create_array`, `group.create_array` and `group.require_array`. `create_dataset` is gone.
2. Separate the library version from the format version. zarr-python 3 writes format 3 by default and still reads and writes format 2. Some readers (older Xarray, some tools in other languages) need format 2. Pass `zarr_format=2` when a consumer needs it.
3. Get the array shape, dtype, axis names and units.
4. Get the main read patterns. Examples: "one time series per pixel", "one full image per time step", "random sample of rows".
5. Get the store: local disk, S3, GCS or HTTP.

## 2. Choose the chunk shape

- Write down each main read as a slice, for example `[:, y, x]` or `[t, :, :]`. Count the chunks that each read touches.
- A read along an axis is fast when chunks are long on that axis. Optimize for the most frequent read. Accept slower reads elsewhere, or store a second copy with a different layout.
- Start near 1 MiB uncompressed per chunk on local disk. For float32, `(512, 512)` is 1 MiB.
- On object storage each chunk is one request. Use larger objects (often 10 to 100 MB) or sharding so that the request count stays low.
- With sharding, small chunks stay the unit of decoding, and shards group them into one object. Shard sizes must be whole multiples of chunk sizes.
- Align Dask chunks with Zarr chunks. A Dask chunk must contain whole Zarr chunks, or parallel writes can corrupt data.

```python
import numpy as np
import zarr
from zarr.codecs import BloscCodec

z = zarr.create_array(
    store="cube.zarr", shape=(3650, 1800, 3600), dtype="float32",
    chunks=(365, 60, 60), shards=(365, 300, 300),
    compressors=BloscCodec(cname="zstd", clevel=5, shuffle="bitshuffle"),
    dimension_names=("time", "lat", "lon"), fill_value=np.nan,
    attributes={"units": "K"},
)
```

In this example a chunk is about 5 MB and a shard is about 130 MB uncompressed. A writer must hold one full shard in memory.

For the sizing rules and codec choice, read [Chunking and codecs](references/chunking-and-codecs.md).

## 3. Write safely

1. Create new stores with `mode="w-"` or `overwrite=False`. `mode="w"` deletes existing content. `mode="a"` creates the store if it is missing.
2. Open for inspection with `mode="r"`.
3. Write in blocks that match whole chunks or shards.
4. Use one writer per chunk, or per shard when you use sharding. Two writers on the same chunk or shard lose data without an error.
5. Run metadata changes (`resize`, `append`, attribute updates) from one process only.
6. Set an explicit `fill_value`. A chunk that was never written reads as the fill value, so a missing write can look like real data.

## 4. Use cloud storage

Read and write cloud paths through fsspec. Install `zarr[remote]` and `s3fs` or `gcsfs`.

```python
import zarr

root = zarr.open_group("s3://bucket/project/data.zarr", mode="r",
                       storage_options={"anon": False})
```

- Use the default credential chain (roles, profiles, application default credentials). Do not put keys in code, attributes or logs.
- Open read only first.
- Consolidate metadata of a finished group with `zarr.consolidate_metadata(store)`. This cuts the list and read requests on open. Run it again after each metadata change.
- Object stores give no transactions across objects. Write to a new prefix, validate, then point readers to it.
- A network or permission error must not be read as missing data. Check the error before you treat chunks as empty.

For backends and their options, read [Storage backends](references/storage-backends.md).

## 5. Verify

1. Reopen with `mode="r"`. Compare shape, dtype, chunks, shards, codecs and attributes.
2. Read a few sample slices and compare them with the source values.
3. Count chunks that hold only the fill value. Compare this number with the expected number of empty regions.
4. Read with each target consumer (Xarray, Dask, another language) before you publish.
5. Time the main read pattern on the real store. Report the chunk count per read and the time.
