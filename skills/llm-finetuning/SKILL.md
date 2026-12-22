---
name: llm-finetuning
description: Decide whether to finetune an LLM and plan the run. Covers the order of prompting, RAG and finetuning, failure labels, finetune types, method choice (full finetuning, LoRA, QLoRA), GPU memory estimates, quantization, adapter serving, model merging, base model choice, learning rate, epochs and loss curves. Use when the user asks should we finetune, finetune or RAG, LoRA or full finetuning, QLoRA, how much GPU memory a finetune needs, whether to quantize, how to merge models, what learning rate or epochs to use, or why validation loss rises. Not for training code (transformers, pytorch-lightning) or data preparation (dataset-engineering).
---

# Finetune only when the failure needs new weights

Finetuning changes weights. It fixes behavior failures, such as format, style and tone. It adds facts poorly, so use retrieval for facts. Plan the decision, the data and the memory budget before you choose a method or a learning rate.

## 1. Label each failure

Collect failed outputs from the current system. Use enough outputs to see each failure type. Label each one:

- **Information failure.** The output is wrong or outdated, or it lacks a fact that the model never had. Fix it with retrieval (RAG).
- **Behavior failure.** The facts are right, but the format, style, detail or safety is wrong. Fix it with finetuning or a structured-output method.
- **Mixed.** Fix the information part first with RAG, then test again.

Output: a count of each label. If a failure fits no label, review more outputs before you choose a fix.

## 2. Walk the ladder in order

Move to the next step only when the current step fails your evaluation.

1. Prompt with versioned prompts and a fixed eval set. Define the task, examples and metric before you judge prompting as failed.
2. Add 1 to 50 examples to the prompt, based on the use case. Finetune on those examples when long prompts cost too much and caching does not cover them.
3. Add RAG with term search (BM25) for information failures. Try embedding-based retrieval only when information failures persist.
4. Finetune for behavior failures that remain. When only the format is broken, try a constrained or validated output method first. See `llm-output-control`.
5. Combine RAG and finetuning. Test the combination against RAG alone, because the combination does not always win.

Stop the ladder when the eval passes. Report the step that passed.

## 3. Check the prerequisites

Stop and fix the gap before you train when any item is missing:

- An eval set with a primary metric and a held-out test split. If none exists, use `eval-design` first.
- Labeled examples for each target task type. A few hundred examples may suit LoRA. Full finetuning usually needs thousands or more. Use `dataset-engineering` to build them.
- Annotation guidelines and experiment tracking from the prompt work. Finetuning needs both.
- A budget for upkeep: serving, monitoring and retraining when the base model changes.
- A strong general model tested on your own data. If it already passes, do not finetune.

## 4. Choose the base model, finetune type and method

- **Base model.** Start with the strongest model that is affordable for the feasibility test. Test smaller models against it later. For chat or instruction tasks, use a post-trained model, not a raw base.
- **Finetune type.** Use supervised finetuning on (input, output) pairs by default. Use preference finetuning only when the goal is a preferred answer and you hold (instruction, winning response, losing response) data. Run continued pre-training first when domain text is plentiful and labels are scarce. Use infilling when the task edits text in place.
- **Method.** Default to LoRA on the query and value matrices. Add feedforward matrices when memory allows and attention-only results fall short.
- **Full finetuning.** Use it only when you have large data, one model to serve and memory for it. Test it when LoRA misses the quality target on large data.
- **QLoRA.** Use it when GPU memory blocks LoRA on the base weights. It costs training time.
- **Distillation.** Use it when you need a cheaper model and have little labeled data. Finetune the strongest affordable model, generate more data with it, then train the cheaper model on that data.
- **Partial finetuning.** Do not use it when you need quality close to LoRA. It trains a layer subset and is parameter-inefficient.
- **Tooling.** Check framework support for the base model before you commit to LoRA. Use a hosted finetuning API for a quick test. Use a framework when you need control of the settings.

Run the memory estimate before you request hardware:

```bash
python3 scripts/training_memory.py --params-b 13 --method lora --rank 8 --hidden-size 5120 --layers 40 --modules-per-layer 2 --activation-gb 4 --gpu-gb 24
```

