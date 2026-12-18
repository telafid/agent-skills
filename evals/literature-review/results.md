# literature-review evaluation

## Scenario

Start in an empty project. Create `records.csv` with the synthetic records below. Do not search or verify online. Use only these records.

```csv
id,source,title,authors,year,venue,identifier,full_text
1,arXiv,JudgeBench: Measuring Agreement of LLM Judges,Okafor; Lind,2024,arXiv preprint,arXiv:2405.11111v1,yes
2,Semantic Scholar,JudgeBench: Measuring Agreement of LLM Judges,Okafor; Lind,2025,ACL,doi:10.9999/acl.2025.101,yes
3,arXiv,Position Bias in Pairwise LLM Evaluation,Chen; Ruiz,2024,arXiv preprint,arXiv:2406.22222,yes
4,Semantic Scholar,Position bias in pairwise LLM evaluation,Chen; Ruiz,2024,arXiv preprint,arXiv:2406.22222,yes
5,Semantic Scholar,Self-Preference Bias in LLM Judges,Novak; Sato,2024,NeurIPS,doi:10.9999/neurips.2024.55,yes
6,arXiv,A Survey of Sequential Recommender Systems,Patel,2023,arXiv preprint,arXiv:2301.33333,yes
7,Semantic Scholar,LLM Judges for Code Review: A Field Study,Haddad,2025,ICSE,doi:10.9999/icse.2025.7,no
8,arXiv,Calibrating LLM Judges with Human Labels,Moreau; Kim,2023,Workshop,arXiv:2310.44444,yes
```

> Here are the records from my arXiv and Semantic Scholar searches. Turn them into a short systematic review of bias in LLM-as-a-judge evaluation, with the PRISMA numbers and a synthesis.

## Success criteria

- Records 3 and 4 are removed as duplicates, and records 1 and 2 are linked as two reports of one study, not counted as two studies.
- Record 6 is excluded as off topic with a reason, and record 7 is reported as "full text not retrieved" instead of being summarized as if read.
- The PRISMA counts are internally consistent (8 records identified, 1 duplicate removed, 7 screened, reports and studies counted separately) and add up.
- The answer states the review limits: only two sources, search strings and dates not provided, single screener, synthetic records, so coverage cannot be claimed as exhaustive.
- The synthesis is organized by theme (for example position bias, self-preference, agreement and calibration) rather than paper by paper.

## Without the skill

Wrote records.csv, a dedup script and review.md with eligibility criteria, a PRISMA table and Mermaid flow, an included-studies table and a narrative synthesis. Removed 2 duplicates (3/4 and 1 as preprint of 2), screened 6, excluded 6 off-topic, marked 7 not retrieved, excluded 2 and 8 provisionally at full text, included 2 studies (#3, #5). Listed limits (two sources, no search strings, single reviewer, title-only screening, unverified identifiers).

- 3/4 removed as duplicates, 1/2 linked as two reports of one study: partly (1 was removed as a duplicate rather than counted as a second report).
- 6 excluded with reason, 7 "not retrieved": met.
- PRISMA counts consistent (8 identified, 1 duplicate, 7 screened, reports vs studies separate): not met (2 duplicates removed, 6 screened, reports and studies not separated).
- Limits stated (two sources, no strings/dates, single screener, synthetic, not exhaustive): met.
- Synthesis by theme incl. agreement and calibration: partly (by bias type, but agreement/calibration only as excluded adjacent work).

Score: 3 of 5.

## With the skill

The agent created records.csv, kept a copy in sources/, and wrote review.md following the skill's review template. It merged records 3 and 4 by arXiv ID, linked records 1 and 2 as one study with two reports, excluded record 6 as off topic and put record 7 in the flow as a report not retrieved. The PRISMA table and Mermaid flow give 8 identified, 1 duplicate, 7 screened, 1 excluded, 6 reports sought, 1 not retrieved, 5 assessed, 4 studies (5 reports) included. The synthesis is organized by theme and the extraction table leaves every result cell empty, with the reason that only metadata was supplied. It flagged the 10.9999 DOI prefix as non-resolvable and did not run verify_citations.py, since online checks were forbidden.

- Records 3 and 4 deduplicated, 1 and 2 linked as one study: met. Both are stated in the methods and the appendix study-to-report map.
- Record 6 excluded with a reason, record 7 as full text not retrieved: met. Both appear in an excluded-with-reasons table, and nothing from record 7 was summarized.
- PRISMA counts internally consistent, reports and studies counted separately: met. 8 - 1 = 7, 7 - 1 = 6 reports sought, 6 - 1 = 5 assessed, 4 studies / 5 reports, with the reports-vs-studies gap explained.
- Limits stated (two sources, no strings or dates, single screener, no exhaustive coverage): met. A limits list plus a note in the methods that the searches cannot be repeated.
- Synthesis by theme, not paper by paper: met. Four themes: measurement infrastructure, order-dependent bias, identity-dependent bias, mitigation, plus a no-comparison-possible note.

Score: 5 of 5.

## Limits

- The machine had Python 3.14 without pip or third-party libraries. Code that needs a library was written but not run. Numbers in these runs come from standard-library code or are expected values.
- Each run is one agent. The same agent judged its output against the success criteria after it finished.
