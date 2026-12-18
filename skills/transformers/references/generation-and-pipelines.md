# Generation and pipelines

## Batched chat generation

```python
import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

ckpt = "Qwen/Qwen2.5-0.5B-Instruct"
tok = AutoTokenizer.from_pretrained(ckpt, padding_side="left")
if tok.pad_token is None:
    tok.pad_token = tok.eos_token
model = AutoModelForCausalLM.from_pretrained(ckpt, dtype="auto", device_map="auto").eval()

chats = [[{"role": "user", "content": q}] for q in questions]
texts = [tok.apply_chat_template(c, add_generation_prompt=True, tokenize=False) for c in chats]
inputs = tok(texts, return_tensors="pt", padding=True, add_special_tokens=False).to(model.device)

with torch.inference_mode():
    out = model.generate(**inputs, max_new_tokens=128, do_sample=False,
                         pad_token_id=tok.pad_token_id)
answers = tok.batch_decode(out[:, inputs["input_ids"].shape[1]:], skip_special_tokens=True)
```

Set `add_special_tokens=False` when you tokenize text that the chat template already formatted. Otherwise the BOS token appears two times.

## Decoding options

| Goal | Settings |
|---|---|
| Repeatable output | `do_sample=False` |
| Varied output | `do_sample=True, temperature=0.7, top_p=0.9` |
| Less repetition | `repetition_penalty=1.1` or `no_repeat_ngram_size=3` |
| Stop on a token | `eos_token_id=[...]` |
| Several candidates | `num_return_sequences=n` with sampling |
| Stream tokens | `TextStreamer(tok)` passed as `streamer=` |

Save defaults in a `GenerationConfig` and pass it as `generation_config=` when several scripts must use the same settings.

## Pipelines

Use `pipeline(task, model=ckpt, device=...)` for quick inference. Pass `dtype=` and `device_map=` as for models.

| Task string | Model class |
|---|---|
| `text-classification` | `AutoModelForSequenceClassification` |
| `token-classification` | `AutoModelForTokenClassification` (set `aggregation_strategy="simple"`) |
| `text-generation` | `AutoModelForCausalLM` |
| `fill-mask` | `AutoModelForMaskedLM` |
| `feature-extraction` | `AutoModel` |
| `image-classification` | `AutoModelForImageClassification` |
| `automatic-speech-recognition` | `AutoModelForSpeechSeq2Seq` or CTC models |
| `zero-shot-classification` | An NLI model |

In v5 some text-to-text pipelines are removed. For summarization or translation, load the seq2seq model with `AutoModelForSeq2SeqLM` and call `generate`, or use an instruct model with a chat prompt.

Pass a list of inputs and `batch_size=` for throughput. Pipelines do not batch by default.

## Embeddings

For sentence embeddings from `AutoModel`, use mean pooling over `last_hidden_state` with the attention mask. Do not use the first token unless the model card says so. Normalize the vectors before cosine similarity.
