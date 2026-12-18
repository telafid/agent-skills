---
name: literature-review
description: Plan and write a systematic, scoping or narrative literature review with recorded searches in arXiv, Semantic Scholar, OpenAlex, PubMed and other databases, screening counts, thematic synthesis and checked citations. Use when the user asks for a literature review, a related-work section, a state-of-the-art survey, a PRISMA flow, a reproducible search strategy, or to verify the references in a review or paper draft.
---

# Write a literature review

A review is only as good as its search. Record each query, each date and each count while you work, so another person can repeat the search. Separate what a source says from what you infer.

## 1. Plan before you search

1. Write the question. For ML and AI, name the task, the method family, the evaluation setting and the time range. For clinical topics, use PICO (population, intervention, comparator, outcome).
2. Choose the review type: systematic (exhaustive, reproducible), scoping (map the field) or narrative (expert synthesis). Tell the user which one you produce. A narrative review cannot claim complete coverage.
3. Write the inclusion and exclusion criteria before screening: dates, languages, publication types (preprints yes or no), study types, minimum evaluation requirements.
4. List two to four concepts. For each concept, list synonyms, abbreviations and older names. For example, "retrieval-augmented generation", "RAG", "retrieval-enhanced", "open-domain QA with retrieval".

## 2. Search more than one database

Choose the sources for the field and justify them. For ML and AI, use at least arXiv plus OpenAlex or Semantic Scholar. Add DBLP or the ACL Anthology for venue coverage. For biomedical topics, use PubMed and Europe PMC. API details and query syntax are in [Search strategies](references/search-strategies.md). For endpoints and quiet failures of each API, use the `paper-lookup` skill if it is installed.

For each search, record: database, exact query string, filters, date run, total count reported, count exported. Save raw exports to `sources/`.

Web search (for example the `exa-search` or `parallel-web` skills) is good for scoping and for finding leads. A ranked web result list is not an exhaustive search. Record it apart from database searches.

## 3. Deduplicate and screen

1. Merge exports. Remove duplicate records by normalized DOI, then by arXiv ID, then by normalized title plus first author and year.
2. Link reports of one study: preprint, conference version, journal extension, code release. Keep a study-to-report map. Count a study once.
3. Screen titles and abstracts against the criteria. Then screen full texts. Record the reason for each full-text exclusion.
4. Do not use citation counts or venue prestige as an inclusion rule. Recent and negative papers must have the same chance of inclusion.
5. For a systematic review, use two independent screeners for full-text decisions, or state that only one screener was used.
6. Do backward chaining (reference lists of included papers) and forward chaining (papers that cite them, through Semantic Scholar or OpenAlex). Apply the same criteria.

Keep PRISMA counts: records identified per source, duplicates removed, records screened, reports sought, reports not retrieved, reports assessed, reports excluded with reasons, studies included. Report counts can be larger than study counts.

## 4. Extract and appraise

Use one extraction table for all included studies: task, data, method, baselines, metrics, main result with uncertainty, compute, code availability, limitations. For ML papers, also record: are baselines tuned with the same budget, are there several seeds, is the test set possibly in the pretraining data, is the evaluation on a held-out benchmark. Use the `scientific-critical-thinking` skill for appraisal when it is installed.

Never extract from a title, abstract or web snippet as if you read the full paper. If you did not get the full text, mark the study "full text not retrieved".

## 5. Synthesize by theme

Group findings by theme, method family or question, not paper by paper. Compare results only on the same benchmark, split and metric. Point out where results disagree and why (data, scale, evaluation protocol). State the gaps. Give numbers with their setting.

## 6. Verify every citation

Run the bundled checker on the draft:

```bash
python3 scripts/verify_citations.py review.md --output review_citation_report.json
```

It uses only the Python standard library. It extracts DOIs, checks registration at doi.org, reads Crossref metadata and writes a JSON report. It exits with code 1 when any DOI is unresolved. Read the result like this:

- `verified`: the DOI is registered. Compare the title, authors and year with your reference.
- `missing`: the DOI is not registered. Fix it.
- `inconclusive`: a network, rate or syntax problem. Run again later. It is not proof of fabrication.
- `metadata_unavailable`: the DOI is registered but not in Crossref (arXiv and Zenodo use DataCite). Check by hand.

The script does not check references with no DOI, retractions or claim support. For each citation, also confirm that the source supports the exact statement, and check for retraction notices.

## 7. Write the document

Use the structure in [Review template](references/review-template.md). Put the search date in the methods. Include the PRISMA flow for a systematic review. Use a citation manager format (BibTeX or CSL JSON) and render with Pandoc when the user wants a PDF.

## Pitfalls

- One database only.
- Search strings not recorded, so the review cannot be repeated.
- A paper-by-paper summary with no synthesis.
- A DOI that exists but points to a different paper.
- Preprint and published version counted as two studies.
- Leaderboard numbers compared across different splits or metrics.
- No search date, in a field that changes every month.
