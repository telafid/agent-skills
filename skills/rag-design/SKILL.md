---
name: rag-design
description: Diagnoses and designs the retrieval step of a RAG (retrieval-augmented generation) system. Measures retrieval apart from generation with recall@k, NDCG and MRR, then chooses BM25, embeddings or hybrid search, a vector index, chunk size and overlap, reranking, query rewriting or contextual chunks, and decides between RAG and a long prompt. Use when the user types RAG, retrieval, chunking, chunk size, overlap, embeddings, vector index, HNSW, hybrid search, BM25, reranker, recall@k, query rewriting, or says the bot cannot find the right document. Not for converting PDF, Word or HTML to text (use markitdown or liteparse), nor for the labeled set or LLM judge (use eval-design).
---

# Design and repair RAG retrieval

Retrieval sets the ceiling of a RAG answer. If the relevant chunk is not in the context, the generator cannot use it. Measure the retriever alone, fix the stage that fails, and change the generator last.

## 1. Locate the failing stage

1. Collect real user queries. For each query, record the ids of the chunks that answer it. If no real queries exist, write queries from the documents and label them with a person or an AI judge. Label at least the failed queries before you change anything.
2. For each failed query, open the chunks that the retriever returned, not only the final answer. Use the first case that matches:
   - The relevant chunk is in the top k that the generator reads. The failing stage is generation. Stop the retrieval work and fix the prompt and grounding in the generator.
   - The relevant chunk is in the index but outside the top k. The failing stage is retrieval. Continue with step 2.
   - The text of the relevant chunk is not in the index. The failing stage is ingestion. Fix the conversion of that document before you change retrieval.
3. Count the failures for each stage. Fix the stage with the largest count first.

## 2. Measure retrieval alone

1. Save one ranking per query as JSONL, for example `{"query_id": "q1", "ranking": ["c12", "c40"]}`. Use one kind of id in each run.
2. Run:

```bash
python3 <skill-dir>/scripts/retrieval_metrics.py --qrels qrels.jsonl --run bm25=bm25.jsonl --run dense=dense.jsonl --k 1,3,5,10 --fuse fused.jsonl
```

The output has one table per run. With `--fuse`, a table named `rrf` shows the fused ranking.

3. Read recall at the k that the generator reads. This value decides the next step. Read NDCG and MRR when the order matters, for example when the generator reads only the first chunks.
4. Check the `missing` count in each table. A query missing from a run scores 0, so fix the missing queries before you compare runs.
5. Treat recall as an upper bound when labels are incomplete. Recall needs every relevant chunk labeled. Precision needs labels only for the retrieved chunks.
6. Ask the user for a target recall at the generator's k before you compare runs. If the user gives no target, report the numbers without a pass or fail.

## 3. Choose the first-stage retriever

1. Start with BM25 on the same chunks. It is fast, cheap and a strong baseline.
2. Choose the next retriever from the failing queries:
   - Use embeddings when the failing queries use other words than the chunks, such as paraphrases.
   - Use hybrid search (BM25 and embeddings, merged with RRF) when the failing queries contain exact identifiers, such as error codes, SKUs or names, or when both failure types appear.
   - Use embeddings alone only when the failing queries contain no exact identifiers and embeddings beat BM25 on them.
3. Use one embedding model for the chunks and the queries. A change of model means a full re-index.
4. Before you choose embeddings, estimate the re-embedding cost at the rate that the corpus changes.

Read [retrieval methods](references/retrieval-methods.md) for the formulas, RRF and query rewriting.

## 4. Choose the index

1. Use exact kNN, which searches all vectors, while the query latency meets the target at your corpus size. Measure the latency. Do not guess it.
2. Switch to approximate nearest neighbor (ANN) search only when exact search is too slow. Choose the ANN index by the constraint that binds: query speed, build time, memory or update rate.
3. Compare the ANN top k with exact kNN on the same queries. Report the share of exact results that the ANN returns.

Read [chunks and index](references/index-and-chunks.md) for the index table and the vendor checklist.

## 5. Tune the chunks

1. Split by structure first: sections, then paragraphs, then sentences. Stop each time a piece fits the limit.
2. Count tokens with the tokenizer of the generator. Keep each chunk under the generator limit and under the input limit of the embedding model.
3. Test several chunk sizes, with and without overlap, on the labeled queries. Keep the best.
4. Changing a chunk setting means a re-index. Test on a copy of the index first.

Read [chunks and index](references/index-and-chunks.md) for the overlap starting point and the contextual chunk steps.

## 6. Add one tactic for each measured failure

Add one tactic, measure it, and then decide on the next one. For each tactic, tell the user what it costs: a reranker adds latency to each query, a larger k adds input tokens, and contextual chunks add one model call per chunk at index time.

| Measured failure | Tactic | Read |
|---|---|---|
| Relevant text is cut across chunks, or is never retrieved at any k you test | Change the first retriever (step 3) or the chunk size (step 5) | [chunks and index](references/index-and-chunks.md) |
| The relevant chunk is in the top N but below k | Rerank the top N candidates | [retrieval methods](references/retrieval-methods.md) |
| A follow-up question misses the chunk | Rewrite the query as a standalone query | [retrieval methods](references/retrieval-methods.md) |
| Exact codes or names are missed | Hybrid search, or store the code as metadata and filter on it | [retrieval methods](references/retrieval-methods.md) |
| A chunk means nothing outside its document | Prepend a short generated context to the chunk | [chunks and index](references/index-and-chunks.md) |
| Old documents outrank new ones in time-sensitive data | Rerank by recency | [retrieval methods](references/retrieval-methods.md) |

## 7. Decide whether RAG is needed

Read [long context, tables and images](references/beyond-text.md) before you choose a long prompt, or before you handle tables, images or per-user access.

1. If the corpus is small enough for the prompt, compare two systems on the labeled queries: the whole corpus in the prompt, and RAG. Compare score, cost and latency.
2. Run the needle test before you rely on a long prompt.
3. For aggregate questions over tables, such as totals and counts, use text-to-SQL. Text retrieval cannot add up rows.

## Traps

1. Wrong: tune the prompt when the relevant chunk is missing from the context. Right: measure recall at k first. Change the generator only when the relevant chunk is in the context.
2. Wrong: report recall from incomplete labels as the true recall. Right: label every relevant chunk, or report the number as an upper bound.
3. Wrong: accept an ANN index because its labeled recall looks fine. Right: compare its top k with exact kNN on the same queries.
4. Wrong: count five chunks from one document as five hits. Right: map chunk ids to document ids when the label is a document. The script removes repeated ids and warns.
5. Wrong: embed the chunks with one model and the queries with another. Right: use one model for both, and re-index when you change it.
6. Wrong: add a reranker or contextual chunks before you know the failing stage. Right: find the stage in step 1, then add one tactic from step 6.
7. Wrong: drop RAG because the corpus fits in the prompt. Right: compare both on the labeled queries and run the needle test.

## Output

Report to the user, in this order:

```text
Failing stage: retrieval | generation | ingestion, with the failure counts
Metrics: recall@k, NDCG@k and MRR for each run, from the script table
Target recall: the value from the user, or none
Assumptions: labeled queries, k, cutoffs, missing queries, label gaps
Change: one tactic, and the measured failure it fixes
Re-measure: the exact command to run after the change
Cost and risk: re-index size, added latency, added model calls
```

## Related skills

- `markitdown`: convert documents to text before chunking.
- `liteparse`: parse the layout of PDF files before chunking.
- `eval-design`: build the labeled set, the LLM judge and the regression subset.
