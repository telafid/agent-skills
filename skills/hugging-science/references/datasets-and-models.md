# Datasets and models

Official docs: [datasets loading](https://huggingface.co/docs/datasets/loading), [streaming](https://huggingface.co/docs/datasets/stream), [HfApi](https://huggingface.co/docs/huggingface_hub/package_reference/hf_api), [inference](https://huggingface.co/docs/huggingface_hub/guides/inference).

## Environment

Use a separate project environment and pin versions. Recent `datasets` releases need `huggingface-hub` below 2.0, so installing the latest of every package can conflict.

```bash
uv pip install datasets 'huggingface-hub<2' transformers torch gradio-client python-dotenv
```

## Discover on the Hub

```python
from huggingface_hub import HfApi
api = HfApi()
for m in api.list_models(search="esm2", sort="downloads", limit=10):
    print(m.id, m.pipeline_tag, m.downloads)
for d in api.list_datasets(search="antibody", sort="downloads", limit=10):
    print(d.id)
```

## Dataset: metadata, then a bounded sample

```python
from dotenv import load_dotenv
load_dotenv()                       # only if the project keeps HF_TOKEN in .env
from datasets import Dataset, get_dataset_config_names, load_dataset
from huggingface_hub import HfApi

repo = "opig/OAS"
revision = HfApi().dataset_info(repo).sha          # pin the commit
print(get_dataset_config_names(repo, revision=revision))

ds = load_dataset(repo, name="paired", revision=revision, split="train", streaming=True)
first = next(iter(ds))
print(first.keys())                                # check real column names
if "meta_Species" not in first:
    raise ValueError("Schema changed. Inspect the config again.")
sample = Dataset.from_list(list(ds.filter(lambda r: r["meta_Species"] == "human").take(100)))
if len(sample) == 0:
    raise ValueError("No rows matched")
```

- `streaming=True` with `split` gives an `IterableDataset`. Without `split` it gives a dict of splits.
- `filter` on a stream is lazy and runs on your machine. It can read many rows to find 100 matches.
- Call `Dataset.from_list` only on a bounded subset.

Checks before training:

- Alphabets, ambiguity codes and special tokens match the model tokenizer.
- Shapes, dtypes, units, coordinate systems and missing values are what you expect. Scientific images can be FITS, DICOM or NIfTI. A generic image decoder does not validate them.
- The split keeps groups apart: protein family or homology cluster, molecular scaffold, patient, donor, species, chromosome or time.
- Near duplicates and overlap with the pretraining corpus are removed or reported.
- License, preprocessing and tokenizer revisions are recorded with the data commit.

## Model: local Transformers

```python
import torch
from transformers import AutoModel, AutoTokenizer

model_id = "facebook/esm2_t12_35M_UR50D"
tok = AutoTokenizer.from_pretrained(model_id, revision="<commit-sha>")
model = AutoModel.from_pretrained(model_id, revision="<commit-sha>").eval()

seqs = ["MKTAYIAKQR", "ACDE"]
if any(len(s) > 1022 for s in seqs):
    raise ValueError("Choose a strategy for long sequences. Do not truncate silently.")
batch = tok(seqs, padding=True, return_tensors="pt", return_special_tokens_mask=True)
keep = batch.pop("special_tokens_mask").eq(0) & batch["attention_mask"].bool()
with torch.inference_mode():
    hidden = model(**batch).last_hidden_state
per_residue = [h[k] for h, k in zip(hidden, keep)]
seq_embeddings = torch.stack([h.mean(0) for h in per_residue])
assert [len(h) for h in per_residue] == [len(s) for s in seqs]
```

These are features. They are not mutation effects or structures. Those need another head or model.

Memory: two bytes per parameter is only the BF16 weight size. Add activations, batch, sequence length and framework overhead.

## Model: hosted inference

Check the live provider mapping for the exact task first. It changes often.

```python
from huggingface_hub import HfApi
info = HfApi(token=False).model_info("facebook/esm2_t33_650M_UR50D", expand=["inferenceProviderMapping"])
live = {r.provider: r.task for r in (info.inference_provider_mapping or []) if r.status == "live"}
print(live)          # for example {"hf-inference": "fill-mask"}
```

Call `InferenceClient(provider=..., model=..., token=os.environ["HF_TOKEN"])` only for a task in that mapping. Hosted calls can cost money. Confirm with the user first.

## Spaces

```python
from gradio_client import Client
from huggingface_hub import HfApi

info = HfApi(token=False).space_info("hugging-science/BoltzGen_Demo")
print(info.sdk, info.runtime.stage)       # RUNNING, PAUSED, SLEEPING
client = Client("hugging-science/BoltzGen_Demo", token=False)
print(client.view_api(return_format="dict"))
```

Space IDs are case sensitive. Use only endpoints that `view_api` shows. Uploading data to a third-party Space sends it to that operator. Ask the user first when the data is private.
