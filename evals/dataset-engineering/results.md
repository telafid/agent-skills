# dataset-engineering evaluation

## Scenario 1

> We generated 5,000 instruction examples with a commercial LLM from 50 seed examples. We plan to generate 50,000 more, take a random 10% as the test set and finetune an open model. How should we prepare the data?

| Criterion | Without the skill | With the skill |
|---|---|---|
| Questions the 50,000 more: quality and coverage before quantity, and trains on growing subsets to see if more data helps | partly | met |
| Finds near-duplicates and removes them before the split, or splits by seed, because examples from one seed leak into the test set | met | met |
| Verifies the synthetic outputs with checks, a judge or people, and reads samples by hand | met | met |
| Checks the provider terms and license for training on the outputs | met | met |
| Uses the correct chat template of the target model, and tests on real, not only synthetic, examples | partly | met |

Score: 4 of 5 without the skill, 5 of 5 with the skill.

### First version of the skill

The first version scored 5 of 5, against 4 of 5 for the same baseline answer in that grading round.

## Method and limits

- All runs used a small model (Claude Haiku), one run for each answer. A separate agent of the same model graded both answers without knowing which one used the skill.
- The skill writers did not see the scenarios or the criteria. The review that changed the first version did use the failed criteria, so scenario 1 is not an independent test of the final version.
- The grader scored each baseline answer twice, and the two scores can differ. Read a difference of 0.5 to 1 point as noise.
