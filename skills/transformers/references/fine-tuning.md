# Fine-tuning

## Data preparation

```python
from datasets import load_dataset

ds = load_dataset("csv", data_files="data.csv")["train"]
ds = ds.class_encode_column("label")
split = ds.train_test_split(test_size=0.2, seed=42, stratify_by_column="label")
val_test = split["test"].train_test_split(test_size=0.5, seed=42, stratify_by_column="label")
train_ds, val_ds, test_ds = split["train"], val_test["train"], val_test["test"]

def tokenize(batch):
    return tok(batch["text"], truncation=True, max_length=256)

train_ds = train_ds.map(tokenize, batched=True)
```

Split before tokenization. When the same author or document appears in many rows, split by that group with scikit-learn `GroupShuffleSplit` and build the datasets from the index lists.

## compute_metrics

```python
import numpy as np
from sklearn.metrics import accuracy_score, f1_score

def compute_metrics(eval_pred):
    logits, labels = eval_pred
    preds = np.argmax(logits, axis=-1)
    return {"accuracy": accuracy_score(labels, preds),
            "f1": f1_score(labels, preds, average="macro")}
```

`metric_for_best_model="f1"` refers to the key `eval_f1`. Set `greater_is_better=True` for scores and `False` for losses.

## TrainingArguments that matter

| Argument | Advice |
|---|---|
| `learning_rate` | 1e-5 to 5e-5 for full fine-tuning of encoders. 1e-4 to 3e-4 for LoRA |
| `per_device_train_batch_size` and `gradient_accumulation_steps` | Effective batch is their product times the device count |
| `num_train_epochs` | 2 to 5 for most classification tasks |
| `warmup_ratio` | 0.05 to 0.1 |
| `bf16` or `fp16` | bf16 on Ampere or newer, fp16 on older GPUs, neither on CPU |
| `gradient_checkpointing` | Saves memory, costs about 20 to 30 percent speed |
| `eval_strategy`, `save_strategy` | Same value when `load_best_model_at_end=True` |
| `save_total_limit` | Limit disk use |
| `seed` and `data_seed` | Set both for repeatable runs |
| `report_to` | `"none"` unless the user wants a tracker |

## LoRA with PEFT

```python
from peft import LoraConfig, get_peft_model

config = LoraConfig(r=16, lora_alpha=32, lora_dropout=0.05,
                    target_modules=["q_proj", "v_proj"], task_type="CAUSAL_LM")
model = get_peft_model(model, config)
model.print_trainable_parameters()
```

The names in `target_modules` depend on the architecture. Print `model.named_modules()` to find them.

## Causal LM fine-tuning

- Format each example with the chat template that you will use at inference time.
- Use `DataCollatorForLanguageModeling(tok, mlm=False)` for plain language modeling.
- To train only on answers, set the label of prompt tokens to `-100`.

## Common errors

| Error | Cause |
|---|---|
| Loss is `nan` with fp16 | Overflow. Use bf16 or lower the learning rate |
| CUDA out of memory | Lower the batch size, add gradient accumulation, enable gradient checkpointing |
| `eval_f1` not found | `compute_metrics` does not return `f1` |
| Labels out of range | `num_labels` does not match the label set |
| Same prediction for every row | Learning rate too high, or labels not shuffled |
