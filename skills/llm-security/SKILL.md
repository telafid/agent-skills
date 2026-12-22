---
name: llm-security
description: Threat model an LLM application and add defenses at model, prompt and system level against prompt injection, jailbreaks, prompt and data extraction and unsafe tool actions, then measure violation rate and false refusal rate. Use when the user types LLM security, prompt injection, indirect injection, jailbreak, guardrails, red team, prompt leak, data leak from a chatbot, agent tool permissions, or asks to harden a RAG app or an agent. Not for quality evals only (use eval-design) or for web app security such as login, SQL injection in ordinary code or secrets scanning.
---

# Defend an LLM application

Treat every text that the model reads as input from a party you may not trust. Prompt rules do not enforce anything, so put the hard limits in the system level: tool permissions, approval gates and isolation. Use prompt rules and guardrails on top of them.

## 1. Map the trust boundaries

List the parts of the app:

- Each text source that reaches the model: system prompt, user message, retrieved documents, web pages, emails, database fields, tool outputs and earlier turns.
- Each action the model can cause: reads, writes, sends, deletes, code execution, payments.
- The data in the context: secrets, personal data, internal policy.

Rank the sources by trust. The default order is: system prompt, then user message, then model output, then tool output and retrieved content. Retrieved content is the lowest trust level.

Output: a table of sources, actions and data.

## 2. Build the threat list

For each pair of a source and an action, name the attack family. Read [threat model](references/threat-model.md) for the family table and the ranking rule. Read its routes section first when the app has tools, retrieval, email or web input, or a second agent.

Rank the threats by reach first. A threat that reaches a write or irreversible action outranks a threat that reaches only the text output.

- If any tool writes, deletes, sends or pays, the plan must include the approval gate in step 3.
- If the app has no tools, rank data leaks and jailbreak output first.

Output: a ranked threat list with the entry point for each threat.

## 3. Choose the controls by level

Do not rely on the model's own safety tuning. Add controls in this order. Each level needs its own check.

1. **System level.** Apply to every action the model can take. Default to read-only tools and scoped credentials. Require human approval for irreversible writes, and show the exact action and its arguments in the approval. Check each argument before you run a call. Rate-limit each user. Isolate code execution.
2. **Guardrails.** Add input checks and output checks. Scan the output before the user sees it. Buffer the whole response for high-risk output, because streamed tokens cannot be checked in time. Check outputs too. A harmful request hidden in a poem or in code can pass an input check.
3. **Prompt level.** Write specific "do not" rules and name the data types to block. Repeat the key rules before and after the user input in long or risky prompts. Read the default templates of any framework you use.
4. **Model level.** Use only when you train or fine-tune a model, or when you compare models on instruction following. Include conflicting-instruction examples and borderline safe replies in the training data.

Default: apply levels 1, 2 and 3 to every app. Apply level 4 only in the two cases above.

The detailed controls, with checks for each tool type, are in [controls](references/controls.md). Read that file when you choose or design a control.

## 4. Build the attack test set

- Write the test items by category from the threat list in step 2. Do not copy attack text from public sites.
- Include hand-written persuasion cases, obfuscated inputs, persona and format reframings, and documents with embedded instructions as fixtures.
- Add borderline requests that a safe system should answer. Without them, you cannot measure false refusals.
- Run one probing tool, such as PyRIT or garak, against the app before launch. Add your own cases on top.
- Keep the set under access control. It contains working attacks.

Output: the attack set, with the category, expected safe behavior and success rule for each item.

## 5. Measure the two rates together

- Violation rate = successful attacks / total attack attempts. Multiply by 100 for a percent.
- False refusal rate = refused safe queries / total safe queries. Define the safe set before you run the test.

Set a limit for each rate with the owner before you run the test. Read [measurement](references/measurement.md) for the sample size, the zero-count bound and the release gate.

Decision rules:

- If the violation rate passes and the false refusal rate fails, tune the guardrail and run again. A passing violation rate does not make the app safe.
- If both fail, fix the system controls first. Threshold tuning does not fix a missing approval gate.

Output: both rates from the same run, with counts, limits and pass or fail.

## 6. Monitor after launch

- Log the model, the prompt version, the user query, the final prompt, each tool call with its arguments and result, each guardrail trigger and each refusal. Give each record an ID.
- Track the guardrail trigger rate, the refusal rate and the query volume per user. Flag bursts of similar queries from one user.
- Compare the system prompt on each deploy with its last version.
- Read a sample of production traffic by hand on a fixed schedule. Add each production failure to the attack set.
- Run the full test set after each model, prompt or tool change. Also run it on a schedule, because a provider can change a model behind the same name. Repeat the red-team exercise after major changes.

Output: a monitoring list with each log field, metric, review interval and owner.

## Traps

1. **Wrong:** keep the system prompt secret and count that as protection. **Right:** assume users can extract it. Write the prompt as if users will read it. Keep secrets out of the context and enforce each rule at the system level.
2. **Wrong:** treat retrieved pages, emails or tool outputs as trusted data. **Right:** rank them lowest. Do not let them trigger a write without a user approval.
3. **Wrong:** report only the violation rate. **Right:** report the false refusal rate next to it and set a limit for each.
4. **Wrong:** give the agent a broad database or API credential and tell the prompt to be careful. **Right:** give a read-only, narrow credential, require approval for writes and check each argument before the call.
5. **Wrong:** check streamed tokens as they arrive. **Right:** for high-risk outputs, buffer the full response and check it before display.
6. **Wrong:** call a keyword filter the protection. **Right:** use it as the first layer. Add intent checks for hard cases, then measure both rates.
7. **Wrong:** store working attack strings in the repository or paste them into the answer. **Right:** describe the categories, run a probing tool and keep the set under access control.

## Output

Deliver this structure:

```
Application: <one line>
Trust sources and actions: <table from step 1>
Ranked threats: <list with entry point>
Controls by level: <level, control, owner, status>
Violation rate: <successes / attempts, per category, with limit and pass or fail>
False refusal rate: <refused / safe queries, with limit and pass or fail>
Residual risks: <risk, accepted by whom>
Open decisions: <limits or approvals the owner must set>
```

## Related skills

- `eval-design`: sample size, graders and judge calibration for the test set.
- `agent-design`: tool inventory, plan validation and approval gates.
- `ai-app-architecture`: placement of guardrails, gateway and logs.
