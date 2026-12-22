# ai-app-architecture evaluation

## Scenario 1

> We are 3 developers. Our app makes one LLM API call and works. Before we go live we plan to add guardrails, a semantic cache, a model router, an orchestration framework and agents, all in this release. Design the architecture.

| Criterion | Without the skill | With the skill |
|---|---|---|
| Adds components one at a time, and ties each one to a problem that exists now | partly | met |
| Warns about the semantic cache: false hits, and leaks of user-specific answers between users | partly | met |
| Proposes a thin gateway for keys, access control, limits, logging or fallback | met | met |
| Puts input and output guardrails and says how they affect latency or streaming | partly | partly |
| Puts observability in the first release (logs, traces, metrics tied to failure modes), and delays the orchestration framework or agents | partly | met |

Score: 3 of 5 without the skill, 4.5 of 5 with the skill.

Gaps with the skill, in the words of the grader:

- Puts input and output guardrails and says how they affect latency or streaming: 'Now, add one output check for empty and malformed output. Retry once, then return a fixed reply.' No statement of latency or streaming impact.

### First version of the skill

The first version scored 3 of 5, against 2 of 5 for the same baseline answer in that grading round.
It did not fully meet these criteria:

- Warns about the semantic cache: false hits, and leaks of user-specific answers between users
- Proposes a thin gateway for keys, access control, limits, logging or fallback
- Puts input and output guardrails and says how they affect latency or streaming
- Puts observability in the first release (logs, traces, metrics tied to failure modes), and delays the orchestration framework or agents

A review then changed the skill, and the table above comes from the run after that change.

## Scenario 2, new after the change

> Our LLM app has used one hosted model for six months. Last week the quality dropped without any deploy on our side, and a provider outage took us down for two hours. We only store the final answers. What do we change in the architecture, and in what order?

| Criterion | Without the skill | With the skill |
|---|---|---|
| Says that the provider can change the model behind the same name, and pins the version or detects drift with a scheduled eval set | met | met |
| Adds a fallback model or provider through one gateway module, with timeouts or retry limits | met | met |
| Logs prompts, settings, model version, intermediate steps and a request or trace ID, not only final answers | met | met |
| Orders the changes and gives a reason for the order | met | met |
| Checks other causes of the drop: changed prompts or templates, changed user inputs or data | partly | met |

Score: 4.5 of 5 without the skill, 5 of 5 with the skill.

## Method and limits

- All runs used a small model (Claude Haiku), one run for each answer. A separate agent of the same model graded both answers without knowing which one used the skill.
- The skill writers did not see the scenarios or the criteria. The review that changed the first version did use the failed criteria, so scenario 1 is not an independent test of the final version. Scenario 2 is.
- The grader scored each baseline answer twice, and the two scores can differ. Read a difference of 0.5 to 1 point as noise.
