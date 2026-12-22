# Latency, cost and usefulness thresholds

## When to read

Read this file when the plan sets a latency target, a cost limit or a usefulness threshold, or when the gap to a threshold is large and you must decide whether to continue. Skip it when the feature has no response time, no cost limit and no quality gap to plan.

## Latency terms

- TTFT: time to first token.
- TPOT: time per output token.
- Total latency: about TTFT + TPOT × output tokens. This is an approximation.
- Generation time: about output tokens × time per token. At 10 ms per token, 100 tokens take about 1 second.

## Set the latency target

1. Measure the current process. Use the median and the slow case. If people take one hour at the median, any AI reply faster than that may be good enough.
2. Measure TTFT, TPOT and output length on your own traffic. Do not promise a response time from a model card.
3. For a reactive feature, set the TTFT target first, because the user waits for the first token. A precomputed proactive output needs a looser target.
4. Compare with the current process. Do not use a fixed ideal, such as 100 ms, as the default target. The source calls that level a huge challenge for AI.

## Tokens and cost

- Estimate length and cost in tokens, not words. For English text on an older GPT-4 tokenizer, one token is about three quarters of a word. This ratio is dated and differs by model.
- Test the tokenizer of the planned model on the real language. Non-English text can need more tokens per character, so it costs more.
- Estimate cost per request as input tokens × input price + output tokens × output price. Get the prices from the provider page on the day of the plan.
- Set the cost ceiling per request and per completed task. A failed attempt still costs money.

## Threshold groups

| Group | What to set | How to check |
|---|---|---|
| Quality | Minimum score for each request type | Fixed eval set, same version as the baseline |
| Latency | TTFT, TPOT and total against the current process | Real traffic or a load test |
| Cost | Ceiling per request and per completed task | Real token counts |
| Other | Interpretability, fairness or other needs that the risk sets | A named test for each need |

Rules:

- Set one threshold for each group. Each request type can have its own values.
- Launch only when every group passes.
- When a group falls below its threshold after launch, move the type back a stage or re-plan.

## Stop rule

When the gap to the threshold is large, estimate the work and the cost to close it. If that cost is higher than the expected return, change the goal or stop. Write the estimate, the expected return and the check date in the plan.
