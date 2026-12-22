# Build or buy, defensibility and data rights

## When to read

Read this file when the plan has a custom build, a survival reason, a provider or model change, or a data-rights question. Skip it when the plan only adds a bought tool with no data concern.

## Decision rule

1. If AI decides whether the business survives, build the core capability in-house. Do not outsource the core to a competitor (author's view). Buy the parts that are not core.
2. Otherwise, buy first. Compare the buy options on the usefulness threshold and the business metrics, not on feature lists. A buy option can beat a custom build on quality.
3. Build only when the buy options miss the threshold, or when data rules rule out the providers. Few teams can match the data, compute and talent of a model provider, so expect to depend on one unless you can match those resources.
4. Repeat the comparison when a price falls, a provider changes terms or fails, or a new model option appears. A build that saved money can lose its value after a price cut.

## Comparison table

Fill each row with a measured value, not a guess. Score both options on the same test set.

| Factor | Buy | Build |
|---|---|---|
| Time to a usable version | Measure it in a trial | Estimate from the team plan, then add the last mile |
| Quality on your examples | Run the test set | Run the same test set |
| Cost per completed task | Provider price and retries | Model hosting, staff time and retries |
| Data control | Check the contract and retention terms | Full control, plus your security work |
| Switching cost | Prompt and eval changes per provider | Pipeline and team skills |
| Who keeps it running | Provider, plus your prompt and eval | Your team, every review cycle |

## Defensibility check

Write yes or no for each advantage, with the evidence:

- Technology: a method or model that competitors cannot get. Rarely enough alone, because core technology converges as models become similar.
- Data: usage or proprietary data that others cannot collect. Usage data can show gaps even when it cannot train a model.
- Distribution: existing users or a channel where the feature already runs.

If no advantage is yes, write that competitors can copy the feature. Then name a plan to build a second advantage, or accept the risk in the plan.

## Base model test

Run this test on each new base model release:

1. Run the eval from the baseline step on the new model. Review the use case list for capabilities that the model now has.
2. Ask whether the release does the feature job with no app layer. Example: a PDF parser built on the belief that the model parses PDFs poorly.
3. If yes, plan the retirement of the feature, or move its value to data or workflow.
4. If the team hosts an open-source model in-house, the layer can still serve those users. Write that in the plan.

## Data rights and compliance

- For each model, record the source of its training data and its terms of use. If the source is unclear, mark it as an open risk.
- For each data set that you send to a provider, record the terms that allow that use.
- Check the rules for compute, data and talent in your region. These rules can change quickly, so check them again at each review.
- Send the final call to the legal team. This file gives no legal advice.
