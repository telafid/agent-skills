# model-selection evaluation

## Scenario 1

> We are a health startup in the EU. We must summarize 2 million patient notes a month, about 3,000 tokens each. On a public leaderboard model A scores 88.1 and model B scores 86.9 on MMLU, so we plan to use model A through its API. Is that the right choice? How should we decide?

| Criterion | Without the skill | With the skill |
|---|---|---|
| Separates hard constraints (privacy, residency, license) from soft attributes that the team can improve, and filters by the hard ones first | partly | met |
| Says that a 1.2 point MMLU gap does not predict note summarization quality, and asks for a private evaluation on own data | met | met |
| Mentions benchmark contamination or saturation as a reason to distrust public scores | met | met |
| Compares a commercial API with self-hosting on several axes, and works out the token volume (about 6 billion input tokens a month) or a cost from it | partly | met |
| Checks the license or terms of the model, including commercial use or use of outputs and data, and plans monitoring after the choice | partly | met |

Score: 3.5 of 5 without the skill, 5 of 5 with the skill.

### First version of the skill

The first version scored 4.5 of 5, against 4 of 5 for the same baseline answer in that grading round.
It did not fully meet these criteria:

- Separates hard constraints (privacy, residency, license) from soft attributes that the team can improve, and filters by the hard ones first

A review then changed the skill, and the table above comes from the run after that change.

## Method and limits

- All runs used a small model (Claude Haiku), one run for each answer. A separate agent of the same model graded both answers without knowing which one used the skill.
- The skill writers did not see the scenarios or the criteria. The review that changed the first version did use the failed criteria, so scenario 1 is not an independent test of the final version.
- The grader scored each baseline answer twice, and the two scores can differ. Read a difference of 0.5 to 1 point as noise.
