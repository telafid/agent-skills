# Gateway and caches

Read this file when you design the model gateway or pick and tune a cache.

## Gateway

A gateway gives one interface to self-hosted models and commercial APIs. Its job is access control, fallback and logging.

Check these before you accept a design:

- Credentials: issue one credential for each user or app. Never give teams raw provider keys.
- Access: list which app may call which model.
- Limits: set usage limits per app, so one app cannot use all the quota.
- Fallback: name a fallback model for each primary model. Set the wait before a retry on rate limits and outages. Define the reply when both models fail.
- Logging: log every call at the gateway, which sees all traffic.
- Changes: a provider API change touches the gateway module only, not each app.

Build or buy:

- Evaluate an existing gateway first. Check it against the list above.
- Build a basic gateway only when no option meets the access and logging rules. A basic gateway is a small module, so keep it small.

## Cache types

| Cache | Hit when | Use for | Main risk |
|---|---|---|---|
| Exact | The key matches | Slow multi-step work: retrieval, SQL, web search, generated summaries | Wrong scope in the key |
| Semantic | The similarity score passes a threshold | Many paraphrases of general questions | False matches, and lookup cost grows with cache size |
| KV or prompt cache | Provider decides | Provider-side cost and latency | Not your layer. Check provider docs |

Provider KV and prompt caches sit in the model layer. Design your own caches as a separate layer.

## Exact cache

Build the key from:

1. The normalized request, such as trimmed text. Lowercase it only when case does not change the answer.
2. The user or data scope, when the answer depends on user data.
3. The prompt version and model name. A prompt change then invalidates old answers.

Storage: use in-memory storage for small, fast, single-process caches. Use a shared store, such as PostgreSQL or Redis, when several processes read it. Use tiered storage when the cache is large.

Eviction: pick one policy and state it in the design.

- LRU (least recently used) fits traffic where recent queries repeat.
- LFU (least frequently used) fits a stable set of popular queries.
- FIFO (first in, first out) is the simplest, but it ignores usage. Use it only when simplicity matters more than hit rate.

Exclude personal and time-sensitive queries. Use a classifier only when the split between cacheable and uncacheable queries is unclear.

## Semantic cache

Flow:

```text
vec = embed(query)
hit = nearest_cached(vec)          # highest similarity score
if hit.score > THRESHOLD: return hit.answer
answer = process(query)
store(query, vec, answer, scope)
```

Set the threshold by test, not by guess:

1. Build labeled pairs from logged traffic. Each pair is two queries with a yes or no label for same intent.
2. For each candidate threshold, compute the false match rate and the hit rate.
3. Choose the threshold with the highest hit rate whose false match rate stays under the limit that your product accepts for wrong answers.
4. Re-run the test after you change the embedding model, because similarity scores shift.

Adopt the cache only when the measured hit rate pays for the vector search on each lookup, and the false match rate is acceptable. Measure lookup latency at the current cache size, and again at larger sizes.

Apply the same scope filter as the exact cache. A semantic match from another user is still a leak.
