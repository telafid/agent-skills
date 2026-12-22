---
name: model-selection
description: Choose a foundation model for one application. Use when the user asks which LLM or model to use, whether to call a model API or self-host an open model, how to read model size, license, context window, language support or benchmark scores, whether a model handles their language or domain, or how to shortlist models before building. Covers hard and soft attributes, API versus self-host, licenses, public benchmarks, contamination, a private test and monitoring after a model change. Not for building the eval set, the grader or the statistics, which belong to eval-design.
---

# Choose a foundation model for one application

Choose the model from the constraints of the application, not from a leaderboard. Remove each model that fails a hard attribute. Then compare the rest on your own tasks and data.

Select a model again for each adaptation technique. A model that suits prompting may not suit finetuning. Revisit an earlier step when a later test contradicts it, for example a self-hosted candidate that fails your test may move to a commercial API.

## 1. Write the task profile

Collect these facts. Ask the user for the missing ones. State each fact that you infer.

- Task and output: classification label, JSON extraction, open text, code, or an agent that calls tools.
- Languages and domains of the users.
- Data rules: may data leave the company, must it stay in one country, does it include personal data.
- Deployment: cloud API, private network, edge device, or offline.
- Limits: cost, latency, requests per day, longest input and output. Give each limit a hard threshold and an ideal target. Use a hard threshold only for a true must-have.
- Required functions: function calling, structured output, logprobs, finetuning, output guardrails.
- Engineering capacity: who runs serving, updates and monitoring.

Output: the task profile. Each limit has a number. Each function has a yes or no.

## 2. Sort each attribute into hard or soft

- **Hard**: costly to change. A provider or a policy decides it. Examples: license, training data, model size, privacy terms, data residency, logprobs, finetuning access, offline use.
- **Soft**: a prompt, tuning or a pipeline can improve it. Examples: accuracy, toxicity, factual consistency, format compliance.
- Latency is soft when you host the model and can tune serving. It is hard when an outside host serves the model.
- Drop each candidate that fails a hard attribute. Do this before you run any test. Also drop a candidate that lacks a capability your app needs, such as a language it never saw in training.

Output: the kept candidates, and each removed candidate with its hard attribute.

## 3. Check the license and the data terms

Read the current license text. Licenses change. For each open model, answer three questions:

1. Does the license allow commercial use?
2. Does it restrict users or uses? Some licenses set a monthly active user limit. Compare that limit with the growth plan.
3. May you use its outputs to train another model?

- If the plan needs distillation or synthetic data, drop each candidate whose license forbids output use.
- If the candidate trained on another model's outputs, the terms of that source model also apply.
- Open weight means only the weights are public. If you need audits or retraining, require open training data.

Output: one line per open model with commercial use, user limit, output rights and verdict.

## 4. Choose the access path

Read [API or self-hosting](references/api-or-self-host.md) before this step.

- Default: a commercial API. It gives a fast start, top capability and standard features.
- Self-host an open model when a hard attribute needs it: data that cannot leave your network, logprobs or finetuning that the API does not offer, a frozen version, or offline use.
- Score the seven axes in the reference. Count each axis that you cannot accept as a blocker.
- Pick the path with fewer blockers. On a tie, pick the path with lower cost at the expected volume. If both paths have blockers, ask the user which blocker to accept.

Output: the access path, the blocker count for each path, and each blocker by axis.

## 5. Check size, language and cost fit

Read [size, language and cost](references/size-language-and-cost.md) before this step.

- Compute the memory floor: parameters times bytes per parameter. Use it to rule out hardware. Plan a margin above it for context and runtime.
- For a mixture-of-experts model, judge speed and cost by active parameters. Judge memory by total parameters.
- Count tokens in each target language with the tokenizer of each candidate. Use the counts for cost, latency and context fit.
- For a language with little training data, expect weaker results. Test in that language.
- For a rare or private domain, plan the data before you expect accuracy. Test a general model on your domain first.
- Test long context with your own inputs. A context window claim is not proof of quality.

Output: for each candidate, the memory floor, the token count in each language, and a pass or fail for hardware and context.

## 6. Shortlist with public benchmarks

Read [public benchmarks and contamination](references/public-benchmarks.md) before this step.

- Ask the vendor which of these it discloses: training data, architecture and size, post-training. Ask whether benchmark data was used in training.
- Use public results only to cut the list. Keep candidates that score well on your task. Leaderboards often skip summarization, tool use, toxicity and coding. Test those yourself.
- Drop a benchmark when most models score near the top. It no longer separates them. Weight each benchmark by its value for your task. Do not rank on an overall average alone.
- Treat a public benchmark as contaminated when it was published before the model's training data was collected. Use the clean subset score for the decision.

Output: the short list. For each candidate, give the public score status and a contamination note.

## 7. Test the short list on your own data

- Build the private test set with `eval-design`. Include the traffic slices, the known failure cases and the out-of-scope inputs.
- Run every candidate with the same prompt template, data, decoding settings and grader. Fix one template, because small format changes can move scores.
- Set the hard thresholds from step 1 and the tuning budget before you look at scores. Drop a candidate that misses a hard threshold within the budget.
- Compare by slice and overall. A model can win every slice and lose overall, because the slice sizes differ. Check the size of each slice before you trust the overall result.
- Run the test twice. If the results differ, fix the variance first. Measure cost and the latency metric that users feel, with real prompts. Log the data, prompt, rubric and settings with each result.

Output: a table with the primary metric by slice and overall, cost per request, latency, and a pass or fail for each hard threshold.

## 8. Choose and plan the monitoring

- Keep the candidates that pass every hard threshold. Rank them by quality, then compare cost. If two candidates score alike, prefer the standard interface and the larger community.
- Keep a fallback model or provider. Run the same private test on it. Pin the model version when the provider allows it.
- Rerun the private test after each model update, provider change or change of API for the same model. An update can help one app and hurt another.
- Review a daily sample of outputs by hand. Track each slice and user feedback as metrics.

Output: the decision, the fallback, the version pin, the re-test triggers and the monitoring metrics.

## Traps

- **Wrong**: pick the model at the top of a public leaderboard. **Right**: filter by hard attributes, shortlist with public results and decide with your private test.
- **Wrong**: trust English benchmark scores for another language. **Right**: test in each target language and count tokens per language.
- **Wrong**: estimate the memory of a mixture-of-experts model from its active parameters. **Right**: use active parameters for speed and cost, and total parameters for memory.
- **Wrong**: compare API and self-hosted cost by price per token alone. **Right**: add engineering and reliability work to both paths, at the expected volume.
- **Wrong**: start a finetune with the largest model. **Right**: test your training code on a small model, then use the largest model that fits your hardware. For prompting, prove feasibility with the strongest model first.
- **Wrong**: keep a model after a provider update because its name did not change. **Right**: rerun the private test after each update, provider switch or API change.

## Output

Deliver this report to the user:

```
Task profile: <limits with numbers, languages, data rules, assumptions>
Hard attributes: <candidate removed, hard attribute>
Licenses and terms: <model, commercial use, user limit, output rights, data use by the provider>
Access path: <API or self-host>, blockers <count per path and axis>
Short list: <model, public score status, contamination note>
Private test: <model, primary metric by slice and overall, cost per request, latency, pass or fail per hard threshold>
Decision: <model and provider, fallback, version pin>
Known gaps: <languages, slices or capabilities not tested>
Monitoring: <daily review, metrics, re-test triggers>
```

## Related skills

- `eval-design`: build the private test set, the grader and the statistical comparison.
- `scientific-critical-thinking`: review a claimed benchmark gain.
