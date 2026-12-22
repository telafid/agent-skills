# Prompt tools and the prompt catalog

Read this file before you adopt a prompt tool, an optimizer or a framework, or before you set up storage for prompts that several apps use.

## Contents

- Count the calls before a run
- Choose a tool by problem
- Model-written prompts
- Entry rules for an optimizer
- Metadata for each prompt
- Git or catalog
- Logs and drift

## Count the calls before a run

Tools make API calls that you do not write. Count them before you start:

```text
calls per run = variants × examples × calls per prompt + scoring calls
```

Example: 10 prompt variants, 30 evaluation examples and 1 call per prompt give 300 calls before scoring. Multiply by the number of models and by the number of repeated runs to get the full call count. Stop the run if the count exceeds the budget that you set for the experiment.

## Choose a tool by problem

Pick a tool for one known problem. Do not adopt a full optimizer first.

| Problem | Tool type | Check before you adopt |
|---|---|---|
| The output must follow a schema | Constrained decoding or schema-guided library | The schema works on the target model and the parse error rate drops |
| You need a better prompt wording | Prompt optimizer such as DSPy | You have a metric, dev data and held-out test data |
| Small wording changes move the score | Perturbation tool | You read the variants before you score them |

Tools change without notice. Pin the tool version in the project lock file. Re-read the generated prompts after each upgrade.

## Model-written prompts

A model can write, critique or mutate a prompt. Treat each output as a draft:

- Read the whole prompt. Check it for stray template tokens and for typos.
- Score it on the dev set before you use it.
- Evolutionary optimizers keep the best of many mutated prompts. Each generation adds calls, so count them with the formula above.

## Entry rules for an optimizer

Run an optimizer only when all of these hold:

- The metric matches the decision and people agree with its grades.
- The search uses dev data. The final score uses a separate test set that the search never saw.
- The call budget covers the full search.

If one rule fails, fix the metric or the data first. A search on a weak metric finds a prompt that scores well on the metric and fails users.

## Metadata for each prompt

Store one metadata record next to each prompt file:

```json
{
  "name": "ticket-triage",
  "version": "2.1.0",
  "model": "<provider model name>",
  "created": "2026-12-01",
  "app": "support-api",
  "owner": "team-support",
  "endpoint": "<endpoint URL>",
  "temperature": 0,
  "top_p": 1.0,
  "input_schema": "schemas/triage-input.json",
  "output_schema": "schemas/triage-output.json"
}
```

Use one `version` value for each change. Give the model name and the endpoint for each version, because the same prompt can behave differently on another model.

## Git or catalog

- One app owns the prompt: keep the prompt file in the app repository. Pin each release to a commit.
- Several apps share the prompt: use a prompt catalog. Each prompt has its own versions. Each app pins one version and moves to a new version on purpose.
- Do not make consumers update on every change. A shared prompt changed in git updates every app at once.
- Let the catalog notify the owner when a newer version exists. Do not change the pinned version of a consumer without its owner's test run.

## Logs and drift

Log these fields for each request, from the first release:

- Prompt name and version, model name and decoding parameters.
- The final rendered prompt, the output and each intermediate output.
- Each tool call with its arguments and result.
- IDs that link each record to its request and to its step.

Then run these checks:

- Run the eval set on a schedule and after each notice from the provider. A fixed API name can hide a model change.
- Pin the model version when the provider offers one.
