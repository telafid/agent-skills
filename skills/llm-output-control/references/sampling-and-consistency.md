# Sampling and consistency

Read this file when outputs vary between runs, when you choose temperature, top-p or top-k, or when you plan several samples per query.

## Sampling parameters

| Setting | Typical start | What it does | Use it for |
|---|---|---|---|
| Temperature | 0 for labels, about 0.7 for open text | Divides each logit before softmax. Higher values give rare tokens more weight. | Set the spread of the output |
| Top-k | 50 to 500 | Keeps the k most likely tokens, then samples among them. The set size is fixed. | Predictable output with a fixed candidate count |
| Top-p (nucleus) | 0.9 to 0.95 | Keeps the smallest top set whose cumulative probability reaches p. The set size changes with context. | Most open-ended text |
| Min-p | Provider dependent | Drops tokens below a minimum probability. | Use only when the provider offers it |

Use one truncation rule at a time. Start with top-p. Use top-k when you need a fixed set size.

## Temperature math

Take logits [1, 2]:

- At T = 1, softmax gives [0.27, 0.73].
- At T = 0.5, the logits become [2, 4], and softmax gives [0.12, 0.88].

A lower T makes the top token dominate. At T = 0 the provider uses greedy decoding, because division by zero is undefined. Providers differ in the allowed range, often 0 to 2. Check the docs before you set a value above 1.

## Logprobs

- Request logprobs when the provider returns them. Use them for confidence scores and for debugging.
- Many APIs return only the top few tokens, or none. Check this before you design a method that needs full distributions.
- Apply softmax before you read logits as probabilities. Logits can be negative and do not sum to one.
- Random-looking probabilities on a task that should be simple suggest that the model learned little. Check the model and the data before you tune settings.

## Average logprob

For a candidate with n tokens, use:

avg_logprob = (sum of token logprobs) / n

The total logprob always falls as the output grows, so it favors short candidates. Use the average when you compare candidates of different length.

## Consistency tests

Run these tests before you change settings. They give the noise floor.

1. Use the failing items first. Add some passing items to catch regressions.
2. Run each item several times at the same settings. Use the same run count for every setting you compare. Count the distinct answers per item.
3. Report the share of items with one answer in all runs.
4. Apply a few small edits per item: extra whitespace, a changed capitalization, a different number format such as "five" and "5", or a synonym swap. Count the items whose answer changes.
5. Compare each later result with the spread from step 2. A change smaller than the spread is not a fix.

Edits that change the answer often mean the model is brittle. Voting, validation with retries or a stronger model reduce the effect. Rewriting the prompt is prompt-design work.

## Caching and drift

- Key the cache by input, prompt hash, model version and every sampling setting.
- Store the raw output with the key. You need it for error analysis.
- Hardware and hosted APIs can change results. Rerun a fixed set when the output changes without a code change.
- A seed makes runs repeatable only where the provider supports it. Test it on your set before you rely on it.

## Several samples per query

- Cost is about N times the output tokens. Check the provider rules for input cost, because the input may be processed once and reused.
- Run candidates in parallel when latency matters. Take the first candidate that passes a check.
- Vary the sampling settings across candidates to raise diversity. Identical settings can produce near-duplicate candidates.
- Beam search keeps a fixed number of the best partial candidates at each step. It needs control over decoding, which most hosted APIs do not expose. Use it only when independent samples include many weak candidates and you can run decoding yourself.
