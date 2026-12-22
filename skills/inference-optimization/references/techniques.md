# Inference techniques with their conditions

Read this file when you choose a technique in step 6 or step 7 of SKILL.md. Each entry gives the condition that must hold before you apply it. If the condition fails, skip the entry.

Three causes drive the cost of a transformer model: its size (weight quantization, distillation), its one-token-per-step decoding (output cap, speculative decoding) and its attention cache (cache quantization, attention designs). Match the bottleneck from step 4 to one of these causes.

## Service techniques (keep the model and its output)

- **Continuous batching.** Default for LLM serving when output lengths vary. The server returns each finished response at once and admits a waiting request in its place. Naive batching holds every response until the longest one ends.
- **Static batching.** Avoid it for latency-sensitive traffic. The first request waits until the batch fills.
- **Dynamic batching with a time window.** Use it on a server without continuous batching. A batch runs when it reaches the maximum size or when the window ends. Set both from the latency budget. A batch can run partly empty, which wastes compute.
- **Output length cap.** Apply it when long answers drive cost or latency. Each output token costs one decode step, so a shorter cap cuts time directly. Check that the cap does not cut answers that users need.
- **Prompt (prefix) cache.** Apply it when many calls share the same leading text, such as a system prompt, a document or a chat history. Put the static text first and the variable text last, because a cache matches from the start of the prompt. Check that the API or framework offers prefix caching. Without that support, the build cost is high. Compare the discount and any storage fee with the reuse rate. Savings grow with prefix length and with reuse.
- **Paged KV cache.** Use a server that stores the cache in blocks, such as vLLM, when many requests run at once. Blocks reduce fragmentation and let requests share memory.
- **Batch API for offline jobs.** Send jobs with no latency need to a batch API. Examples are data generation, periodic reports, reindexing and migrations. Batch APIs cost less than online calls. Check the current price.
- **Traffic split by urgency.** Apply it when demand is above the rate that keeps latency within target. Send non-urgent work to the batch path. The online server keeps its capacity for interactive traffic.
- **Prefill and decode split.** Apply it when shared machines miss TTFT or TPOT under mixed load. Measure TTFT and TPOT per machine type first. For long inputs with a TTFT priority, start near 2 to 4 prefill instances per decode instance. For short inputs with a TPOT priority, start near 1 prefill instance per 1.25 to 2 decode instances. Tune from your own metrics.
- **Replica parallelism.** Apply it when concurrency is the limit and the budget allows more devices. It is the simplest scaling step. Each replica serves fewer requests and gives each request more resources.

## Model techniques (change the model, so test quality after each one)

- **Weight quantization (post-training).** This is the default first model change. It works on most models and needs little work. Halving the bits per weight halves the weight memory. Check the quality on your eval set at each bit width before you accept a width. Expect a speed gain only when the hardware and the kernels support the format. Measure latency too, because format conversion can cost time.
- **KV cache quantization.** Apply it when the cache limits batch size or context. Test quality after each change.
- **Distillation.** Apply it when a small model must match a large one on your task. It needs training data and a training run, so treat it as a later step.
- **Pruning.** Use it only when you know the architecture and the hardware runs sparse weights. Zeroed weights keep the same count and do not speed up the model on hardware without sparse support. Fine-tune after pruning if quality drops.
- **Attention designs (grouped-query, multi-query, local window, cross-layer).** These shrink the KV cache, but they need a model trained with them. Choose a model that already uses one. Do not expect to add one to a model you cannot train.

## Speculative decoding

Apply it when all of these hold:

- The draft model shares the target model's tokenizer. Train one or reuse a smaller model from the same family.
- You measured the acceptance rate on your own traffic and it is high. Code and structured output often accept well. Open-ended text often does not.
- Decode runs below the compute limit. If compute is already near its peak, the extra verification work costs real time.

Then:

- Tune the number of draft tokens from the acceptance rate. A larger value cuts verification calls but lowers acceptance.
- Measure the end-to-end gain. The speed ratio of the two models alone does not predict it.
- The output distribution stays the same in theory. Still run the eval once, because the serving stack can differ.

Copying spans from the input (prompt lookup) needs no second model. Apply it when the output repeats the input, such as retrieval answers, code edits or multi-turn chats. Skip it for open-ended generation.

Parallel decoding methods (lookahead decoding, multi-head drafting) need a complex implementation and extra verification. Use them only when the team can maintain that code.

## Kernels and compilers

- Use the attention kernel of the framework or the vendor, for example FlashAttention, before you consider custom code.
- Try the framework compiler, for example `torch.compile`, before you write a kernel by hand.
- Write or tune kernels only after profiling shows a kernel as the limit. Expect to redo the work when the hardware generation changes. For that work, use `optimize-for-gpu`.

## Parallelism across devices

- **Replicas.** First choice when the model fits on one device and concurrency is the limit.
- **Tensor parallelism.** Use it when the model does not fit on one device, or when latency must drop. Keep it inside one node with fast links, because communication adds time to every step.
- **Pipeline parallelism.** Avoid it for strict latency targets, because each stage adds delay to each request. Teams use it mainly in training. For serving, use it only when tensor parallelism cannot fit the model.
- **Context or sequence parallelism.** Use it only when input length is the bottleneck.
