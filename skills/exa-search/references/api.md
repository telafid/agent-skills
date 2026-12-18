# Search and extract API

Official docs: [Search](https://exa.ai/docs/reference/search), [Contents](https://exa.ai/docs/reference/get-contents), [changelog](https://exa.ai/docs/changelog), [exa-py](https://github.com/exa-labs/exa-py). Both routes are JSON POST requests to `https://api.exa.ai` with the header `x-api-key`. The SDK sets the header. SDK arguments are snake_case. The SDK converts them to camelCase.

## `exa.search(query, **kwargs)`

| Argument | Values | Note |
|---|---|---|
| `type` | `auto`, `fast`, `instant`, `deep-lite`, `deep`, `deep-reasoning` | `auto` is the default. Deep types cost more and take longer. |
| `num_results` | 1 to 100 | Some types have a lower limit. |
| `category` | `publication`, `news`, `company`, `people`, `personal site`, `financial report` | `company` and `people` reject date filters and `exclude_domains`. For GitHub, use `include_domains=["github.com"]`. |
| `include_domains`, `exclude_domains` | list of domains | Paths and wildcard subdomains work. |
| `start_published_date`, `end_published_date` | ISO 8601, for example `2025-01-01T00:00:00Z` | Filters on the estimated publication date. |
| `user_location` | ISO country code, for example `US` | |
| `contents` | `False`, or a dict such as `{"text": True, "highlights": True}` | Omit only if you accept the SDK default. |

Each result has `title`, `url`, `published_date`, `author`, and `text` or `highlights` when requested. Any of these can be missing. Use highlights first, then a slice of text. Do not read `score` as a quality signal.

## `exa.get_contents(urls, **kwargs)`

| Argument | Values | Note |
|---|---|---|
| `urls` | list of 1 to 100 URLs or document IDs | |
| `text` | `True` | Full page text |
| `highlights` | `True` | Relevant passages. If you want only highlights, also pass `text=False`. |
| `max_age_hours` | `0` fresh, `-1` cache only, `1` to `720` | Replaces the old `livecrawl` option. |

The response has `results` and `statuses`. Each status has `id`, `status` (`success` or `error`) and an optional `source` (`cached` or `crawled`).

## Academic domain allow list

```python
SCHOLARLY = [
    "arxiv.org", "openreview.net", "aclanthology.org", "proceedings.mlr.press",
    "papers.nips.cc", "dl.acm.org", "ieeexplore.ieee.org",
    "pubmed.ncbi.nlm.nih.gov", "biorxiv.org", "medrxiv.org",
    "nature.com", "science.org",
]
```

## Save results for follow-up

Save the results to a JSON file so that follow-up questions do not need a new paid call:

```python
import json
rows = [{"title": r.title, "url": r.url, "published_date": r.published_date,
         "author": r.author, "highlights": r.highlights, "text": r.text}
        for r in res.results]
with open("exa-results.json", "w") as f:
    json.dump(rows, f, indent=2)
```

## Test without the network

Mock the client in unit tests so that tests need no key:

```python
from unittest.mock import MagicMock
fake = MagicMock()
fake.search.return_value.results = []
```
