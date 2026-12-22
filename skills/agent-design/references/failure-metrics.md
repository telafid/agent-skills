# Failure classes, metrics and release signals

Read this file when you classify failed runs, set the planning baseline, or decide whether a release is safe.

## Contents
- Failure classes
- Six planning metrics
- Goal, time and completion metrics
- Efficiency metrics
- Run log fields
- Release signals

## Failure classes

| Class | Example | Detect with |
|---|---|---|
| Invalid tool | Call to a tool not in the inventory | Name check against the inventory |
| Wrong parameter count | Valid tool, missing or extra parameter | Count check against the schema |
| Wrong parameter value | Valid call, value out of range or wrong unit | Value check in code, then sample review |
| Goal failure | Task missed, or a stated constraint broken | Check the final state against the constraints |
| False completion | Agent says done, state shows otherwise | Independent check of the output |
| Time limit miss | Correct result after the deadline | Timer on every test run |
| Budget stop | Run stopped at the step, cost or time cap | Counter in the run log |
| Tool output error | Wrong caption, wrong SQL result | Test the tool alone with fixed inputs |
| Translator error | Plan step maps to the wrong call | Test the translator alone with fixed plans |
| Missing tool | Task needs a capability with no tool | Repeated failure in one task domain |

Assign each failed run one class, the first failing step. Add a second class only when a second, separate failure happened.

## Six planning metrics

Use a planning set of (task, tool inventory) pairs. For each task, generate K plans. Then compute these values. Report the denominator with each value.

1. Valid plan share: valid plans / all plans.
2. Plans needed per valid plan: for each task, the index of the first valid plan. Average the index over tasks that get one. Report the number of tasks with no valid plan in K.
3. Valid call share: valid tool calls / all tool calls.
4. Invalid tool rate: calls to tools not in the inventory / all tool calls.
5. Wrong count rate: calls to valid tools with the wrong parameter count / calls to valid tools.
6. Wrong value rate: calls with the right count and wrong values / calls with the right count.

Track these six values as the planning baseline. Find the tasks and tools with the most failures. Fix those first.

## Goal, time and completion metrics

- Goal success rate: runs whose final state meets every constraint / all runs.
- Constraint miss rate per constraint: runs that break this constraint / all runs. Report each constraint alone.
- False completion rate: runs that claim completion and fail the state check / runs that claim completion.
- Time limit miss rate: runs that finish after the limit / all runs. Set the limit from the task deadline, not from the agent's speed.

Review each false completion before the release. Find the cause in the planner, the tool outputs or the completion check. Add each false completion to the eval set.

## Efficiency metrics

- Steps per run, cost per run, and time per run. Report the median and the 90th percentile.
- Time per action and cost per action, for the actions with the largest share of time or cost.
- Compare each value with a baseline: a prior agent version, a fixed pipeline or a human operator.

Set step, cost and time budgets per task type when you need hard limits. Stop the run at the budget and log the stop as a budget stop.

## Run log fields

Log these fields for each run. Give each record the run ID.

- Model name and version, prompt version or hash, decoding settings.
- Tool inventory version and the tool list shown to the model.
- User query, final prompt and prompt template.
- Plan attempts, each rule error, each judge reason.
- Each tool call: name, parameters, output, latency, cost, error.
- Each reflection: point, input and decision.
- Final state, completion claim, time, total cost and steps.
- Failure class, assigned after the run.

## Release signals

- Change failure rate, CFR: changes that need a fix or rollback / all changes in the period.
- Report CFR, mean time to detection and mean time to response for each release period.

A high CFR usually means the evaluation pipeline lets bad changes reach production. Add the failing cases to the eval set and block deploys that fail them.

Check for silent change too. Compare the system prompt and the tool descriptions with the last version on every deploy. Re-run the eval set on a schedule and after each provider notice about a model update. Pin the model version when the provider allows it.
