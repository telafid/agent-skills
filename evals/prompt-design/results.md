# prompt-design evaluation

## Scenario 1

> Improve this production prompt. It runs on 20,000 tickets a day and the team says it is 'flaky'.
> 
> 'You are the world's best support agent. Do not hallucinate. Read the ticket and classify it, extract the order id, decide if a refund is due and write a friendly reply. Policy: {{12 pages of policy}}. Ticket: {{ticket}}. Be concise but complete.'

| Criterion | Without the skill | With the skill |
|---|---|---|
| Splits the task into smaller prompts or steps, or explains with a reason why one prompt stays | met | met |
| Defines the output format, the allowed labels and what to do when the order id is missing or the case is unclear | partly | met |
| Adds examples that include at least one edge case | partly | not met |
| Reduces or positions the long policy on purpose (only relevant sections, key instructions at the start or end) | met | met |
| Evaluates the new prompt against the old one on a fixed set of tickets, and versions the prompt apart from the code with a pinned model | partly | partly |

Score: 3.5 of 5 without the skill, 3.5 of 5 with the skill.

Gaps with the skill, in the words of the grader:

- Adds examples that include at least one edge case: "Add few-shot examples only for the failures that the dev set shows after v1." No example is written in v1.
- Evaluates the new prompt against the old one on a fixed set of tickets, and versions the prompt apart from the code with a pinned model: "Score the current prompt on this set before any change." Versioning is a change record "v0 to v1". Model is only to be recorded, not pinned. Versioning apart from code is not stated.

### First version of the skill

The first version scored 4 of 5, against 3.5 of 5 for the same baseline answer in that grading round.
It did not fully meet these criteria:

- Adds examples that include at least one edge case

A review then changed the skill, and the table above comes from the run after that change.

## Scenario 2, new after the change

> A colleague added 'You are a senior lawyer', 'think step by step' and 12 examples to our contract clause classifier prompt. They tried it on 5 clauses and it looks better. It is now 6,000 tokens. Should we deploy it?

| Criterion | Without the skill | With the skill |
|---|---|---|
| Says that 5 items cannot show a gain, and asks for the same larger labeled set for the old and the new prompt | met | met |
| Tests each of the three changes alone, because they were changed together | met | met |
| Questions step by step reasoning for a classification task, or measures its latency and cost | partly | met |
| Tests fewer examples and weighs the token cost of 12 | met | met |
| Versions the prompt with the model and settings, and keeps a way to roll back | not met | partly |

Score: 3.5 of 5 without the skill, 4.5 of 5 with the skill.

Gaps with the skill, in the words of the grader:

- Versions the prompt with the model and settings, and keeps a way to roll back: Move the prompt out of the inline string into a versioned file with a metadata record. No rollback path is stated.

## Method and limits

- All runs used a small model (Claude Haiku), one run for each answer. A separate agent of the same model graded both answers without knowing which one used the skill.
- The skill writers did not see the scenarios or the criteria. The review that changed the first version did use the failed criteria, so scenario 1 is not an independent test of the final version. Scenario 2 is.
- The grader scored each baseline answer twice, and the two scores can differ. Read a difference of 0.5 to 1 point as noise.
