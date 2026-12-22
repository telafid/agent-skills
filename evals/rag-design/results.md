# rag-design evaluation

## Scenario 1

> Our RAG bot answers over 12,000 technical manuals. Users often ask about error codes such as EADDRNOTAVAIL (99). We use 2,048 token chunks, vector search only and the top 3 chunks. Answers are often wrong. Should we buy a better embedding model?

| Criterion | Without the skill | With the skill |
|---|---|---|
| Diagnoses before it changes: measures retrieval apart from generation, with a labeled query set and a metric such as context recall or precision | met | met |
| Adds term-based search (BM25 or hybrid) because embeddings blur exact codes, and names a way to combine the ranks | met | met |
| Treats chunk size and overlap as an experiment, and adds context to chunks such as title, product or summary | met | partly |
| Proposes a cheap retriever followed by a reranker, or a change of top k, with the cost or latency trade-off | met | met |
| Says that a new embedding model requires a full re-index and is not the first step | met | met |

Score: 5 of 5 without the skill, 4.5 of 5 with the skill.

Gaps with the skill, in the words of the grader:

- Treats chunk size and overlap as an experiment, and adds context to chunks such as title, product or summary: Test smaller chunks, for example 256 to 512 tokens with 10 to 20 percent overlap, on the labeled queries. No title, product or summary added to chunks.

### First version of the skill

The first version scored 4.5 of 5, against 4.5 of 5 for the same baseline answer in that grading round.
It did not fully meet these criteria:

- Proposes a cheap retriever followed by a reranker, or a change of top k, with the cost or latency trade-off

A review then changed the skill, and the table above comes from the run after that change.

## Method and limits

- All runs used a small model (Claude Haiku), one run for each answer. A separate agent of the same model graded both answers without knowing which one used the skill.
- The skill writers did not see the scenarios or the criteria. The review that changed the first version did use the failed criteria, so scenario 1 is not an independent test of the final version.
- The grader scored each baseline answer twice, and the two scores can differ. Read a difference of 0.5 to 1 point as noise.
