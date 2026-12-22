# Chunks and index

Read this file when you set chunk size, overlap, token limits or contextual chunks, or when you choose and test a vector index.

## Contents

- Splitters
- Size and overlap
- Token limits
- Contextual chunks
- Index options
- Measuring an index
- Vendor checklist

## Splitters

- Use recursive splitting for long, structured documents. Split by sections first, then paragraphs, then sentences. Stop each time a piece fits the size limit.
- Use fixed-size splitting by characters, words or tokens only as a baseline. It ignores structure.
- Use a specialized splitter for source code, split on functions or classes, and for Q&A documents.
- Prepend the section heading to each chunk. A chunk without its heading loses its topic.

## Size and overlap

- Test several chunk sizes on the labeled set. Keep the best one. No size is right for every corpus.
- Small chunks hold more varied information and fit more chunks into the context. Too small, and an answer can split across chunks so that no single chunk matches the query.
- Large chunks keep context but dilute the meaning of each embedding.
- Smaller chunks create more vectors. The search space grows and queries slow down. Include this cost in the estimate.
- Compare no overlap, a small overlap of about 1 percent of the chunk and a larger one of about 10 percent. Keep the smallest overlap that improves retrieval on the labeled set.

## Token limits

- A chunk must fit the context budget of the generator. For embedding retrieval, it must also fit the input limit of the embedding model.
- Count tokens with the tokenizer of the generator, not with a character count.
- Changing the generator's tokenizer means re-chunking and re-indexing the corpus.

## Contextual chunks

Use contextual chunks when a chunk does not make sense without its document. Example: "The fee rises in March." does not say which fee.

1. Ask a model for a short context, about 50 to 100 tokens, that places the chunk in its source document.
2. Prepend that context to the chunk. Embed and index the combined text.
3. Budget one model call per chunk. Run it again for each changed chunk.
4. Read a sample of generated contexts by hand before you index the corpus. A wrong context puts a wrong fact in the index.

Store metadata with each chunk when users filter or search by a field: product, version, date, region or error code. Filter on these fields before you rank.

## Index options

Choose the index from the constraint that binds: query speed, recall, build time, memory or update rate.

| Option | Build time and memory | Query speed and recall | Choose when |
|---|---|---|---|
| Exact kNN | None | Exact. Slow as the data grows | Small datasets, and as the reference for ANN recall |
| HNSW (graph) | High | Fast, high recall | Query speed and accuracy matter more than build time and memory |
| IVF (k-means clusters) | Measure | Fast when the cluster count fits the data. Aim for an average of 100 to 10,000 vectors per cluster | Large data, where clusters are a useful grouping |
| LSH (hashing) | Low | Faster build, lower accuracy | Build speed and low memory matter more than accuracy |
| Product quantization | Lower memory | Lower accuracy from compression | Memory or speed limits the system. Often combined with another index |
| Annoy (random trees) | Measure | Measure | Compare it on your own data before you choose it |

- A more detailed index gives faster and more accurate queries, but it costs more time and memory to build.
- Data that changes often favors an index that is cheap to rebuild or to update.

## Measuring an index

- Compare the ANN top k with the exact kNN top k on the same queries. Report the share of exact results that the ANN returns. Labeled metrics can hide these misses when the dropped chunks are not labeled.
- Measure query latency at the 50th and 95th percentile, at your corpus size and traffic. Record build time, memory and index size.
- Measure again after the corpus grows. An index tuned for one size can fail at a larger size.

## Vendor checklist

Score each candidate database or index service on these points, with your own data volume and query traffic:

- Hybrid search support, and the vector algorithms it offers.
- Storage and query scale, and the indexing time.
- Bulk add and bulk delete, for corpus updates.
- Query latency under your traffic.
- Pricing by document or by query volume. Read the current price page. Do not use a price from memory.
- Access control features, when users must see only their own chunks.
