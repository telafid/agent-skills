---
name: prompt-design
description: Write, repair and version production prompts for LLM apps. Use when the user asks to write or improve a prompt, add few-shot examples, fix the output format or JSON output, add chain of thought, split a prompt into steps, choose a system prompt, store or version prompts, use a prompt tool or DSPy optimizer, or check whether a prompt change helps. Covers prompt parts, examples, context position, reasoning steps, decomposition, hidden tool calls and a prompt catalog. Build the eval set that judges a prompt with eval-design. Not for prompt attacks (llm-security) or decoding settings such as temperature and top-p (llm-output-control).
---

# Design, repair and version production prompts

A prompt is code that a model runs. Start with the fewest parts that pass the eval set, keep each version in a file with metadata, and accept a change only when the eval shows a gain.

## 1. Fix the task and the output contract

- Write the task in one sentence. Write the input type and the exact output format.
- Check that an eval set exists. If none exists, build a small one with `eval-design` first. Do not tune on one example.
- Include only the parts the model needs: a task description (role, rules, output format), examples and the concrete input.
- Put developer rules in the system prompt. Put the input data and the question in the user prompt. Define the output schema as keys and types. Validate every output against it in code.

Output: the task sentence, the output schema and the list of parts.

## 2. Build a zero-shot baseline

- Write the prompt with no examples. Run it on the dev set and record the score.
- Add the output scale, the allowed values and a fallback answer for unsure cases, such as "unknown".
- Add one rule for each unwanted pattern in the outputs.
- Forbid preambles and set a length limit when the output is parsed or costs money.
- Add an end marker, such as `=>`, after the input when the output is structured. Use a marker that never occurs in the input.
- Test a persona or a prompt trick, such as a promised tip or a "Q:" prefix, on the dev set. Keep it only when it gains.
- When the model ignores a rule that is clear in the prompt, stop editing the wording. Measure instruction following on that rule. If the model fails, change the model or split the task.

Output: the zero-shot dev score and the rules added.

## 3. Add examples only for measured misses

- Read the failed items. For each failure type that a rule does not fix, such as an edge case or a tone, add one example.
- Test 0, 2 and 5 examples, with the same examples in the same order. Keep the smallest count that reaches the target on dev. Read [references/examples-and-context.md](references/examples-and-context.md) for the procedure and the example format.
- When two formats score the same, keep the one with fewer tokens. Count tokens with the provider tokenizer, not by characters.
- Measure the few-shot gain on your task. Do not assume that it is small. Niche domains can gain more.

- When you have no dev set yet and the labels or policy have unclear borders, write two or three examples for those borders and mark them as untested.

Output: the chosen shot count and the dev score for each count tested.

## 4. Place the context and the key rules

- Check the context limit of the target model before you design the input.
- Read the prompting guide of the target model. Test the task description at the start and at the end of the prompt on each target model. Keep the position with the higher score.
- For long inputs, place key instructions and key facts at the start or the end. When a key fact must sit in the middle, run the long-context test in [references/examples-and-context.md](references/examples-and-context.md).
- Add the source material that the answer needs. Do not rely on the model's memory for facts. Use `rag-design` when the source must be retrieved.
- Place critical rules in the system prompt and test the gain.
- Treat "answer only from the context" as a request, not a guarantee. Test it with questions whose answer is outside the context.

Output: the chosen position, the context limit check and the test result.

## 5. Add reasoning only for multi-step tasks

- Add no reasoning step to a single-step task, such as a label or a field extraction.
- For a multi-step task, add a plain request to reason step by step and test the gain. For a fixed procedure, write the numbered steps in the prompt instead.
- Add a critique pass only when quality matters more than speed. Read [references/reasoning-and-decomposition.md](references/reasoning-and-decomposition.md) before you add one.

Output: the reasoning form chosen, its dev gain and its added latency.

## 6. Decompose when one prompt covers several branches

