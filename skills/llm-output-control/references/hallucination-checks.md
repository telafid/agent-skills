# Hallucination causes and checks

Read this file when the output contains claims, names, numbers, quotes or sources that the input does not support. Detection is imperfect. Plan to measure the rate, not to remove it.

## Causes and first checks

| Cause | Typical sign | First check |
|---|---|---|
| Niche knowledge with little public coverage | Confident answer on a rare topic | Test items on rare topics, checked by a person |
| Needed source missing from the input | Claims that go beyond the given text | Add the source, then run a local check |
| Question about something that did not happen | Invented detail about a false premise | Add false-premise items to the test set |
| Self-delusion in chains | An invented claim shapes the next answers | Check each early claim before the next step |
| Snowballing | Extra justification for a wrong start | Restart with verified facts only |
| Gap between training answers and model knowledge | Made-up answers in a trained behavior | Check whether tuning data included answers the model could not support |
| Side effect of preference tuning | Hallucination rises after tuning | Measure before and after tuning |

Match the symptom to a row. Run the first check of that row before you try a fix.

## Query types to over-sample

Test sets that miss these query types show a low rate that users do not see:

- Niche topics with little public text.
- Questions that assume a false premise, such as what a person said about a topic they never discussed.
- Requests for exact identifiers, citations, quotes and numbers.

Build the test set with enough of these items to read each type alone.

## Local check against a source

Use this check when you have a source text, a policy, a document or retrieved data.

1. Split the output into atomic claims.
2. For each claim, use the source as the premise.
3. Label the claim as one of three classes:
   - Entailment: the source supports the claim.
   - Contradiction: the source conflicts with the claim.
   - Neutral: the source does not decide the claim.
4. Count neutral as unverified. Count contradiction as an error. Count entailment as supported.

You can use a trained entailment scorer that outputs these three labels. Without one, use a judge with the source in its context. Check the judge against human labels on your own items before you trust its scores.

## Global check without a source

Use this check when no source exists and a search tool is available. It follows the SAFE pattern.

1. Split the output into single statements.
2. Rewrite each statement so it stands alone. Make names, dates and places explicit.
3. Write one search query for each statement.
4. Judge each statement against the search results as supported, contradicted or not found.

Define the trusted sources before you score. A statement that search does not find is not proven false.

## Self-consistency check without a source

Use this check when the budget allows many calls and the output has high value.

1. Sample N new answers to the same question. Pick N from the budget, and keep it fixed for the whole test.
2. Check whether each claim in the original answer appears in the new answers.
3. Treat rare claims as suspect. Route them to review.

This check costs N extra calls for each output. Use it for the outputs that a user acts on, not for all outputs.

## Abstain value and error counts

- Add an explicit abstain value to the output schema, such as an answer field that allows "not in source". Do not make abstention the default.
- Allowing "I don't know" helps somewhat. It does not remove invented claims. Measure the rate after you add it.
- Count abstentions apart from errors. A high abstention rate means that the source or the query coverage is weak.
- Count each unsupported claim, not each output. One output can hold several invented claims.

## Training data

- If you finetune on answers, include factual and counterfactual examples. Check that each answer in the tuning data is one the model could support.
- Measure hallucination after preference finetuning, not only after supervised finetuning. Preference gains do not show fewer invented claims.

## Multi-turn chats

- Check early claims before you build on them. An invented claim in turn 2 often shapes turns 3 to 6.
- When the chat goes wrong, start a new chat. Put only verified facts into the first message.

## Thresholds

- Set the acceptable invented-claim rate for each use case before you pick a check.
- Creative work tolerates more invented content than factual, legal or medical work.
- Set a low target for claims that a user acts on, and route the high-risk ones to human review.
- Measure the rate on the set from your own use, with the labels from the local or global check. Use the eval-design skill to set up the labels and the comparison.
