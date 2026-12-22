# LLM evaluation methods

Use this guide for a criterion that the main workflow does not cover. Each section names the case where it applies.

## Component and turn scores

Read when the app has several steps or runs as a multi-turn chat.

- Score each step on its own input and reference. For an extraction step, score the text against the ground truth. For the next step, score the answer given the correct text. Score each turn and task too, with a task metric such as turns to finish.
- Record the first failing step in each failed run. Fix the step with the most first failures. Keep the end-to-end score too.

## Functional correctness

Read when the output is code, a query, a formula or a tool call that can run.

- Write the intended behavior as test cases with inputs and expected outputs. A solution passes only if it passes every test.
- Add runtime and memory limits. A correct output that breaks a limit fails.
- Report pass@k with k. When you draw n samples per problem and c of them pass, use this estimator:

```python
from math import comb

def pass_at_k(n, c, k):
    """Chance that at least one of k samples, drawn from n, passes."""
    return 1.0 if n - c < k else 1 - comb(n - c, k) / comb(n, k)
```

## Similarity to a reference

Read when the output has a reference answer and exact match is too strict.

- Use strict match for short facts. Containment accepts a wrong answer that holds the right string. A birth date that contains the right year passes a containment check.
- Edit distance fits typos and near-exact strings. Lexical overlap counts shared words, and neither one checks meaning. Read 30 scored pairs by hand before you trust a threshold.
- Test the embedding model on your own pairs first, including pairs that share words and differ in meaning. Record its name with each score.
- Similar strings can differ in meaning. "Let's eat, grandma" and "Let's eat grandma" differ by one comma. Use an exact check for names, numbers and negations.
- Set the threshold from labeled pairs, not from intuition.

## Perplexity

Read when you have token logprobs and need a cheap signal of fit.

- Confirm that the API returns logprobs. Check the unit: 2 to the power of entropy in bits, or e to the power in nats.
- Use it to compare sizes of one model family on the same data and context length, to screen for memorized benchmark text (unusually low perplexity suggests contamination), and to filter training data.
- Do not compare perplexity across tokenizers. Convert to bits per character first: bits per token divided by characters per token.
- Do not rank post-trained or quantized models by perplexity alone. Add a task metric.

```python
from math import exp

def perplexity(token_logprobs):
    """Natural log probability of each token in the sequence."""
    return exp(-sum(token_logprobs) / len(token_logprobs))
```

## Factual consistency

Read when the output must agree with a source or with known facts.

- Use a local check when you have a source, such as retrieved passages or a policy text. Split the output into claims. Label each claim as entailed, contradicted or neutral against the source. Count neutral as unsupported.
- Use a global check only when no source exists. Search for evidence for each claim. A failed search does not prove a claim false. Define the trusted sources before you score.
- Over-sample two query types in the set: niche topics with little public text, and questions with a false premise, such as asking what a person said about a topic that person never discussed.
- Use self-consistency for high-value outputs when the budget allows many calls. Sample several answers to the same query. Flag claims that the other answers do not support.

## Instruction following

Read when the app depends on format, length, style or content rules.

- Score domain accuracy and format compliance as two metrics. An answer can be correct and still break the format.
- Validate each structured output with a parser or regex. Count a parse failure as an error. Do not drop it from the denominator.
- Write each instruction as yes or no criteria. Score each output as met criteria divided by total criteria. Also report the share of outputs that meet all criteria.
- Use code for rules that code can check: keyword presence, length, item count and JSON validity. Use a judge only for style and content criteria.
- When an output fails, check that the instruction is clear. Have a reader who did not write it apply the criteria. Then blame the model.

## Comparative evaluation

Read when you rank systems by pairwise votes, judge preferences or win rates.

- Win rate is relative. A win rate shows that B beats A. It does not show that either output is good enough. Pair each ranking with an absolute task metric.
- Do not use preference votes for facts. Voters must know the subject. Use a correctness test for factual questions.
- Convert the win rate into task results in your app before you swap models. The same win rate can matter a lot in one app and little in another. Add cost to the decision.
- Count the pairs before you run: n(n-1)/2 for n systems. Stop pairs whose order is clear. Spend matches on pairs whose order is uncertain.
- Prefer Bradley-Terry over Elo when the order of evaluators or prompts changes the results.
- Check for cycles, such as A over B, B over C and C over A, before you trust an inferred ranking. Test the ranking on matches it did not use.

## Judge prompt and drift

Read when you change a judge prompt or judge model, or when you compare scores across dates.

- Treat the judge as model, prompt and sampling settings together. A change to any of them makes a new judge. Log all three with each score.
- Use classes such as good or bad. If you need numbers, use a small discrete scale and give one labeled example per level.
- Do not compare scores from different judge tools, even when the criterion has the same name. Each tool uses its own prompt and scale.
- Set sampling to temperature 0 where the provider allows it. Judge a sample twice and report the share of items where the two grades differ.
- Choose the judge sample size from the failure rate. At a 1% failure rate, a sample of 100 items contains at least one failure about 63% of the time.

## Business value

Read when the team asks what a metric gain is worth, or when it sets a launch threshold.

- Filter candidates on hard limits first, then rank the rest by quality. Map each metric level to a business result, measured on pilot data. Set a hard launch minimum and an ideal target.
- Check the slice sizes before you compare overall scores. A model can win every slice and still lose overall when the two models have different slice mixes.
