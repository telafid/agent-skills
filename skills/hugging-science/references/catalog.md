# Catalog

## Endpoints

All are public GET requests with no pagination.

| URL | Content |
|---|---|
| `https://huggingscience.co/llms.txt` | Compact index |
| `https://huggingscience.co/llms-full.txt` | Every entry in every topic. Entries repeat across topics. |
| `https://huggingscience.co/topics/<slug>.md` | One topic |
| `https://huggingscience.co/feed.xml` | RSS of new entries |

## Entry schema

```text
### org/name
- **Type**: Protein Language Model
- **Tags**: protein, embeddings
- **HuggingFace**: https://huggingface.co/org/name

One-line description.
```

Blog posts have `Author`, `Date`, `Tags` and `Link` instead of `HuggingFace`.

A short Python parser for a topic file:

```python
import re, urllib.request

def entries(slug):
    url = f"https://huggingscience.co/topics/{slug}.md"
    text = urllib.request.urlopen(url, timeout=30).read().decode()
    for block in re.split(r"^### ", text, flags=re.M)[1:]:
        title, _, body = block.partition("\n")
        fields = dict(re.findall(r"^- \*\*(\w+)\*\*: (.+)$", body, flags=re.M))
        yield {"title": title.strip(), **fields}

for e in entries("materials-science"):
    print(e["title"], e.get("Type"), e.get("HuggingFace") or e.get("Link"))
```

## Topic overlaps

| Task | Topics |
|---|---|
| Drug discovery | chemistry, biology, medicine |
| Protein structure | biology, chemistry |
| Weather forecasting | climate, earth-science, physics |
| Single-cell foundation model | biology, genomics, medicine |
| Battery materials | materials-science, chemistry, energy |
| Bioacoustic species ID | biology, ecology, conservation |

## Common first choices

Confirm each one in the live topic file and on its card before you recommend it.

| Domain | Resource | Note |
|---|---|---|
| Protein embeddings | `facebook/esm2_t33_650M_UR50D`, smaller `esm2_t12_35M_UR50D` | Loads with `transformers`. Masked LM, not a folding model. |
| DNA language model | `arcinstitute/evo2_7b`, `arcinstitute/evo2_40b` | Needs the `evo2` package. 40B needs several H100 GPUs. |
| DNA corpus | `arcinstitute/opengenome2` | 8.8 trillion base pairs. Never download the whole repository by default. |
| Single cell | `arcinstitute/Stack-Large`, `Merck/TEDDY` | Author preprocessing with AnnData. TEDDY is a model repository, not a dataset. |
| Antibodies | `opig/OAS` | Configs `default` and `paired`. Species column is `meta_Species`. |
| Bioacoustics | `EarthSpeciesProject/NatureLM-audio` | Dedicated loader. |
| Materials | LeMaterial | Rows often hold `pymatgen` structures, not tensors. |
| Theorem proving | Kimina-Prover family | Check generated proofs in the exact Lean and mathlib version. |
| Astronomy | `hugging-science/mmu_legacysurvey_dr10_south_21` | HATS and Parquet with image arrays, not FITS files. |
| Binder design demo | `hugging-science/BoltzGen_Demo` (Space) | Check the runtime state before use. |

Catalog membership is not clinical validation, consent or a commercial license.
