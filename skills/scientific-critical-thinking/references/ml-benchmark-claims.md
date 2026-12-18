# ML and benchmark claims

Use this checklist when a paper, model card, blog post or internal report claims that a model, prompt, agent or training change is better.

## Data and leakage

- Is the test set separate from training data, at the right level? Split by user, patient, repository, document, molecule scaffold or time when items in one group are similar.
- Was the test set deduplicated against training data, including near duplicates?
- Can the test items be in the pretraining corpus of a foundation model? Benchmarks published before the model's data cutoff are at risk. Look for a contamination check (n-gram overlap, canary strings, a fresh held-out set, performance on items created after the cutoff).
- Were preprocessing steps (scaling, feature selection, vocabulary, imputation) fit on training data only?
- Do features use information that is not available at prediction time (target leakage, future data)?

## Selection on the test set

- Were hyperparameters, prompts, checkpoints or early stopping chosen on the test set? If yes, the test score is a dev score.
- How many configurations were tried? The best of many runs is biased upward. Ask for the number of trials.
- Is the benchmark subset or the metric the same as in the prior work? A changed split, a filtered subset or a new metric can make results not comparable.
- For agents: is the reported number pass@1 or best of k? Are retries, tool budgets and time limits the same for all systems?

## Variance and significance

- How many seeds or runs? One run gives no estimate of variance. Ask for the mean and standard deviation, or a confidence interval, over at least three to five seeds.
- Is the gain larger than the seed-to-seed variation?
- For per-item metrics on a fixed test set, use a paired test (paired bootstrap over items, McNemar for accuracy) instead of comparing two means.
- With small test sets, compute the interval. On 100 items, a 3 point accuracy change is often inside the noise.
- Many comparisons (models times datasets times metrics) need correction or a clear exploratory label.

## Fair baselines

- Did baselines get the same tuning budget, data, compute and prompt effort as the new method?
- Are the baseline numbers run again by the authors, or copied from older papers with different setups?
- Is the strongest current baseline included?
- Does an ablation show that the claimed component causes the gain, and not extra compute, data or parameters?

## Evaluation validity

- Does the metric measure what the claim says? For example, exact match for free text, or an LLM judge with no check against human labels.
- If an LLM judges outputs: is the judge from the same model family as a contestant? Was its agreement with humans measured? Is the order of candidates randomized?
- Is the benchmark saturated or known to have label errors?
- Does the result transfer to a second benchmark or to real use?

## Reporting

- Are code, data, prompts and evaluation scripts available?
- Are compute cost and latency reported with accuracy?
- Are failures and negative results reported?

## Example verdict

"The model gains 2.1 points on benchmark B with one seed. Prompts were tuned on the public test split. The benchmark predates the model's data cutoff and no contamination check is reported. The evidence does not support the claim that the method is better. It is consistent with test-set selection, seed variance or contamination. To support it: report five seeds with intervals, tune on a dev split, and evaluate on items created after the cutoff."