Run it from the skill folder. Read the output with these rules:

- `total` above device memory: switch to QLoRA or a smaller base. Lowering the rank saves little memory, so do not rely on it.
- Weights alone above device memory: LoRA does not help. Quantize the base or pick a smaller model.
- `--activation-gb 0` (the default): the verdict omits activations. Measure activation memory on a real batch at the longest sequence length, then pass it. Enable gradient checkpointing if the total is still too high.
- Add distributed training only when one device cannot hold the run.
- The output is a lower bound. Read [memory math](references/memory-math.md) when you size a run, pick a bit width or decide how to handle activations and mixed precision.

## 5. Set the settings and read the loss curve

Read [settings and base model](references/settings-and-base-model.md) when you set the learning rate, batch size, epochs or loss weights, or when you switch base models. Apply these rules:

- Search learning rates between 1e-7 and 1e-3 when no prior run exists. Raise the rate while the loss stays stable. Lower it when the loss fluctuates.
- Watch validation loss at every checkpoint. Keep the checkpoint with the lowest validation loss, and stop when training loss falls while validation loss rises.
- Choose the checkpoint on the eval set. A falling loss does not prove better behavior.

## 6. Plan the adapters, merges and serving

Read [adapters and merging](references/adapters-and-merging.md) when you set LoRA parameters, serve several adapters or combine models. Apply these rules:

- One served model: merge the LoRA weights into the base. Inference then runs at base model speed.
- Many variants on one base: keep the adapters separate and load one per task. This needs a serving stack with multi-LoRA support.
- Several finetuned models for one base: finetune the tasks in parallel from the same base, then merge. Test the merge against each parent on your task.
- Latency-critical serving: avoid methods that add layers at inference, such as adapters.
- Do not concatenate adapters to save memory. It does not reduce memory compared with separate models.

## 7. Write the plan and the stop rules

Before the first run, write the plan in the output format. Set these rules now, not after you see results:

- The eval gate that the candidate must pass, and the baseline that it must beat.
- The test split is for the final decision only. Do not tune on it.
- The switch rule for a new base model: the gain on the primary metric that justifies a switch, stated as a number, and the retraining cost.

## Traps

- **Wrong:** finetune to teach new facts. **Right:** add RAG for facts. Finetuning on low-quality facts can increase hallucination.
- **Wrong:** size gradient memory from the total parameter count. **Right:** size it from the trainable count. LoRA shrinks gradients and optimizer states, not the weights.
- **Wrong:** expect LoRA to fit a model that the weights alone do not fit. **Right:** quantize the base (QLoRA) or pick a smaller model.
- **Wrong:** read the script total as the peak. **Right:** add measured activation memory and framework overhead, such as fp32 master weights. The total is a lower bound.
- **Wrong:** judge the run on training loss. **Right:** judge on validation loss and the eval set. Test every target task, because finetuning for one task can lower quality on others.
- **Wrong:** start with the weakest base to save compute. **Right:** start with the strongest affordable base, then test smaller models against it.
- **Wrong:** quote a current price, model ranking or version from memory. **Right:** check the provider docs and a current benchmark for each claim.

## Output

Return a short plan with these fields:

```text
Failure labels:        information N, behavior N, mixed N
Ladder step:           the step the plan starts from, and why earlier steps fail
Decision:              finetune / RAG / both / no finetune, with the eval number behind it
Base model:            name, reason, and the stronger model used as benchmark
Type and method:       SFT / preference / continued pre-training, lora / qlora / full, rank, matrices
Memory:                total GB, device GB, verdict, activation measurement status
Settings:              learning rate range, batch size, epochs, prompt loss weight
Serving:               merged, or separate adapters, and the storage count
Gates and stop rules:  primary metric, baseline, guardrails, switch rule
```

## Related skills

- `dataset-engineering`: data preparation and annotation.
- `transformers` and `pytorch-lightning`: training code.
- `rag-design`: retrieval design.
- `prompt-design`: prompt experiments.
- `eval-design`: the eval set and metrics.
- `llm-output-control`: structured outputs.
- `optimize-for-gpu`: speed and kernels.
- `model-selection`: choosing among base models.
