# API reference

Endpoints and limits were checked against the official docs listed in each section. Counts and limits change. Read the docs again when a call behaves in a new way.

## Identifier formats

| Identifier | Example | Accepted by |
|---|---|---|
| DOI | `10.1038/nature12373` | All |
| arXiv ID | `1706.03762`, legacy `hep-th/9901001` | arXiv, Semantic Scholar (`ARXIV:`) |
| PMID | `34567890` | PubMed, Europe PMC, Semantic Scholar (`PMID:`), OpenAlex (`pmid:`) |
| PMCID | `PMC7029759` | PMC, Europe PMC |
| OpenAlex ID | `W2741809807` | OpenAlex |
| Semantic Scholar ID | 40 hex characters, or `CorpusId:215416146` | Semantic Scholar |
| ORCID | `0000-0001-6187-6610` | OpenAlex, Crossref |

When an identifier fails in one service, convert it and try another before you change the query.

## OpenAlex

Docs: [help.openalex.org](https://help.openalex.org/). Base: `https://api.openalex.org`. Key optional (`api_key` parameter or `Authorization: Bearer`). Single lookups by ID are cheap. Search calls use a daily budget.

```bash
curl -s "https://api.openalex.org/works/doi:10.7717/peerj.4375"
curl -s --get "https://api.openalex.org/works" \
  --data-urlencode "search=retrieval augmented generation" \
  --data-urlencode "filter=from_publication_date:2024-01-01,type:article" \
  --data-urlencode "sort=cited_by_count:desc" \
  --data-urlencode "per_page=10"
```

- Filters: `from_publication_date`, `to_publication_date`, `publication_year`, `type`, `is_oa`, `cited_by_count:>100`, `authorships.author.id`, `doi`, `topics.id`. Join with commas. `|` is OR inside one filter.
- `per_page` max 100. Page offset stops at 10,000 results. For more, use `cursor=*` and follow `meta.next_cursor` until it is null.
- `meta.count` is the total. Compare it with what you retrieved.
- Abstracts come as `abstract_inverted_index` (`{word: [positions]}`). Rebuild it as below. A null index means no abstract.

```python
def abstract(inv):
    if not inv:
        return None
    pos = {p: w for w, ps in inv.items() for p in ps}
    return " ".join(pos[i] for i in sorted(pos))
```

## arXiv

Docs: [arXiv API manual](https://info.arxiv.org/help/api/user-manual.html). Base: `https://export.arxiv.org/api/query`. No key. One request every 3 seconds, one connection at a time.

```bash
curl -s "https://export.arxiv.org/api/query?id_list=1706.03762"
curl -s --get "https://export.arxiv.org/api/query" \
  --data-urlencode 'search_query=ti:"mixture of experts" AND cat:cs.LG' \
  --data-urlencode "sortBy=submittedDate" --data-urlencode "sortOrder=descending" \
  --data-urlencode "max_results=20"
```

- Field prefixes: `ti`, `au`, `abs`, `co`, `jr`, `cat`, `rn`, `all`. Operators: `AND`, `OR`, `ANDNOT`.
- An unknown prefix is silently changed to `all:`. Compare the feed `<title>`, which echoes the executed query, with your query.
- A bad parameter returns HTTP 200 with one entry titled `Error`. Check for it before you read entries.
- Throttling returns the plain text `Rate exceeded.` (HTTP 429), not XML. Wait. A rejected malformed request is throttled longer. Fix it before you retry.
- No match gives `totalResults` 0 and no entries. Report "not found in arXiv".
- `<arxiv:doi>` is the DOI of the journal version and is often absent. It is not the arXiv DOI.
- Results are cached daily. A new paper can take a day to show in search.

Parse the Atom feed with the standard library:

```python
import xml.etree.ElementTree as ET
ns = {"a": "http://www.w3.org/2005/Atom", "x": "http://arxiv.org/schemas/atom"}
root = ET.fromstring(xml_bytes)
for e in root.findall("a:entry", ns):
    title = " ".join(e.findtext("a:title", "", ns).split())
    if title == "Error":
        raise RuntimeError(e.findtext("a:summary", "", ns))
    arxiv_id = e.findtext("a:id", "", ns).rsplit("/abs/", 1)[-1]   # keeps the vN suffix
    authors = [a.findtext("a:name", "", ns) for a in e.findall("a:author", ns)]
    print(arxiv_id, title, authors, e.findtext("a:published", "", ns)[:10])
```

## Semantic Scholar

Docs: [Academic Graph API](https://api.semanticscholar.org/api-docs/). Base: `https://api.semanticscholar.org/graph/v1`. Key optional (`x-api-key: $S2_API_KEY`). With no key, the shared pool often returns 429.

```bash
curl -s "https://api.semanticscholar.org/graph/v1/paper/ARXIV:1706.03762?fields=title,year,authors,citationCount,externalIds,openAccessPdf"
curl -s "https://api.semanticscholar.org/graph/v1/paper/DOI:10.1038/nature12373/citations?fields=title,year&limit=100"
curl -s --get "https://api.semanticscholar.org/graph/v1/paper/search" \
  --data-urlencode "query=speculative decoding" --data-urlencode "year=2023-2025" \
  --data-urlencode "fields=title,year,venue,citationCount" --data-urlencode "limit=20"
```

- Always pass `fields`. The default is only `paperId` and `title`.
- Relevance search: `limit` max 100, at most 1,000 results through `offset`. Bulk search (`/paper/search/bulk`) pages with `token`, and its `total` is an estimate.
- Citations and references: `limit` max 1000, follow `next` as the next `offset`.
- `/paper/search/match?query=<title>` returns the best title match with `matchScore`. Check authors and year.
- Batch: `POST /paper/batch?fields=...` with `{"ids": [...]}`, max 500. The result keeps the input order and has null for unknown IDs.
- Recommendations: `https://api.semanticscholar.org/recommendations/v1/papers/forpaper/<id>?fields=...` returns `recommendedPapers`.

## Crossref

Docs: [Crossref REST API](https://www.crossref.org/documentation/retrieve-metadata/rest-api/). Base: `https://api.crossref.org`. No key. Add `mailto=<user email>` only if the user gives one.

```bash
curl -s "https://api.crossref.org/works/10.1038%2Fnature12373"
curl -s --get "https://api.crossref.org/works" \
  --data-urlencode "query.bibliographic=Attention is all you need Vaswani 2017" --data-urlencode "rows=5"
curl -s --get "https://api.crossref.org/works" \
  --data-urlencode "filter=update-type:retraction" --data-urlencode "query=<title words>" --data-urlencode "rows=10"
```

- `title` and `container-title` are arrays. Dates are in `published.date-parts` as `[[year, month, day]]`. Abstracts can contain JATS tags.
- `rows` max 1000. `offset` max 10,000. For more, use `cursor=*` and `next-cursor`. Stop when a page has fewer items than `rows`. Cursors expire after 5 minutes.
- A retraction search returns the notice. Its `update-to` field names the retracted DOI. Read that link before you label a paper retracted.
- Crossref holds only Crossref DOIs. DataCite DOIs (arXiv, Zenodo, many datasets) return 404 here.

## Unpaywall

Docs: [Unpaywall API](https://unpaywall.org/products/api). One endpoint matters:

```bash
curl -s --get "https://api.unpaywall.org/v2/10.1038/nature12373" --data-urlencode "email=$USER_EMAIL"
```

Read `is_oa`, `oa_status` and `best_oa_location.url_for_pdf`. Placeholder emails are rejected with 422. The old search route is retired. Use OpenAlex to discover papers and Unpaywall only per DOI.

## Europe PMC

Docs: [Europe PMC REST](https://europepmc.org/RestfulWebService). Base: `https://www.ebi.ac.uk/europepmc/webservices/rest`. No key.

```bash
curl -s --get "https://www.ebi.ac.uk/europepmc/webservices/rest/search" \
  --data-urlencode 'query=(SRC:"PPR" AND "organoid")' \
  --data-urlencode "format=json" --data-urlencode "pageSize=25" --data-urlencode "resultType=lite"
```

- It searches PubMed, PMC full text and preprints (bioRxiv, medRxiv and others) at once.
- `pageSize` max 1000. Use `cursorMark` for deep paging. `hitCount` is the total.
- Sort syntax has a space: `sort=CITED desc`.
- Errors can arrive in a 200 body with `errCode`. Check for it.
- An ID is a pair: `MED/32117569` or `PPR/PPR1283561`. Keep the source.
- `/{PMCID}/fullTextXML` returns 404 when the article is not open access. That is a clean answer.

## PubMed

Docs: [E-utilities](https://www.ncbi.nlm.nih.gov/books/NBK25501/). Base: `https://eutils.ncbi.nlm.nih.gov/entrez/eutils`.

```bash
curl -s --get "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi" \
  --data-urlencode "db=pubmed" --data-urlencode "term=large language model[TI] AND 2024[PDAT]" \
  --data-urlencode "retmode=json" --data-urlencode "retmax=20"
curl -s "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&id=34567890&retmode=json"
```

- `esearch` returns at most 10,000 IDs for one query. Split large searches by date range and remove duplicates.
- PubMed has no full text. Use Europe PMC or PMC.
