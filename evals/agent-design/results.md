# agent-design evaluation

## Scenario 1

> Our operations agent has 30 tools. A typical task takes 12 steps and each step works about 95% of the time. The full task fails about half of the time. Should we move to a multi-agent system?

| Criterion | Without the skill | With the skill |
|---|---|---|
| Computes the compound success: 0.95^12 is about 54%, and links it to the observed failure rate | met | met |
| Separates planning from execution and validates the plan before it runs | not met | met |
| Classifies failures from traces (invalid tool, wrong parameters, goal not met, tool error) and measures each class | not met | met |
| Reduces or reviews the tool set, for example with ablation or usage counts | met | met |
| Does not adopt multi-agent by default: states its cost or added failure points, and requires approval for write actions | partly | met |

Score: 2.5 of 5 without the skill, 5 of 5 with the skill.

### First version of the skill

The first version scored 4.5 of 5, against 3 of 5 for the same baseline answer in that grading round.
It did not fully meet these criteria:

- Classifies failures from traces (invalid tool, wrong parameters, goal not met, tool error) and measures each class

A review then changed the skill, and the table above comes from the run after that change.

## Method and limits

- All runs used a small model (Claude Haiku), one run for each answer. A separate agent of the same model graded both answers without knowing which one used the skill.
- The skill writers did not see the scenarios or the criteria. The review that changed the first version did use the failed criteria, so scenario 1 is not an independent test of the final version.
- The grader scored each baseline answer twice, and the two scores can differ. Read a difference of 0.5 to 1 point as noise.
