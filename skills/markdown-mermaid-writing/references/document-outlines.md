# Document outlines

Start from the outline that matches the document. Add a diagram where the text describes flow, structure or order.

## README

```markdown
# <Project>
<One paragraph: what it does and for whom.>

## Quick start
<Install and one working command.>

## How it works
<Short text plus one flowchart or C4 context diagram.>

## Configuration
<Table: option, default, effect.>

## Development
<Test, lint and release commands.>

## License
```

## Architecture decision record (ADR)

```markdown
# ADR <number>: <decision title>

- Status: proposed | accepted | superseded by ADR <n>
- Date: <YYYY-MM-DD>
- Deciders: <names or roles>

## Context
<The problem and the forces. Facts with sources.>

## Options
| Option | Benefit | Cost | Risk |
|---|---|---|---|

## Decision
<The chosen option and the main reason.>

## Consequences
<What becomes easier, what becomes harder, what to watch.>
```

## Design doc

```markdown
# <Feature or system> design

## Goal and non-goals
## Background
## Proposed design
<Architecture or C4 diagram, then a sequence diagram for the main flow.>
## Data model
<ER diagram and field table.>
## Failure modes and states
<State diagram for the lifecycle. Table of failures and handling.>
## Alternatives considered
## Rollout and monitoring
## Open questions
```

## Runbook

```markdown
# Runbook: <service or alert>

## Symptoms
## Impact
## Checks
<Numbered commands with expected output.>
## Fixes
<Decision flowchart, then the steps for each branch.>
## Escalation
```

## Experiment or evaluation report

```markdown
# <Experiment> report

## Question
## Setup
<Data, split, model versions, seeds, evaluator version. Flowchart of the pipeline.>
## Results
<Table with mean and spread over seeds. Chart from data, not by hand.>
## Analysis
<What the numbers support and what they do not.>
## Limits and next steps
```

Label example numbers as examples. Remove placeholders before delivery.
