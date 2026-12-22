# user-feedback-design evaluation

## Scenario 1

> Our AI writing assistant shows thumbs up and thumbs down on every response. 0.6% of the responses get a vote and 92% of the votes are positive. We want to finetune the next model on this feedback. Good idea?

| Criterion | Without the skill | With the skill |
|---|---|---|
| Names the bias in the votes: few and self-selected users, or leniency, so 92% does not measure quality | met | met |
| Uses implicit signals: edits, regenerate, copy, early stop, rephrase or abandonment | met | met |
| Warns about training directly on the votes: a feedback loop or a model that learns to please users | met | met |
| Notes that a signal can be ambiguous, and checks signals against labeled samples or context | met | met |
| Changes the collection: asks at useful moments, low friction, tells users how the data is used and stores the context with consent | partly | partly |

Score: 4.5 of 5 without the skill, 4.5 of 5 with the skill.

Gaps with the skill, in the words of the grader:

- Changes the collection: asks at useful moments, low friction, tells users how the data is used and stores the context with consent: "After a thumbs down, show a short reason list and an optional comment. Keep one control per output." covers timing and friction; no statement that users are told how their data is used.

### First version of the skill

The first version scored 4.5 of 5, against 4 of 5 for the same baseline answer in that grading round.
It did not fully meet these criteria:

- Changes the collection: asks at useful moments, low friction, tells users how the data is used and stores the context with consent

A review then changed the skill, and the table above comes from the run after that change.

## Method and limits

- All runs used a small model (Claude Haiku), one run for each answer. A separate agent of the same model graded both answers without knowing which one used the skill.
- The skill writers did not see the scenarios or the criteria. The review that changed the first version did use the failed criteria, so scenario 1 is not an independent test of the final version.
- The grader scored each baseline answer twice, and the two scores can differ. Read a difference of 0.5 to 1 point as noise.
