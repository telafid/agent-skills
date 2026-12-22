# Memory budget for weights and the KV cache

Read this file when `scripts/serving_memory.py` does not fit, when you need the inputs for it, or when you must explain a memory number to the user.

## Inputs from the model config

Read these from the model's `config.json` or the model card. Do not guess them.

| Script argument | Config field | Notes |
|---|---|---|
| `--params-b` | Parameter count | Use the total count. A mixture-of-experts model must hold all experts in memory, even though it runs fewer per token. |
| `--layers` | `num_hidden_layers` | Transformer blocks. |
| `--kv-heads` | `num_key_value_heads` | If the field is absent, the model uses full multi-head attention, so use `num_attention_heads`. |
| `--head-dim` | `head_dim` | If the field is absent, use `hidden_size / num_attention_heads`. |

Do not use `hidden_size` for the cache. It equals kv heads times head dim only for full multi-head attention. For a grouped-query model the cache is smaller, and using the hidden size overstates it.

## Formulas

- Weights in GB = parameters (billions) x bits per weight / 8.
- KV cache per sequence in GB = 2 x context x layers x kv heads x head dim x bits per value / 8 / 1e9.
- KV cache in GB for a batch = KV cache per sequence x batch.
- The factor 2 covers the key and the value.
- Usable memory = device memory x devices x (1 minus reserve).
- Max concurrent full-context sequences = floor((usable minus weights) / KV per sequence).

Bytes per value: FP32 is 4, FP16 and BF16 are 2, FP8 and INT8 are 1, INT4 is 0.5.

The KV cache stays on in every serving setup. To fit it, lower the batch or the context, not the cache.

## Worked checks

- 13B model, 40 layers, 40 kv heads, head dim 128, context 4096, batch 32, 16 bits: the KV cache is about 107.4 GB. The weights add 26 GB.
- Same shape at context 2048 and batch 32, 2 bytes per value: the KV cache is about 53.7 GB. This matches the known figure of about 54 GB for Llama 2 13B in this setting.
- 70B model at 16 bits on one 80 GB device: 140 GB of weights do not fit. Use two devices, quantize the weights, or use a smaller model.

Run the script to check these numbers, then compare the result with the figure you computed by hand.

## Reserve and overhead

- The reserve is the fraction of memory kept free for activations, the runtime and fragmentation. The default of 0.1 is a starting value. Replace it with the value that your serving framework uses, or measure the free memory after load.
- A quick estimate for weights plus working memory is weights x 1.2. It assumes a short context and a small batch. When either is large, use the script, because the KV cache grows with both.

## When it does not fit

Check the verdict line first. Then pick the fix that removes the largest term:

- Weights too large: quantize the weights, add devices with tensor parallelism, or choose a smaller model.
- KV cache too large at the target batch: lower the batch, lower the context limit, quantize the cache, or choose a model with fewer kv heads.
- Fits for one request but not for many: the KV cache limits concurrency. Use the max concurrent sequences value as the cap, then decide between replicas and a smaller cache.
- Out of memory with offloading to CPU: transfers over the host link are slow. Check whether transfer time is the new limit before you accept offloading.

## Decode ceiling

- The ceiling at batch 1 is bandwidth / weight GB, in tokens per second. Each token reads the weights once.
- It is an upper limit. KV reads, kernel overhead and sampling lower the real speed.
- The script multiplies bandwidth by `--gpu-count`. That assumes the weights split evenly over the devices, as with tensor parallelism. For replicas, use `--gpu-count 1` and read the ceiling per replica.
- Compare the measured tokens per second at batch 1 with the ceiling. A measured speed above the ceiling means the weight size or the bandwidth input is wrong, unless speculative decoding is on. Speculative decoding accepts several tokens per weight read, so it can pass the ceiling.
