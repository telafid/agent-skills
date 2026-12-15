# Facts of phase 1: the bottleneck

Sources read on 15/12/2026. Combination rule: the slower of the two calculations.

The page language is `pt-BR`, so the page shows these numbers with a decimal comma and a dot for thousands (16,06 GB, 2.039 GB/s). This file uses the English format. When you compare with `screenshots/phase-1/texts.txt`, convert the format.

## Constants

| Item | Value | Source |
| --- | --- | --- |
| H100 SXM, dense BF16 compute speed | 989 TFLOPS | nvidia.com/en-us/data-center/h100. NVIDIA publishes 1,979 with sparsity. The dense value is half. |
| H100 SXM, memory bandwidth | 3.35 TB/s | same |
| A100 SXM 80 GB, dense BF16 compute speed | 312 TFLOPS | A100 datasheet |
| A100 SXM 80 GB, memory bandwidth | 2,039 GB/s | same |
| Llama 3 8B, weights | 8,030,261,248 | config.json, mirror NousResearch/Meta-Llama-3-8B |
| Llama 3 8B, shape | hidden 4096, 32 layers, 32 heads, 8 kv heads, intermediate 14336, vocab 128256 | same |
| Operations per weight per token | 2 | kipp.ly, Transformer Inference Arithmetic |

Weak source (vendor pages): batch 1 decode of Llama 3.1 8B, 159 tok/s (Spheron) and 99 tok/s (Koyeb) on the H100, 86 tok/s (Koyeb) on the A100.

## Expected values on the page

| Quantity | Calculation | Value |
| --- | --- | --- |
| Bytes of the weights in BF16 | 8.03e9 × 2 | 16.06 GB |
| Time to read the weights on the H100 | 16.06 GB ÷ 3.35 TB/s | 4.79 ms |
| Ceiling of tokens/s at batch 1 | 1 ÷ 4.79 ms | 209 |
| Time of the operations on the H100 | 16.06e9 ÷ 989e12 | 16.2 µs |
| Compute idle, waiting for the memory | 1 − 16.2 µs ÷ 4.79 ms | 99.7% |
| Naive calculation | 989e12 ÷ 16.06e9 | about 60,000 tokens/s |
| Turning point of the H100 | 989 ÷ 3.35 | about 295 |
| Turning point of the A100 | 312 ÷ 2.039 | about 153 |
| 2× compute speed | the reading stays the slower one | 0% gain, ceiling 209 |
| INT4 | 4.02 GB ÷ 3.35 TB/s | ceiling 834, about 4× |
| Batch 64, time of the operations | 64 × 16.2 µs | 1.04 ms |
| Batch 64, sum of tokens/s | 64 ÷ 4.79 ms | about 13,300 |

Bridge to phase 2: a prompt of 2,000 tokens needs about 32 trillion operations, about 32 ms, against 4.79 ms of reading.
