---
name: ai-app-architecture
description: Plan and grow the architecture of an LLM application from one model call to a production system, one component at a time. Covers context, input and output guardrails, model router, model gateway, exact and semantic caches, agent loops, observability with metrics, logs and traces, drift checks and orchestration. Use when the user asks how to architect an AI app, which component to add next, how to add a router, gateway, cache or guardrail, how to monitor or trace LLM calls in production, how to detect prompt or model drift, or which orchestrator to pick. Not for attack and leak depth, use llm-security. Not for retrieval design, use rag-design.
---

# Grow an LLM application one component at a time

Start with one model call. Add a component only when a measured failure or a measured limit needs it, and instrument that component when you add it.

## 1. Set the baseline

- Build the simplest app first: user query, one model call, response.
- Record these facts before you design more: data sensitivity, third-party API or self-hosted model, latency target, cost budget per request, and whether the AI feature is critical or complementary to the product.
- A critical AI feature needs higher accuracy and reliability before it ships. A complementary feature can accept more mistakes.
- Ship observability with the first release: structured logs, one trace ID for each request that links its steps, and one metric for each known failure. Read [observability](references/observability.md) for the log fields.
- Output: the facts above, and one line that names the current stage.

## 2. List the failures, then pick the next component

- Write the failure list for this app. Include wrong facts, malformed output, leaked data, out-of-scope queries, slow answers, high cost and unsafe actions.
- Map each failure to one component:
  - Missing or wrong facts: context (step 3). A hallucination also needs an output check (step 4).
  - Leaked or unsafe input, bad output: guardrails (step 4).
  - Mixed intents, out-of-scope traffic, or slow or costly simple queries: router (step 5).
  - Many models, teams or API keys: gateway (step 6). Repeated slow work: cache (step 6).
  - Multi-step task: agent loop (step 7). Unsafe actions: write-tool checks (step 7).
- Add the component that fixes the costliest failure. Add one component at a time, then measure again.
- Output: the chosen component and the failure it fixes. Use the order of steps 3 to 9 as a default. Change the order when another failure costs more.

## 3. Add context

- Add retrieval for private or current facts, with `rag-design` for its depth. Add tools for what the model cannot do, such as arithmetic or live data. Label each tool as read or write.
- Check the provider limits before you choose a provider: document types, document count and tool modes.
- Before each generation call, count the tokens of the assembled context. If it exceeds the limit, truncate it or route to a model with a larger limit.
- Output: the context sources, each tool labeled read or write, and the token check.

## 4. Add guardrails

- List what the provider already covers. Build only the guardrails that are missing. Self-hosting removes the leak to a third-party API. It does not remove prompt injection or unsafe output.
- For each data class in the input, choose block or mask. Block when the answer does not need the value. Mask when the model needs the shape of the value but not the value. Read [guardrails and routing](references/guardrails-and-routing.md) for the default action per class.
- Keep the reverse map inside your system. Never send an original value to a third-party API.
- For output, write one detector and one action for each failure type. Start with empty and malformed output. Use the failure table in the same reference.
- Define the human transfer triggers before launch, including a turn cap.
- Tell the user the latency cost of each guardrail: an input check delays the first token, and an output check on the full response removes the benefit of streaming. Set one latency budget for the whole stack and measure each guardrail against it.
- For high-risk output, buffer the full response and check it before you show it. Streaming shows tokens before any check runs.
- Track the false refusal rate with the security failure rate. Tune the guardrail against both.
- Output: the block or mask decision per data class, the detector per output failure, and the latency budget.

## 5. Add a router

- Add a router when intents need different handlers, or when out-of-scope traffic matters.
- Define intent classes from logged traffic, not from guesses. Map each class to a model, a tool, a memory source or a human.
- Put the router first. Place it after retrieval only when its decision needs the retrieved context.
- Give out-of-scope queries a fixed reply. Give ambiguous queries a clarifying question.
- In an agent or memory system, let the router choose the next tool or memory source when the right choice depends on the query.
- Set a latency and cost budget for the classifier. It runs on every request.
- Output: the intent classes with their targets, and the classifier budget. Read [guardrails and routing](references/guardrails-and-routing.md) for the router tests.

```text
intent = classify(query)
if intent == "out_of_scope": return STOCK_REPLY
if intent == "ambiguous": return CLARIFY_QUESTION
return HANDLERS[intent](query)
```

