# Retrieval methods

Read this file when you choose the first-stage retriever (term-based, embedding or hybrid), add a reranker, or rewrite queries.

## Term-based scoring

- Tokenize the query and the chunks the same way. Lowercase, remove punctuation and drop stop words.
- Keep common multi-word phrases as one term, such as "hot dog". Splitting them loses meaning.
- Use n-gram overlap only when queries and chunks have similar lengths.
- Use an inverted index for keyword search. Do not scan every chunk for each query.
- Term-based search matches the word, not its sense. "Transformer" can mean an electrical device. Check the failing queries for such words before you add embeddings.
- TF-IDF is a baseline only. Raw term counts favor long chunks, so use BM25 for real search.
- IDF lowers the weight of terms that appear in many chunks, such as "for". The plain form is `IDF(t) = log(N / C(t))`, where N is the chunk count and C(t) is the number of chunks that contain t.

BM25 in its standard Okapi form:

```text
score(D, Q) = sum over terms t in Q of
              IDF(t) * f(t, D) * (k1 + 1) / (f(t, D) + k1 * (1 - b + b * |D| / avgdl))
```

- `f(t, D)` is the count of t in chunk D. `|D|` is the chunk length. `avgdl` is the average chunk length.
- Common starting values are `k1 = 1.2` and `b = 0.75`. Change them only when BM25 misses on the labeled set.
- Check how your library computes IDF. Some clamp negative values to zero, and the plain form `log(N / C(t))` differs from the usual BM25 form.

## Embedding retrieval

- Embed each chunk and each query with the same model. A different model on the query side breaks the ranking.
- Fetch the k chunks with the closest embeddings. Choose k from the generator's context budget, then test it.
- Embeddings blur exact tokens such as error codes, SKUs and product names. Test queries that contain these tokens before you use embeddings alone.
- Compare embedding models on your own labeled queries. Use a public benchmark only to pick a shortlist.
- Finetune the embedding model or the retriever only after you record a labeled baseline. Finetuning without a baseline gives no evidence of gain.

## Hybrid search with reciprocal rank fusion

Run BM25 and embeddings in parallel, then merge the two ranked lists with reciprocal rank fusion (RRF):

```text
RRF(d) = sum over runs i of 1 / (60 + rank_i(d))
```

- Ranks start at 1. A chunk that is missing from a run adds nothing from that run.
- RRF uses ranks, not scores, so you do not need to calibrate the scores of the two retrievers.
- Use the constant 60. Change it only when the labeled set shows a gain.
- Write the fused ranking with the `--fuse` option of `scripts/retrieval_metrics.py`. The script scores it next to each input run, so compare the rows of the same k.

## Reranking and cascades

A cascade has two stages. A cheap retriever returns N candidates. A costlier scorer reranks them, and the generator reads the top k.

1. Measure recall at N for the first stage. Pick the smallest N that gives the recall you need.
2. A reranker cannot move a chunk that it never receives. If recall at N is low, fix the first stage first.
3. Score the reranked list with recall at k and NDCG at k on the same labeled set.
4. Drop the reranker when recall at k does not rise at the generator's k. It adds latency and cost for no gain.

Other rules:

- Rerank by recency only for time-sensitive data, such as news and email. Do not rerank timeless documents by recency.
- Put the most relevant chunks at the start or end of the context. Models use these positions best in long prompts.

## Query rewriting

Rewrite a follow-up question into a standalone query before retrieval. Use the chat history as the source of the missing facts.

- Return the rewrite together with a list of references the rewriter could not resolve. Do not let the rewriter guess a name or a pronoun.
- Ask the user for the missing fact when the list is not empty. Do not run retrieval on a guessed query.
- Log each original query, rewrite and ranking. Compare the retrieval scores with and without the rewrite on the labeled set.

Example output of a rewriter:

```json
{"query": "What is the role of Emily Doe at the company?", "unresolved": []}
```

When the reference is unclear, return `"query": null` and list the unclear word in `unresolved`.