- Split when one prompt covers several intents or several steps. Classify first, then run the prompt for that class.
- Give an easy step, such as classification, to a cheaper model. Test its score on dev first.
- Run independent steps in parallel. Log the input and the output of each step.
- Stop splitting when the added latency or cost outweighs the quality gain. Read [references/reasoning-and-decomposition.md](references/reasoning-and-decomposition.md) for the split rule.

Output: the list of steps, and the dev score and latency of the split version against the single prompt.

## 7. Use prompt tools only after a manual baseline

- Write the manual prompt before you adopt a tool. It shows what the tool must do.
- Pick a narrow tool for one known problem, such as a schema. Adopt a prompt optimizer only when you have a trusted metric, dev data and a held-out test set.
- Count the API calls before the run with the formula in [references/tools-and-catalog.md](references/tools-and-catalog.md). Stop the run when the count exceeds the budget.
- Read every prompt that a tool produces. Score it on dev before you use it.

Output: the call count, the budget and the pinned tool version.

## 8. Store and version each prompt

- Keep each prompt in a file, not in an inline string. Keep a metadata record next to it. Read [references/tools-and-catalog.md](references/tools-and-catalog.md) for the fields and the git or catalog choice.
- Record the prompt version, the model version and the decoding settings in every eval run and every production log.
- Compare the deployed system prompt with its last version on each deploy.

Output: the file path, the metadata record and the version number.

## 9. Accept or reject the change by an eval run

- Change one thing per version. Run the baseline and the candidate on the same items with the same metrics.
- Compare paired results, as in step 7 of `eval-design`. Accept the candidate only when the 95% interval of the paired gain on the primary metric is above zero and the guardrails hold.
- Measure the end-to-end result. A subtask gain can lower the system score.
- Print the final rendered prompt for a few items and compare it with the chat template of the model. Template errors fail without an error message.
- Perturb a few inputs with small edits, such as case, spacing and number format. Compare the outputs. If the outputs change a lot, tune more or choose a stronger model with `model-selection`.
- Otherwise pin the last good version. If no version reaches the target, consider finetuning with `llm-finetuning`.

Output: the change record in the Output section.

## Traps

- Wrong: judge a change by one good output. Right: score both versions on the full dev set with the same metrics.
- Wrong: add examples and rules before a baseline. Right: run zero-shot first, then add a part for each measured miss.
- Wrong: type chat template tokens by hand or build prompts as inline strings. Right: use the API message format, store the prompt in a file and print the final prompt.
- Wrong: accept a prompt tool's output or call count unread. Right: count the calls before the run and read each generated prompt.
- Wrong: add "think step by step" to every prompt. Right: add reasoning to multi-step tasks only, and measure the latency it adds.
- Wrong: reword a prompt when the model ignores clear rules. Right: measure instruction following on the model, then change the model or the split.
- Wrong: tune one subtask until it scores well. Right: measure the end-to-end score, because a subtask gain can lower the system score.

## Output

Return the full text of each new prompt, ready to paste, with its examples and its output schema. When no eval ran, say that the prompt is untested and name the eval that decides. Then return a short change record:

```text
Prompt: <name>, version <old> to <new>
Model and settings: <model name, date, decoding settings>
Change: <one sentence>
Result: <primary metric, baseline vs candidate, 95% interval>
Guardrails: <format errors, cost, latency, refusal rate>
Decision: keep, revert or test next
Files: <absolute paths to the prompt file and the eval results>
```

## Related skills

- `eval-design`: build the eval set, the grader and the paired comparison.
- `statistical-power`: size the eval set for a prompt comparison.
- `rag-design`: retrieve the source material that the prompt needs.
- `model-selection`: choose a stronger model when the prompt cannot pass the eval.
- `llm-finetuning`: finetune when prompting cannot reach the target.
- `llm-security`: prompt attacks, injection and extraction defense.
- `llm-output-control`: decoding settings such as temperature and top-p.