## 6. Add a gateway and caches

- Route every model call through one module from the start. A thin module that holds the key, the timeout, the retry limit and the log call is enough for one model.
- Grow it into a gateway with access control, usage limits and fallback models when more than one model or team calls model APIs.
- Read [gateway and caches](references/gateway-and-caches.md) for the gateway checks and the cache types, before you build either.
- Add a cache only after you measure repeated, slow, multi-step work. Use an exact cache first.
- Add a semantic cache only after labeled tests show an acceptable false match rate and a hit rate that pays for the lookup.
- State the two risks of a semantic cache to the user: it can return the answer to a different question, and it can show one user the private answer of another user.
- Give every cache an eviction policy. Exclude personal and time-sensitive queries. Put the user or data scope in the key whenever the answer depends on user data.
- Output: the gateway decision, the fallback per model, and each cache with its key, scope and eviction policy.

## 7. Add agent loops only where the task needs them

- Add a loop only when the system can detect an incomplete output. Set a turn cap before launch.
- Before you add a step, estimate the chain success. With per-step accuracy `p` and `n` independent steps, success is about `p^n`.
- Grant each write tool only the scope it needs. Validate the parameters before the call runs. Require human approval for irreversible or high-impact writes.
- Use `required` tool choice when a tool must run, `none` for plain answers and `auto` otherwise. Check the exact names in your provider docs.
- Output: the loop exit test, the turn cap, and the scope of each write tool.

## 8. Instrument for failures, drift and release health

- Map each failure from step 2 to at least one metric. Drop any metric that maps to no failure and no decision. Read [observability](references/observability.md) for the metric table, traces and drift checks.
- Track MTTD, MTTR and change failure rate (CFR) for each release period. Read the same reference for their definitions.
- When CFR is high, check whether the eval set misses the failure. Add the failing cases to the eval set and block deploys that fail them. Use `eval-design` for the eval.
- Run the eval set on a schedule and after any provider notice. Diff the system prompt against its last version on every deploy. Read a sample of production traffic by hand on a fixed schedule.
- Output: one metric per failure, the MTTD, MTTR and CFR for the release, and the eval gate status.

## 9. Add orchestration last

- Write plain code until the chain needs branching, parallel steps or error handling that plain code does not handle cleanly.
- Register each model, data source and tool before you write the chain.
- Validate the format at each handoff between steps. Alert on component failures and data mismatches.
- Run independent steps in parallel only when the latency target is strict.
- Score each orchestrator on three criteria: integration and extensibility, support for branching and error handling, and ease of use, performance and scalability, with no hidden calls or added latency.
- Output: the scored candidates, or the decision to keep plain code.

## Traps

- **Wrong:** Build the router, gateway, cache and orchestrator before the first release. **Right:** Ship the one-call app with logs, then add one component for each measured failure.
- **Wrong:** Add a semantic cache because it is fast. **Right:** Measure the false match rate, lookup latency and hit rate on labeled pairs, then adopt it only if the gain pays for the risk.
- **Wrong:** Cache one answer for all users. **Right:** Add the user or data scope to the cache key when the answer depends on user data.
- **Wrong:** Retry empty or malformed output until it passes. **Right:** Set a retry limit, then return the fallback reply.
- **Wrong:** Assume a fixed API name means fixed behavior. **Right:** Run the eval set on a schedule, and pin the model version when the provider allows it.
- **Wrong:** Log only the final answer. **Right:** Log the prompt, decoding parameters, tool calls and IDs, so you can find the failing step without a code change.

## Output

Return one record for each component that you add, defer or reject. Include every component that the user named. For a deferred component, give the design in one line, its main risk and the measured trigger that brings it in.

```text
Stage: <number and name of the current stage>
Component: <added, rejected or deferred, with its name>
Evidence: <the measured failure or limit that drove the choice>
Design: <the choice, and the condition that would change it>
Metrics and logs: <what you track, with its target>
Fallback: <what the user gets when the component fails>
Next step: <next component, or none>
```

## Related skills

- `llm-security`: attack and data leak depth, prompt injection and data protection.
- `rag-design`: chunking, indexes and retrieval quality.
- `eval-design`: metrics, golden sets, judges and regression gates.
- `agent-design`: agent planning and tool design depth.
- `llm-output-control`: structured output and parsing.
- `model-selection`: choosing the model for each route.
