# Measure inference latency, throughput and utilization

Read this file when you define metrics, set SLO targets, collect data for `scripts/goodput.py` or run a load test.

## Metric definitions

| Metric | Definition | Use |
|---|---|---|
| TTFT | Time from the request to the first output token | Prefill speed and queueing. Users feel it first. |
| TPOT | Mean time between output tokens after the first one: (end time minus first token time) / (output tokens minus 1) | Decode speed. About 120 ms per token (6 to 8 tokens per second) suits most streaming uses. Set TPOT faster than that, not much faster. |
| Total latency | About TTFT + TPOT x output tokens | Estimate how a change to TTFT or TPOT moves the full answer time. |
| Time to publish | Time from the request to the first token the user sees | Use it when hidden steps, such as tool calls or reasoning, run before the answer. |
| Throughput | Output tokens per second across all users | Cost. Count input and output tokens separately, because prefill and decode have different limits. |
| Goodput | Requests per second that meet every SLO | The metric to optimize when users feel latency. |
| MFU | Observed tokens/s / theoretical max tokens/s at peak FLOP/s | Compute use. Prefill MFU is usually higher than decode MFU. |
| MBU | (parameters x bytes per parameter x tokens/s) / theoretical bandwidth | Memory bandwidth use. Read it for decode. |

Rules:

- Use a peak that you measured on your hardware for MFU and MBU. Quoted peaks often assume sparse matrices, which inflates the peak and lowers your MFU.
- Do not use `nvidia-smi` utilization as an efficiency number. It reports the share of time a kernel runs, not the share of capacity used.
- Name the unit in every report. Say tokens per second or requests per second. Check the vendor's name for TPOT: TBT and ITL are the same idea under other names.
- If you stream output, measure TTFT to the first streamed token. That is the token the user sees first.
- Compute cost per token before you compare hardware or providers: cost per token = hourly cost / (tokens per second x 3600). Then compare cost per request.

## Percentiles

- Report p50, p90, p95 and p99 for TTFT and TPOT. Never report only the mean. One slow request in ten can move the mean far from the typical request.
- Use the nearest-rank method. Sort the values. The p-th percentile is the value at rank ceil(p x n / 100). `scripts/goodput.py` does this.
- A p99 needs about 100 or more requests to be stable. With fewer requests, report the maximum and say how many requests you have.
- Plot TTFT against input length. A tail that follows input length points to long prompts. A tail that does not follow it points to queueing, network errors or a restart.

## Load test rules

- Use the real mix of input lengths and output lengths. A fixed output length distorts TPOT and throughput.
- Drop the warm-up requests. Warm-up ends when TTFT and TPOT stop falling over the run. Say how many requests you dropped.
- Sweep concurrency. Run the same mix at several levels, and include at least one level above the load you expect. For each level, record TTFT, TPOT, goodput and SLO attainment. The useful limit is the highest level where attainment still meets the target that the product owner set.
- Record the model version, quantization, decoding settings, batch limits, hardware and framework version with each run. Without them the runs do not compare.
- Keep the same request set for the baseline and the candidate. Run them in the same period, because hosted endpoints change.

## Trade-off rule

- Set the latency limit first. Then raise load until goodput stops rising or the SLO attainment falls below target.
- Batching raises throughput and adds latency. Doubling or tripling throughput is not uncommon when a team accepts worse TTFT and TPOT. Accept that only with the latency limit fixed.
- Ask which one the product needs: a fast first token for chat, or a low cost per request for a batch job. The answer sets the metric to optimize.
- Run a user study before you trade TTFT for TPOT, or the reverse. Two apps with the same total latency can feel different.

## CSV input for scripts/goodput.py

Required columns: `ttft_ms`, `tpot_ms`. Optional: `start_s` (request start, in seconds from any origin) and `output_tokens`.

- Give `--duration-s` when you know the run length. It is the most exact window.
- Without `--duration-s`, the script uses the span from the first to the last `start_s`. This overstates goodput for short runs. Prefer a long run.
- If the `start_s` values span no time, or the file has no `start_s`, the script skips goodput and prints the reason. Pass `--duration-s` to get goodput.
