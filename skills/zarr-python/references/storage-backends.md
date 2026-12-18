# Storage backends

## Local and memory

A path string creates a `LocalStore`. `zarr.storage.MemoryStore()` keeps data only while the object lives. Use it for tests.

## ZIP

`zarr.storage.ZipStore("a.zip", mode="w")` writes one archive. ZIP cannot delete or replace entries, so each update adds a duplicate entry. Build the store in a directory first, then archive the finished store. Close the store, or use it as a context manager.

## fsspec (S3, GCS, Azure, HTTP)

```python
import zarr
from zarr.storage import FsspecStore

store = FsspecStore.from_url("s3://bucket/path/data.zarr",
                             storage_options={"anon": False}, read_only=True)
group = zarr.open_group(store, mode="r")
```

| Backend | URL | Credentials |
|---|---|---|
| S3 (s3fs) | `s3://bucket/key` | `anon=False` uses the AWS credential chain. `anon=True` for public data. `endpoint_url` for S3-compatible services. |
| GCS (gcsfs) | `gs://bucket/key` | `token="google_default"` for application default credentials. `token="anon"` for public data. |
| Azure (adlfs) | `az://container/key` | Account name with the default Azure credential chain |
| HTTP | `https://host/path.zarr` | Read only. The server must support range requests. No listing, so open a known array path or consolidated metadata. |

`zarr.storage.ObjectStore` with the `obstore` package is a second adapter for cloud stores. Its credential options differ from fsspec.

## Consistency

- Object stores give no transaction over many objects. A reader can see a half-written store.
- Write a new version under a new prefix. Validate it. Then update a pointer or a catalog entry.
- Consolidated metadata needs a group. Refresh it after each metadata change.
- Enable object versioning on the bucket when you need a rollback.

## Cost

Each chunk read is one GET request (or one range request inside a shard). Each write is one PUT. Estimate the request count of a job as touched chunks multiplied by passes, and compare it with the price of the provider before a large run.
