# Planning, validation and control flow

Read this file when you write or debug the planner, the plan validator, the control flow or the reflection points.

## Contents
- Rule checks for a plan
- Validator loop
- Judge prompt
- Routing step before planning
- Parameters the planner cannot know
- Control flow choice
- Reflection points
- Hierarchical plans and translation
- ReAct step format

## Rule checks for a plan

Run these checks in code before the judge. Return all rule errors to the planner with the plan.

1. Every step names a tool in the inventory, or a step type that the executor supports.
2. Every tool call has the required parameters, and no parameter is unknown.
3. Every parameter value that comes from an earlier output refers to a step that runs before it.
4. The step count is at most the budget for the task type.
5. Each stated constraint maps to at least one step or to a final check.
6. No write step appears before its approval step, if the task has one.

## Validator loop

Use a bounded loop. Raise an error when the limit is reached, so that the run does not stall.

```python
def plan_and_validate(task, planner, rule_check, judge, max_attempts=3):
    feedback = None
    for attempt in range(1, max_attempts + 1):
        plan = planner(task, feedback)
        errors = rule_check(plan)
        if errors:
            feedback = {"attempt": attempt, "rule_errors": errors}
            continue
        verdict = judge(task, plan)
        if verdict["ok"]:
            return plan
        feedback = {"attempt": attempt, "judge_reason": verdict["reason"]}
    raise RuntimeError(f"no valid plan after {max_attempts} attempts")
```

The rule check returns a list of strings. An empty list means that the rules pass. Log every rejected plan with its feedback. The repeated planner errors show in these logs.

## Judge prompt

Give the judge the task, the constraints, the tool inventory and the plan. Ask for a yes or no verdict with one reason. Do not ask the judge to fix the plan. The planner fixes it on the next attempt.

Calibrate the judge before you trust it. Label a sample of plans by hand, then measure the agreement between the judge and your labels. Use `eval-design` to size the sample.

## Routing step before planning

Run an intent step before the planner when the requests fall into distinct groups.

- Route each intent to its own tool set. A smaller tool set gives the planner fewer wrong choices.
- Add an out-of-scope class with a fixed reply. The agent then declines without a planning call.
- Add an ambiguous class that asks a clarifying question.
- Measure the latency and the cost of the intent step. Keep it small enough to run before every request.

## Parameters the planner cannot know

A required parameter that the user did not give, or that no earlier step produces, is a planner error. Do not let the planner guess it.

- Ask the user a clarifying question when the missing value comes from the user.
- Take the value from an earlier tool output when a step produces it. The rule check 3 enforces the order.
- Reject the plan when the value is neither in the request nor in an earlier output.

## Control flow choice

| Flow | Use when | Main risk |
|---|---|---|
| Sequential | Each step needs the output of the one before | Latency adds up |
| Parallel | Steps read different sources and do not depend on each other | Harder to translate and to log |
| Conditional | A code check decides the next step | Wrong branch when the check is weak |
| Loop | A code check detects an incomplete result | Runs forever without a cap |

For a loop, store the check, the cap and the reason for each extra pass. Track how many runs reach the cap. A high count means that the check or the task design is wrong.

Check that the framework supports parallel calls before you design a parallel flow.

## Reflection points

| Point | What it catches | Cost |
|---|---|---|
| After the request | Ambiguous or out-of-scope tasks | One short call |
| After the plan | Missing steps and wrong order | One call per plan attempt |
| After each step | Bad tool output before it spreads | One call per step |
| After the final outcome | Missed goals and false completion | One call per run |

Choose the points by the cost of an error. Reflect after the plan and after the outcome as a minimum. Add a per-step check only for steps that write data or cost much.

Test each reflection point with and without the reflection step. Keep the point only when the success rate or the cost per success improves.

## Hierarchical plans and translation

- Write the high-level plan in natural language. Name the stage goals and the constraints.
- Write one detailed plan per stage when the task is long. Use the same stage names in every detailed plan.
- Keep tool names out of the planner prompt. Map each natural language step to a tool call in a translator.
- Test the translator alone with fixed plans. A translator error looks like a planner error in the logs, so test it separately.

## ReAct step format

Use this format for multi-step tasks that need a step by step trace:

```
Thought: what the next step must achieve
Action: tool name and parameters
Observation: the tool output, copied as returned
```

Repeat until the model writes a final answer. Stop at the step cap. Each thought adds tokens and latency, so count them in the budget.
