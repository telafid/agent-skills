# I/O and types

## Readers and scanners

| Format | Eager | Lazy | Write |
|---|---|---|---|
| Parquet | `pl.read_parquet` | `pl.scan_parquet` | `write_parquet`, `sink_parquet` |
| CSV | `pl.read_csv` | `pl.scan_csv` | `write_csv`, `sink_csv` |
| NDJSON | `pl.read_ndjson` | `pl.scan_ndjson` | `write_ndjson`, `sink_ndjson` |
| Arrow IPC | `pl.read_ipc` | `pl.scan_ipc` | `write_ipc`, `sink_ipc` |
| Excel | `pl.read_excel` | none | `write_excel` |
| Database | `pl.read_database`, `pl.read_database_uri` | none | `write_database` |
| Delta Lake | `pl.read_delta` | `pl.scan_delta` | `write_delta` |

Scanners accept glob patterns (`"data/*.parquet"`) and Hive partitions (`hive_partitioning=True`).

## CSV checklist

1. Pass `schema_overrides={"id": pl.String, "date": pl.Date}` for IDs and dates.
2. Increase `infer_schema_length` or set it to `None` when values change type late in the file.
3. Set `null_values` for codes such as `"NA"`, `"-"` or `"999"`.
4. Check the raw header for duplicate names before you read.
5. After the read, print `df.schema` and the null count per column.

## Cloud storage

Pass `s3://`, `gs://` or `az://` paths to the scan functions. Give credentials with `storage_options` or with the default provider chain of the environment. Do not write keys in code or notebooks. Scan with filters, so that only the needed row groups are downloaded.

## Data types

| Need | Type |
|---|---|
| IDs with leading zeros | `pl.String` |
| Fixed list of categories | `pl.Enum([...])` |
| Open list of repeated strings | `pl.Categorical` |
| Money | `pl.Decimal(precision, scale)` |
| Small integers | `pl.Int32`, `pl.UInt8` and others |
| Time with zone | `pl.Datetime("us", "UTC")` |

Cast with `pl.col(c).cast(type, strict=True)`. Strict casts fail on bad values instead of making nulls silently.

## Interop

- `df.to_pandas()` and `pl.from_pandas(pdf)` need pandas and PyArrow.
- `df.to_arrow()` and `pl.from_arrow(table)` are near zero copy.
- `df.to_numpy()` copies when columns have different types or have nulls.
- `pl.SQLContext` runs SQL on local frames. It is not a database connection.
