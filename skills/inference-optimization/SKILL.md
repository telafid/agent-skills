---
name: inference-optimization
description: Make LLM inference faster or cheaper with a measure-first workflow. Use when the user asks to cut latency, lower time to first token or TTFT, lower time per output token or TPOT, raise tokens per second, throughput or goodput, read p50 p95 p99 percentiles, cut cost per request, size GPU memory for weights or the KV cache, pick batch size or context length, quantize weights, enable prompt caching or speculative decoding, or split prefill and decode in vLLM or TGI. Includes scripts for the memory budget and for goodput from request logs. Not for writing GPU kernels (use optimize-for-gpu) or deploying an app on Modal (use modal).
---

# Make LLM inference faster or cheaper

Name the bottleneck and measure it before you change anything. Apply service changes that keep the model first, then model changes behind a quality gate. Judge each change by goodput and cost per request, not by raw speed.

## 1. Confirm the serving mode

- If the user calls a hosted model API, you cannot change the server. Work on prompt length, output length, prompt caching, batch APIs for offline jobs and the choice of model. Use `model-selection` to compare models.
- If the user runs the model on their own hardware, go to step 2.
- If the request is about writing GPU kernels, stop and use `optimize-for-gpu`. If it is about deploying on Modal, use `modal`.

Output: the mode and the reason.

## 2. Set the targets

- Ask which goal comes first: latency or cost. Latency first means you set TTFT and TPOT limits, then raise load inside them. Cost first means you set a cost per request and a latency ceiling.
- Ask for the numbers. If the user cannot give them, propose a target and label it as your proposal.
- Set every latency target as a percentile. Read [measurement](references/measurement.md) for the definitions, the percentile method and the load test rules.

Output: the metric, the percentile and the limit for TTFT and TPOT.

## 3. Measure the baseline

- Collect one row per request under the real traffic mix: `ttft_ms`, `tpot_ms`, `start_s`, `output_tokens`. Record the input length, output length and batch size of the run.
- Run this from the skill folder, with the CSV as an absolute path: `python3 scripts/goodput.py <absolute path to baseline.csv> --ttft-slo-ms 200 --tpot-slo-ms 100 --duration-s 600`. Use the real targets and the real run length.
- Read the failing target. A TTFT miss points to prefill, queueing or long inputs. A TPOT miss points to decode, batch size or contention.
- Use at least 100 requests for a p99. With fewer, report the maximum and the count.

Output: p50, p90, p95 and p99 for both metrics, the share of requests that meet both targets and the goodput.

## 4. Find the bottleneck

Prefill is usually limited by compute. Decode is usually limited by memory bandwidth. State which one limits this workload, with MFU for prefill or MBU for decode from [measurement](references/measurement.md). Do not use the `nvidia-smi` percentage for this.

| Symptom | Likely limit | Next step |
|---|---|---|
| TTFT grows with input length | Prefill compute | Prefix cache, shorter inputs, prefill capacity (step 6) |
| TTFT high at short inputs | Queueing or batch wait | Continuous batching, replicas (step 6) |
| TPOT grows with concurrency | Decode contention with prefill on the same machine | Batch limit, prefill and decode split (step 6) |
| TPOT high at one user | Decode memory bandwidth | Weight quantization, speculative decoding (step 7) |
| Out of memory or a low concurrency cap | Memory | Memory budget (step 5) |
| Latency inside target, cost too high | Batch too small | Raise the batch until goodput stops rising |

If a profiler shows a roofline chart, read the kernel's arithmetic intensity, which is operations per byte read. A low value means the kernel is bandwidth-bound.

Output: the limit, with the measurement that shows it.

## 5. Budget memory before you change batch or context

- Run `python3 scripts/serving_memory.py --params-b 13 --layers 40 --kv-heads 40 --head-dim 128 --context 4096 --batch 32 --gpu-gb 80 --bandwidth-gbs 2000` with the model shape from `config.json`. Read [memory budget](references/memory-budget.md) for the fields and the formulas.
- Read the verdict and the max concurrent sequences. A verdict that does not fit names the term to fix: weights, KV cache or batch.
- Run it two times: at the full context limit, and at the 95th percentile of the real sequence length. Real sequences are often shorter, so the first run gives the worst case and the second gives the expected concurrency. If no length data exists, say so and ask for it.
- Treat the decode ceiling as an upper limit. Real speed is lower, except with speculative decoding on.

Output: the verdict, the max concurrent sequences and the fix chosen.

## 6. Apply service techniques first

- Read [techniques](references/techniques.md) before you choose a technique. Its entries give the conditions. Work through the service techniques in this order: continuous batching, output cap, prefix cache, traffic split, prefill and decode split, replicas.
- Apply a technique only when its condition holds on your data. Write the condition in the output.

Output: each technique applied, its condition and its measured effect.

## 7. Apply model techniques second, with a quality gate

- Start with post-training weight quantization. Measure quality at each bit width on your eval set. Use `eval-design` to build the eval. Keep the lowest width that passes the quality guardrail, and measure latency at that width too.
- Enable speculative decoding only when the acceptance rate on your traffic is high and decode is the limit.
- Treat distillation, pruning and new attention designs as later work. They need training or a model you can train.

Output: the chosen bit width, the quality result and the latency result.

## 8. Re-measure after each change

- Change one thing at a time. Keep the same request set, mix and window.
- Keep a change when goodput rises and quality stays inside the guardrail. Revert it otherwise.
- Report goodput and cost per request, not only throughput. Judge any utilization gain by its effect on cost and latency.

## Traps

- **Averages for latency.** Report p50, p90, p95 and p99 for TTFT and TPOT. One 3 s request among nine requests near 100 ms makes the mean 390 ms, which hides the typical request.
- **Reading GPU utilization as efficiency.** `nvidia-smi` shows the share of time a kernel runs, not the share of capacity used. Use MFU for prefill and MBU for decode.
- **Assuming quantization makes the model faster.** Measure latency and quality at each width. A format without kernel support can run slower.
- **Turning on speculative decoding by default.** Measure the acceptance rate and the end-to-end gain on your own traffic first. Skip it when compute is already near its limit.
- **Comparing providers by model name.** The same open model can score differently on another stack. Run your eval on the endpoint you pay for.
- **Sizing batch and context by feel.** Run `serving_memory.py` first. The KV cache grows with batch times context and can exceed the weights.
- **Raising throughput past the latency limit.** Set the SLO first, then raise load only while goodput holds.

## Output

```
Inference plan
- Mode: self-hosted or hosted API, with the reason
- Targets: TTFT p__ <= __ ms, TPOT p__ <= __ ms, cost per request __
- Baseline: goodput __ requests/s, __% meet both targets, failing target __
- Bottleneck: prefill | decode | memory | queueing, with the measurement
- Changes in order: technique, condition, measured goodput, quality result
- Not applied: technique, reason
```

Give the absolute paths of any CSV, script output or eval you used.

## Related skills

- `optimize-for-gpu`: custom GPU kernels and profiling code.
- `modal`: deploying the serving endpoint.
- `eval-design`: the quality gate for each change.
- `model-selection`: choosing a smaller or cheaper model.
- `rag-design`: cutting the input size of retrieval pipelines.
