---
name: agent-design
description: Design and debug LLM agents with tools and planning. Covers whether an agent is justified, the tool inventory, separate planner, validator and executor, control flows, reflection, compound error, failure classes with metrics, memory tiers and approval of write actions. Use when the user asks whether to build an agent, which tools an agent needs, why an agent fails or loops, how to validate a plan, where to add reflection, how much memory to reserve, or how to gate a write tool such as sending mail or updating a database. Not for attacks, prompt injection or threat models, which belong to llm-security.
---

# Design and debug LLM agents

An agent is a model in a loop. It picks the next tool call from the task and the feedback, and it decides when to stop. Build an agent only when a fixed pipeline cannot cover the paths, and validate each plan before it runs.

Read the references on demand: [planning and control](references/planning-and-control.md) for steps 3 and 4, [tools and memory](references/tools-and-memory.md) for steps 2 and 7, and [failure metrics](references/failure-metrics.md) for step 6.

## 1. Decide whether an agent is justified

- Write the environment and the action set before you build anything.
- Use a fixed pipeline when you know the steps before the run. Retrieve then generate is a fixed pipeline and the simplest agent. Start there.
- Build an agent only when the number or the order of steps depends on the input.
- Build a prompt-only baseline on the same tasks. Use `eval-design` to compare. Adopt the agent only when it beats the baseline.
- Compare the run cost with the human time that the agent saves. Use the strongest planner model you can afford. Check the current model options before you choose.

## 2. Build the tool inventory

- Check that each step of the task has a matching tool. Add a missing tool before you tune the planner.
- Label each tool read or write, and label it knowledge, capability or action.
- Set the tool choice per call: `required` when a tool must run, `none` for a plain answer, `auto` otherwise.
- Add a tool only when an ablation shows a gain. Remove each tool whose removal does not lower the score beyond the run-to-run noise.
- Check each call in code before it runs: the name is in the inventory, the parameter count is right and the values are in range. Some function calling APIs check only the name.

## 3. Separate the planner, the validator and the executor

- Make the planner write natural language steps. Map the steps to tool calls in a separate translator.
- Run the rule checks on each plan. Run the AI judge only on plans that pass the rules.
- Return a rejected plan to the planner with the reason. Stop after a fixed number of attempts and raise an error.
- Execute only validated plans.
- Generate several plans only when latency matters more than cost. Let an evaluator pick one.
- When the planner fails, change the prompt and the tool descriptions first. Then try a stronger model. Finetune last.

## 4. Choose the control flow and the reflection points

- Use sequential steps by default.
- Run steps in parallel only when they do not depend on each other and latency is the limit.
- Add a loop only when a code check detects an incomplete result. Set a maximum iteration count.
- Reflect after the plan and after the final outcome at least. Reflect after each step only when the step is costly or hard to undo.
- Use a separate scorer model when the agent's self-critique disagrees with your labels on the eval set.

## 5. Estimate compound error before you scale

- Count the steps in each task type.
- Estimate the run success rate as `p^n`. Here `p` is the per-step success rate and `n` is the step count. The estimate assumes independent steps, so compare it with the measured run rate.
- If the estimate is too low, cut steps, raise the accuracy of the weakest step, or add a check that stops a bad run early.

## 6. Measure failure classes, not only the final score

- Log each tool call with the run ID, name, parameters, output, latency and cost.
- Check each completion claim against the environment state. Do not accept the agent's own report of success.
- Add a time limit to every test. A late correct result is a failure when the task has a deadline.
- Assign each failed run one class, by its first failing step. The main classes are invalid tool, wrong parameters, goal failure, false completion and tool output error. Read [failure metrics](references/failure-metrics.md) for the full table.
- Compute the six planning metrics for each task type before you change the prompt.

## 7. Size the memory tiers

- List what the agent must keep: instructions, examples, tool inventory, plan, tool outputs, reflections and user facts.
- Put facts that every task needs in the model weights when you can retrain. Otherwise put them in the system prompt, which uses the context budget. Put rare facts in long-term memory. Put current task data in the context.
- Choose the reserved share `r` first. Compute the short-term budget as `context limit x (1 - r)`.
- Move overflow to long-term memory at a threshold. Summarize before you delete.
- Keep the early messages that state the purpose of the task.
- Store structured records as rows or queue items, not as raw text.
- When a new fact contradicts an old one, keep the newer fact unless the use case needs several views.

## 8. Gate every write action

- Classify each write tool by reversibility and impact.
- Require explicit human approval before each irreversible or high-impact write. Examples: sending a message, moving money, deleting data, merging code, changing a production record.
- Show the approver the exact parameters and the expected effect. A summary alone is not enough.
- Grant each write tool only the scope that its task needs.
- Let reversible, low-impact writes run without approval. Log each one with its run ID.

## Traps

- **Wrong:** build an open loop agent first. **Right:** build the fixed pipeline and the prompt baseline, then add the agent only where the paths vary.
- **Wrong:** trust the function calling API to check parameter values. **Right:** validate the count and the values in code before each call runs.
- **Wrong:** execute the plan as soon as the planner returns it. **Right:** run the rule checks, then the judge, and return rejected plans to the planner.
- **Wrong:** accept "task complete" from the agent's final message. **Right:** check the environment state with an independent test.
- **Wrong:** add tools because the agent might use them. **Right:** run an ablation and remove the tools with no gain.
- **Wrong:** report one success rate for the agent. **Right:** report failure counts per class, plus cost and steps per task.
- **Wrong:** let the agent send or change data without a gate. **Right:** require approval with the exact parameters shown.

## Output

Deliver a short design note with these lines:

```
Decision: agent | fixed pipeline | prompt only, and why
Environment and actions: one line each
Tool inventory: name, read or write, category, ablation result
Control flow: sequential or other, loop cap, reflection points
Plan validation: rule checks, judge, retry limit
Compound error: steps, p, estimated p^n
Failure counts: per class, six planning metrics, cost and time per task
Memory: budget r, overflow rule, tier for each fact type
Write actions: each one, its approval rule and scope
Open gaps: missing tools, untested paths, unknown rates
```

## Related skills

- `eval-design`: build the eval set and compare the agent with its baseline.
- `prompt-design`: write the planner prompt and the tool descriptions.
- `ai-app-architecture`: place the agent inside the app, with gateway, caches and observability.
- `llm-security`: attacks, prompt injection and threat models for tools.
