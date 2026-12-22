# Reasoning and decomposition

Read this file when the prompt needs reasoning steps, a critique pass, or a split into subtasks.

## Contents

- Reasoning forms
- Latency and cost of reasoning
- Self-critique pass
- Decomposition pattern
- Split decision

## Reasoning forms

Pick the simplest form that passes the dev set. Test each form on the same items.

| Form | Write it as | Use when | Cost |
|---|---|---|---|
| Plain step request | "Reason step by step before the answer." | First try on a multi-step task | Extra output tokens |
| Explanation request | "Explain the decision in two sentences." | You need a short trace for review | Extra output tokens. The explanation does not always match the real reasoning. |
| Written steps | A numbered list of the steps the model must follow | A fixed procedure with known steps | Fewer tokens. You control the length. |
| One worked example | One input with the full reasoning and the answer | The step format matters more than the content | Extra input tokens on every call |

## Latency and cost of reasoning

When the reasoning comes before the answer, it adds time before the first answer token. Measure these numbers with and without the reasoning step:

- Time to first token of the answer.
- Total latency per item.
- Output tokens per item.

Keep the reasoning step only when the quality gain fits the latency budget. For a strict budget, write the steps yourself. Do not let the model write a long list of its own steps.

## Self-critique pass

Use a critique pass when quality matters more than speed. The pass has three calls:

1. Call A writes the answer from the original prompt.
2. Call B gets the input, the answer and a checklist of the rules. It returns "pass" or a corrected answer.
3. Keep the answer from call A when call B says "pass". Otherwise use the corrected answer.

Write the checklist from the rules in the original prompt. Each item must be a yes or no check, such as "the answer uses only quoted facts". Count call B in the call budget. Test that call B improves the dev score. A critique pass that never changes the answer adds cost and no quality.

## Decomposition pattern

A common chain for a support or routing task:

```text
query -> classify intent -> prompt for that intent -> validate output -> answer or human queue
```

Apply these rules to the chain:

- Give each step a fixed output format. The next step must parse it without a retry.
- Log the input and the output of each step, with the step name and the prompt version.

## Split decision

Count the prompts that you must maintain before you split:

```text
prompts to maintain = number of intents × prompts per intent
```

Ten intents with one response prompt each mean ten prompts to maintain. Also count the latency. Sequential steps add their latencies. Cost depends on tokens, not only on the number of calls. Two short calls can cost less than one long prompt.

Split when both conditions hold:

- One prompt covers unrelated branches or grows past the token budget.
- The split raises the end-to-end score on the dev set and stays inside the latency budget.

Stop splitting when the latency budget is full or when a new step adds failures and no score gain.
