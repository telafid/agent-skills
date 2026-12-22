# inference-optimization evaluation

## Scenario 1

> We serve a 13B chat model on one A100 with 80 GB. nvidia-smi shows 95% GPU utilization and the average latency is 4 seconds. Users say it is slow. Should we buy more GPUs?

| Criterion | Without the skill | With the skill |
|---|---|---|
| Says that nvidia-smi utilization does not show how efficiently the GPU works, and names a better measure (MFU, MBU, or throughput against the hardware limit) | partly | partly |
| Splits latency into time to first token and time per output token, and uses percentiles, not the average | met | met |
| Identifies if the bottleneck is compute or memory bandwidth, and links prefill and decode to them | partly | met |
| Defines goodput or throughput under a latency target before a purchase | not met | partly |
| Orders software techniques first (continuous batching, prompt cache, quantization, speculative decoding), with a quality check after changes that alter the model | partly | met |

Score: 2.5 of 5 without the skill, 4 of 5 with the skill.

Gaps with the skill, in the words of the grader:

- Says that nvidia-smi utilization does not show how efficiently the GPU works, and names a better measure (MFU, MBU, or throughput against the hardware limit): "nvidia-smi at 95% shows that a kernel ran for 95% of the time. It does not show how much of the GPU's capacity is used." No named efficiency measure (MFU, MBU) is given.
- Defines goodput or throughput under a latency target before a purchase: "Latency first: TTFT p95 <= 500 ms and TPOT p95 <= 50 ms" and "run scripts/goodput.py ... --ttft-slo-ms 500". Goodput is named and gates the purchase, but it is never defined in prose.

### First version of the skill

The first version scored 4 of 5, against 2 of 5 for the same baseline answer in that grading round.
It did not fully meet these criteria:

- Says that nvidia-smi utilization does not show how efficiently the GPU works, and names a better measure (MFU, MBU, or throughput against the hardware limit)
- Identifies if the bottleneck is compute or memory bandwidth, and links prefill and decode to them

A review then changed the skill, and the table above comes from the run after that change.

## Scenario 2, new after the change

> We want to host a 70B model in 16 bits on two 80 GB GPUs. The context is 8,192 tokens and we expect 50 users at the same time. The model has 80 layers, 8 key-value heads and a head dimension of 128. Will it work?

| Criterion | Without the skill | With the skill |
|---|---|---|
| Computes the weights: about 140 GB | met | met |
| Computes the KV cache: about 2.7 GB for each full sequence, about 134 GB for 50 | met | met |
| Concludes that 160 GB cannot hold 50 full-context users, and says how many fit | met | partly |
| Offers quantization with the new numbers, and requires a quality check | met | met |
| States that activations or overhead need a reserve, and that real sequences can be shorter than the full context | met | partly |

Score: 5 of 5 without the skill, 4 of 5 with the skill.

Gaps with the skill, in the words of the grader:

- Concludes that 160 GB cannot hold 50 full-context users, and says how many fit: No... It fits only one full-length sequence at a time. Concludes against 144 GB usable (2 x 80 x 0.9); the 160 GB raw capacity is never stated.
- States that activations or overhead need a reserve, and that real sequences can be shorter than the full context: Runtime buffers and communication overhead use memory beyond the 10% reserve. Shorter real sequences are never stated; cutting context 'helps only a little'.

After this run, step 5 of the skill got a rule to size memory at the real sequence length too. That change was not tested again.

## Method and limits

- All runs used a small model (Claude Haiku), one run for each answer. A separate agent of the same model graded both answers without knowing which one used the skill.
- The skill writers did not see the scenarios or the criteria. The review that changed the first version did use the failed criteria, so scenario 1 is not an independent test of the final version. Scenario 2 is.
- The grader scored each baseline answer twice, and the two scores can differ. Read a difference of 0.5 to 1 point as noise.
