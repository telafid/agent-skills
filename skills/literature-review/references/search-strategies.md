# Search strategies

Use this file to build and record database searches. Check each API contract in its official docs before a large export.

## Build the query

1. Split the question into two to four concepts.
2. For each concept, join synonyms with `OR`. Join concepts with `AND`.
3. Test the query against three to five papers that you know are eligible. If the query misses one, add the missing term.
4. Note each change to the query and the reason.

Example for "evaluation of LLM agents on software tasks":

```text
("large language model" OR LLM OR "language agent" OR "coding agent")
AND (benchmark OR evaluation OR "test suite")
AND ("software engineering" OR "code repair" OR "issue resolution" OR SWE-bench)
```

## Record each search

```markdown
| Database | Date run | Query | Filters | Reported total | Exported |
|---|---|---|---|---|---|
| arXiv API | 2026-12-18 | ti:"coding agent" OR abs:"coding agent" | cat:cs.SE, 2023 to 2026 | 412 | 412 |
| OpenAlex | 2026-12-18 | search=coding agent benchmark | from_publication_date:2023-01-01 | 1,930 | 1,930 |
```

Save each raw export under `sources/` with the date in the file name.

## arXiv

Docs: [arXiv API manual](https://info.arxiv.org/help/api/user-manual.html).

```bash
curl --fail-with-body --get "https://export.arxiv.org/api/query" \
  --data-urlencode 'search_query=cat:cs.CL AND abs:"retrieval augmented"' \
  --data-urlencode "start=0" --data-urlencode "max_results=200" \
  --data-urlencode "sortBy=submittedDate" --data-urlencode "sortOrder=descending" \
  -o sources/arxiv-p0.xml
```

- Fields: `ti:`, `au:`, `abs:`, `cat:`, `all:`. `title:` is not a field. arXiv changes unknown prefixes to `all:` with no error.
- Read `opensearch:totalResults`. Wait at least 3 seconds between pages. Use pages of 2,000 or fewer. Offsets do not go past about 30,000 results, so split by date or category.
- Keep the version suffix (`v2`) and the `published` and `updated` dates.
- arXiv is not peer review. Record the venue version if one exists.

## Semantic Scholar

Docs: [Graph API](https://api.semanticscholar.org/api-docs/graph).

- Relevance search (`/graph/v1/paper/search`) gives at most 1,000 results. It is not an exhaustive export.
- Bulk search (`/graph/v1/paper/search/bulk`) supports `+`, `|`, `-`, quotes and parentheses, and pages with a `token`. Its `total` is an estimate.
- Use `/paper/{id}/citations` and `/paper/{id}/references` for forward and backward chaining.
- Send `x-api-key: $S2_API_KEY` if the user has a key. Without a key, expect 429 responses and back off.

## OpenAlex

Docs: [OpenAlex paging](https://help.openalex.org/api/paging/).

```bash
curl -s --get "https://api.openalex.org/works" \
  --data-urlencode "search=coding agent benchmark" \
  --data-urlencode "filter=from_publication_date:2023-01-01" \
  --data-urlencode "per_page=100" --data-urlencode "cursor=*" \
  -o sources/openalex-p0.json
```

Follow `meta.next_cursor` until it is null. Compare the retrieved count with `meta.count`.

## PubMed and Europe PMC

For biomedical questions, search PubMed with MeSH terms and free text together, for example `"Neoplasms"[MeSH] OR cancer[tiab]`. One ESearch call returns at most 10,000 IDs. Split by date if the total is larger. Use Europe PMC with `SRC:"PPR"` for bioRxiv and medRxiv preprints by keyword.

## Venue sources for ML

- DBLP (`https://dblp.org/search/publ/api?q=<query>&format=json`) for conference and journal records in computer science.
- ACL Anthology for NLP venues.
- OpenReview for ICLR, NeurIPS and other venues that publish reviews.

## Deduplicate

Normalize before you compare:

```python
import re, unicodedata

def norm_title(t):
    t = unicodedata.normalize("NFKD", t).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", " ", t).strip()

def key(rec):
    if rec.get("doi"):
        return "doi:" + rec["doi"].lower().removeprefix("https://doi.org/")
    if rec.get("arxiv_id"):
        return "arxiv:" + re.sub(r"v\d+$", "", rec["arxiv_id"])
    return "t:" + norm_title(rec["title"]) + "|" + rec.get("first_author", "").lower() + "|" + str(rec.get("year", ""))
```

Deduplication removes repeated records. It does not link a preprint to its later venue version, which often has a different DOI. Link those by title, authors and arXiv ID in the study-to-report map.
