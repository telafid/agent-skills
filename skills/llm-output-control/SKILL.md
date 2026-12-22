---
name: llm-output-control
description: Fix invalid, inconsistent or invented LLM outputs, starting from the symptom. Covers truncation and finish reason, sampling settings, stop sequences, JSON validation and retries, majority vote and best-of-N selection, and hallucination checks against a source or by search. Use when the user types invalid JSON, malformed output, truncated response, finish reason length, max tokens, flaky or non-deterministic output, temperature, top-p, structured output, hallucination, made-up citations, majority vote or best-of-N. Not for rewording prompts (use prompt-design) or for scoring a system (use eval-design).
---

# Fix invalid, inconsistent or invented model outputs

Start from the symptom, not from the model. Each symptom has a first check and a fix. Change one layer at a time: stop rules, sampling, validation, selection or grounding. Keep a change only when it lowers the failure count on the same items.

## 1. Name the symptom and collect raw outputs

Sort the failing outputs into one symptom:

- **Invalid**: the parser fails, a label is outside the allowed set, or a field is missing.
- **Truncated**: the output stops in the middle.
- **Inconsistent**: the same input gives different answers, or a small edit flips the answer.
- **Invented**: the output has claims, names, numbers or sources that the input does not support.

Store each failing output with its finish reason, token counts and settings. Score format and content apart, so you know which part fails. Print the final prompt with its chat template before you blame the model, because template errors fail silently. If one report mixes symptoms, split it and fix one symptom at a time.

Output: one group per symptom, with its count.

## 2. Check truncation first

Read the finish reason of each failing output. Names differ by provider, so read them in the provider docs.

- The token limit was hit: the output is truncated. Raise the max token count, or shorten the requested output. Do not repair the cut text, because the missing content is lost.
- A stop sequence matched: check that the sequence never appears in valid output.
- The output repeats the input or continues the prompt: add an end marker at the end of the prompt. Use a marker that does not occur in the input.
- Otherwise: go to step 3.

Output: the truncated count and the new max token count, if it changed.

## 3. Set sampling for the task

Use the default for the task. Change it only when the condition applies.

- Labels, extraction, JSON and code: greedy decoding, or temperature 0. Temperature 0 lowers variance. It does not make output identical.
- Factual answers from a source: start at temperature 0.
- Open-ended writing: start near 0.7, then tune.
- Brainstorming: raise temperature only while outputs stay coherent.

Change one setting per test. Do not tune temperature and top-p together. Use one truncation rule, top-p by default or top-k when you need a fixed set size. Check the allowed ranges in the provider docs.

Read [sampling and consistency](references/sampling-and-consistency.md) when you set top-p or top-k, or when you plan several samples per query.

Output: setting, old value, new value.

## 4. Enforce the format in layers

Prompt wording is the first layer, and `prompt-design` owns it. After that, use the lowest layer that brings the failure rate under the limit. Set the limit from the decision that uses the output. A few percent invalid output can be too high for an unattended parser.

1. **Validate.** Parse every output with a strict parser and a schema check. Count each failure. Do this always.
2. **Post-process.** Write a fixer only for small errors that repeat, such as a missing closing bracket. Log how often it runs. Do not fix large errors with a script.
3. **Retry.** Re-sample when validation fails. Cap the retries at a small number. Each retry costs a full call.
4. **Constrain.** Use constrained decoding when your stack supports the grammar, such as an enum, a regex or a JSON schema. Measure the added latency.
5. **Finetune or add a classifier head.** Use this for fixed labels, or for a format that the layers above cannot reach.

Escalate one layer when the failure rate stays above the limit. Read [structured output](references/structured-output.md) when you choose a layer or write the retry loop.

Output: failure rate for each layer tried.

## 5. Handle inconsistency

- Same input, different output: apply step 3, pin the model version, set a seed where the provider supports one and cache answers. Hardware and batching can still change a result, so measure the spread with the consistency tests in the [sampling file](references/sampling-and-consistency.md).
- Small edit, big change: run the perturbation tests from that file. If answers flip often, use the cause and fix below. For exact-answer tasks, vote across samples. For extraction, validate and retry. Otherwise, try a stronger model. Rewording the prompt belongs to `prompt-design`.
- Hosted APIs can change without notice. Keep a fixed set and rerun it when results move.

Compare each fix with the spread from the consistency test. A change smaller than the spread is not a fix.

Output: spread across runs, before and after the change.

## 6. Add test-time compute only when it pays

Generate N candidates, then select one. Pick the selection rule from the output type:

- Exact answers, such as math, multiple choice or labels: majority vote.
- Checkable outputs, such as valid SQL or code that passes tests: keep the first candidate that passes the check. Run candidates in parallel to cut latency.
- Open outputs with a verifier or reward model: keep the highest score. Test the verifier on held-out items first.
- Validity or length rules, such as the shortest valid candidate: use them when they match the task.
- Logprobs available: rank by average logprob, not total logprob.

Find N on the dev set. Start at N = 1 and double N until the gain falls below the smallest effect that matters. Cost grows with N times the output tokens.

Output: the rule, the gain at each N tried, and the cost per output.

## 7. Diagnose invented content

Name the cause before you choose a fix. Read [hallucination checks](references/hallucination-checks.md) when the output has claims, names, numbers, quotes or sources that the input does not support.

- A source exists: run a local check. Label each claim as entailed, contradicted or neutral. Count neutral as unverified.
- No source, and a search tool exists: run a search-based check.
- No source, and the output is high value: run a self-consistency check over new samples.
- Errors grow over a chat: check the early claims, or start a new chat with the verified facts.
- The query is a false premise or a niche topic: add that query type to the test set. Add an abstain value to the output schema, and count abstentions apart from errors.

Measure again after every model, prompt or tuning change. A gain in preference scores does not show fewer invented claims.

Output: unsupported claims per output, with the cause and the check used.

## 8. Verify and report

Rerun the failing set and a guardrail set. The guardrail set checks valid rate, latency and cost. Use `eval-design` for the test set and the significance test when the result drives a decision.

## Traps

- **Raise temperature to fix invalid JSON.** Lower it, then validate. Higher randomness can add format errors.
- **Trust JSON mode for correct content.** It guarantees syntax only. Check the schema, the values and the finish reason.
- **Repair every broken output with a script.** Repair only small, repeated errors. A large error needs a retry or a stronger layer.
- **Vote across samples on open text.** Voting needs one comparable answer. Use a verifier or a judge for open text.
- **Rank candidates by total logprob.** Longer outputs get lower totals. Rank by average logprob.
- **Read temperature 0 as deterministic.** It lowers variance only. Measure the spread across runs.
- **Assume that preference tuning or a higher benchmark score lowers hallucination.** Measure invented claims on your own items, before and after the change.

## Output

Report these items, in this order:

- Symptom counts from the raw outputs, one line per symptom.
- Cause: the setting or layer that failed.
- Change: the one setting or layer changed, with old and new values.
- Result: failure counts before and after on the same items. For inconsistency, give the spread across runs.
- Remaining risk: failures left and what the decision still needs.

## Related skills

- `prompt-design`: wording and template changes.
- `eval-design`: test sets, graders and significance.
- `statistical-power`: sample size.
