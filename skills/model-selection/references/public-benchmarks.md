# Public benchmarks and contamination

Read this file in step 6 of the workflow, before you shortlist from a leaderboard. Read it again when a vendor shows a benchmark score that you want to use.

## Read a leaderboard

- Two choices shape every leaderboard: which benchmarks it includes, and how it combines them. Record both choices with your decision.
- An average gives each benchmark the same weight. A hard benchmark counts as much as an easy one. Weight each benchmark by its value for your task.
- When benchmarks use different units, such as accuracy, F1 and BLEU, a plain average is not valid. Use win rates against other models, or convert each score to a rank.
- A model can win a coding benchmark and lose a toxicity benchmark. Decide which capability matters most before you rank.
- Check the coverage gaps. General leaderboards often skip summarization, tool use, toxicity detection and coding. Test those capabilities yourself.
- Check saturation. When most models score near the top, the benchmark no longer separates them. Use a newer benchmark for that capability.

## Redundant benchmarks

- Measure the correlation between the candidate benchmarks. Benchmarks that correlate strongly add little new information. Keep one from each such group.
- Treat truthfulness as a separate criterion. Better reasoning does not guarantee truthful answers.

## Public results and your task

- A high public rank often predicts good results for your app, but not always.
- A leaderboard that has no benchmark for your task tells you little.
- Public benchmarks remove weak models. They do not find the best model for you.
- Anyone can publish a benchmark. Check who ran it, the version of its test set and its prompt format.
- Small changes in the prompt format, such as an extra space or a new label, can change scores. Compare results only when the format matches.
- Scores drift across model versions. Rerun your own private test after each update. One update can help one app and hurt another.

## Contamination

Contamination means the model trained on the test data. It can memorize the answers, so its score overstates its real ability.

- Most contamination is accidental. Web scraping pulls public benchmarks into training data.
- Assume a public benchmark is contaminated when it was published before the model's training data was collected.
- Contamination also happens indirectly. Training data and test data can come from one source, such as one textbook.
- A team can train a released model on benchmark data on purpose. Ask the vendor whether it did.

## Detection methods

| Method | How it works | Strength | Limit |
|---|---|---|---|
| N-gram overlap | An item is dirty when a run of 13 tokens from it appears in the training data | Accurate | Slow and costly. Needs access to the training data |
| Perplexity screen | Unusually low perplexity on the item suggests the model saw it | Cheap, fast screen | Less accurate. Needs token probabilities (logprobs), which many APIs hide |

Run the perplexity screen first. When you can access the training data, confirm the result with n-gram overlap.

## Reporting

- Publish two scores: the full set and the clean subset with no detected overlap.
- Report the share of the benchmark that appears in the training data, when you know it.
- Flag any score far from the group of similar models. Measure the distance in standard deviations from the group.
- Keep a private holdout set for your own checks. Keep it out of prompts, examples and retrieval data, so that it stays clean.

## Contamination steps

1. Ask the vendor about the training data sources and whether benchmark data was used.
2. Run the perplexity screen on each benchmark that you want to use.
3. Run n-gram overlap on each benchmark when you can access the training data.
4. Score the full set and the clean subset. Use the clean score for the decision.
5. Drop a contaminated benchmark from the decision. Rely on your private test for that capability.
