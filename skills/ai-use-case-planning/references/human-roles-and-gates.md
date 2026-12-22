# Human roles and stage gates

## When to read

Read this file when you assign a human role to a request type, set an acceptance gate or plan the rollout to users. Skip it when the feature has no user-facing output and no human review.

## Human roles

| Role | What the AI does | Use when |
|---|---|---|
| Support | Suggests output. A person decides and sends it. | The cost of one wrong answer is high. |
| Decide alone | Acts, and the output is final. | The cost of one wrong answer is low and the gate is met. |
| Both | Handles simple cases. A person handles the rest. | Most cases are simple and a few are risky. |

## Stages

Source model: Crawl, Walk and Run, a three-stage rise in automation.

| Stage | Audience | Human role | Move on when |
|---|---|---|---|
| Crawl | Staff who use AI suggestions | A person checks every output | Acceptance stays above the gate for this type |
| Walk | Internal employees use the AI directly | A person reviews escalations and risky types | Quality holds for each type over the period that the plan sets |
| Run | External users | A person sets the rules, handles escalations and audits samples | Monitoring shows no drop in quality |

## Set the gate

- A higher cost of a wrong answer needs a higher gate. Write the number and the reason in the plan.
- Measure how often people use the output without change. Count the edits too, because an edit shows that the output was almost right.
- Lower a gate only with a written reason.
- Move the type back one stage when its rate falls below the gate.
- A rate such as 95 percent verbatim use on simple requests is an example, not a rule. Test any rate on your own data before you use it.

## Labels and human review

- When AI writes training labels, a person checks and corrects them before the labels train a model.
- Measure how often the person changes a label. Use that rate to decide how much review the labels need.

## Feedback capture

- Add explicit feedback to each output, such as a rating or a reason field.
- Store the request type and the output id with each feedback item, so that feedback links to a request type.
