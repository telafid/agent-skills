---
name: transformers
description: Load, run and fine-tune Hugging Face Transformers models when the user asks to use AutoModel or AutoTokenizer, run a pipeline, generate text with an LLM, apply a chat template, fine-tune with Trainer and TrainingArguments, or choose device, dtype or quantization for a Hub model.
---

# Use Hugging Face Transformers

Most failures with Transformers come from a mismatch: a tokenizer from one checkpoint and weights from another, a dtype that the hardware does not support, or a prompt format that the model was not trained on. Check these first. Then write the smallest code that does the task.

## 1. Check the environment

1. Print `transformers.__version__` and `torch.__version__`. Transformers v5 supports only PyTorch. It removed the TensorFlow and JAX backends and some pipelines (for example `summarization` and `translation`). Read the v5 migration guide when old code fails.
2. Find the device. Use `torch.cuda.is_available()` and `torch.backends.mps.is_available()`. On CPU, use a small model.
3. For gated or private models, use `hf auth login` or the `HF_TOKEN` environment variable. Do not write a token into code, a notebook or a config file.
4. Set `trust_remote_code=True` only after you read the custom code, and pin `revision=` to a commit hash.

## 2. Load the tokenizer and the model from the same checkpoint

```python
import torch
from transformers import AutoModelForSequenceClassification, AutoTokenizer

ckpt = "distilbert/distilbert-base-uncased"
tok = AutoTokenizer.from_pretrained(ckpt)
model = AutoModelForSequenceClassification.from_pretrained(
    ckpt, num_labels=3, id2label=id2label, label2id=label2id,
)
```

- Always load the tokenizer from the checkpoint of the model, or from the directory where you saved both. A different tokenizer gives wrong token IDs and no error.
- Use the `AutoModelFor<Task>` class for the task. A base `AutoModel` has no task head. A warning about newly initialized head weights is normal before fine-tuning. It is a bug at inference time.
- Save both with `model.save_pretrained(path)` and `tok.save_pretrained(path)`.

## 3. Choose device and dtype

| Hardware | Load with |
|---|---|
| CPU | `dtype=torch.float32` (default) |
| NVIDIA Ampere or newer (A100, L4, RTX 30xx and later) | `dtype=torch.bfloat16`, `device_map="auto"` |
| Older NVIDIA (T4, V100) | `dtype=torch.float16`. These cards do not support bf16 well |
| Apple silicon | `dtype=torch.float16` on `mps`, check each op |
| Model too large for memory | 4-bit or 8-bit with `BitsAndBytesConfig` (CUDA only) |

In v5 the argument is `dtype=`. Old code uses `torch_dtype=`. Estimate memory first: parameters times bytes per parameter (4 for fp32, 2 for bf16 and fp16), plus activations and the KV cache. Call `model.eval()` and use `torch.inference_mode()` for inference.

## 4. Generate text correctly

- For a chat or instruct model, build the prompt with `tok.apply_chat_template(messages, add_generation_prompt=True, return_tensors="pt", return_dict=True)`. Do not write role tokens by hand.
- Use `max_new_tokens`, not `max_length`. `max_length` counts the prompt.
- For batched generation with a decoder-only model, set `tok.padding_side = "left"`. If the tokenizer has no pad token, set `tok.pad_token = tok.eos_token`. Pass the `attention_mask`.
- Use `do_sample=False` for repeatable output. Set `temperature` and `top_p` only with `do_sample=True`.
- Decode only the new tokens: `out[:, inputs["input_ids"].shape[1]:]`.

See [generation and pipelines](references/generation-and-pipelines.md) for decoding options and pipeline tasks.

## 5. Fine-tune with Trainer

```python
from transformers import DataCollatorWithPadding, Trainer, TrainingArguments

args = TrainingArguments(
    output_dir="out", eval_strategy="epoch", save_strategy="epoch",
    load_best_model_at_end=True, metric_for_best_model="f1",
    learning_rate=2e-5, per_device_train_batch_size=16, num_train_epochs=3,
    weight_decay=0.01, bf16=use_bf16, seed=42, report_to="none",
)
trainer = Trainer(
    model=model, args=args, train_dataset=train_ds, eval_dataset=val_ds,
    processing_class=tok, data_collator=DataCollatorWithPadding(tok),
    compute_metrics=compute_metrics,
)
trainer.train()
```

1. Split the data before you tokenize. Keep a test split that the Trainer never sees. Split by group (author, document, user) when rows are related.
2. Tokenize with `truncation=True` and pad in the collator, not to a fixed length.
3. Set `eval_strategy` and `save_strategy` to the same value when `load_best_model_at_end=True`.
4. Use `processing_class=` for the tokenizer. The `tokenizer=` argument is removed in v5.
5. Write `compute_metrics` that matches the task. Use macro F1 for imbalanced classes, not accuracy alone.
6. Run `trainer.evaluate(test_ds)` one time at the end.
7. For large models, use PEFT (LoRA) and gradient checkpointing before you add GPUs.

The training reference is in [fine-tuning](references/fine-tuning.md).

## 6. Verify

- Run one batch first and check the output shapes and the loss value. A loss near `log(num_labels)` at step 0 is normal.
- Compare with a simple baseline, such as TF-IDF with logistic regression for text classification.
- Reload the saved directory and check that it gives the same prediction for a fixed input.
