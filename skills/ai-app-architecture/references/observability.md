# Observability, drift and release health

Read this file when you choose metrics, design logs or traces, check for drift, or review release health.

## Metrics from failures

Pick each metric from a failure on your list. Compute format metrics in code. Compute open-ended metrics with a judge on a sample.

| Failure | Metric | How |
|---|---|---|
| Malformed output | Share of outputs that fail the parser | Code |
| Missing required keys | Share of outputs with a missing key | Code |
| Hallucination | Share of claims that the context does not support | Judge on a sample |
| Verbose or off-tone answers | Length distribution and a rubric score | Code and judge |
| Sensitive data leak | Share of outputs with detected sensitive data | Detector |
| Unsafe output | Guardrail trigger rate | Code |
| Over-blocking | False refusal rate, from a labeled sample of legitimate queries | Labeled sample |
| Stopped generations | Share of generations that the user stops early | Client event |
| Tool failure | Error rate and wrong-parameter rate per tool | Code |
| Abnormal input | Count of inputs flagged by a rule or detector | Code, then manual review |
| Cost | Input and output tokens per request, cache hit rate | Code |
| Latency | Time to first token, time per output token, total latency | Code, per route and per user |
| Retrieval quality, retrieval apps only | Context relevance and context precision | Judge or labeled sample |

Read `rag-design` for the retrieval metric definitions.

## Slicing and tags

- Tag each record with the prompt or chain version, model name, release, user key, query type and time.
- Break each metric down by those tags. A change that hides in the average shows in one slice.
- Run exhaustive checks on cheap rules, such as format and length. Run spot checks on costly judges, on a fixed sample size.
- Set a target for each latency metric per route. Alert before a request rate reaches the provider rate limit.

## Logs

Log these fields from the first release:

- Endpoint, model name and provider version when the provider shows it.
- Decoding parameters: temperature, top-p, top-k and stop conditions.
- Prompt template, user query, final prompt, final output and intermediate outputs.
- Each tool call with its arguments and result.
- Start, end and crash events for each component.
- IDs on every record: request ID, session ID, component name and version.

Rules:

1. Set the log delivery delay below your response target. If logs arrive 15 minutes late, you cannot diagnose a problem that started 5 minutes ago.
2. Apply the same masking to logs as to the model input. Logs often leave the system.
3. Keep all fields at first. Remove a field only after incidents show that nobody uses it.

Use metrics to find that a problem exists. Use logs from the same period to find the cause. Confirm the cause by checking that the log errors match the metric.

## Traces

- Create one trace for each request. It links the steps, the retrieved documents, the final prompt, the time per step and the cost.
- Classify each failure by step: query processing, irrelevant context or wrong generation.
- Trace every request end to end. If volume forces sampling, keep every trace that has an error.

## Reading production data

- Read a sample of production traffic by hand on a fixed schedule, such as daily for a new feature.
- Add each failure you find to the eval set. Update the prompt when the failure comes from the prompt.
- When a metric shifts, read sample outputs from that period. The metric shows the shift, but the samples show the cause.

## Drift

Check for three kinds of drift:

- System prompt drift: diff the system prompt on every deploy against the last version. Template updates and small typo fixes both change behavior.
- Input drift: track the query type distribution and the turns per conversation. Users learn to phrase requests in ways the app did not plan for.
- Model drift: a provider can change a model behind the same API name. Run the eval set on a schedule and after each provider notice. Pin the model version when the provider allows it.

Compare every drift check with a fixed baseline and a fixed eval set. Without a fixed baseline, you cannot tell drift from noise.

## Release health

- MTTD (mean time to detection): time from the start of a problem to its detection.
- MTTR (mean time to response): time from detection to resolution.
- CFR (change failure rate): changes that need a fix or rollback, divided by total changes.

Report all three for each release period. A high CFR points to the eval gate first. Check whether the eval set missed the failure before you change the monitoring. If the gate missed it, add the failing cases to the eval set and block deploys that fail them.

Tie each metric to a north star metric, such as daily active users, session duration or subscriptions. A strong correlation suggests what to improve. No correlation suggests what not to optimize.
