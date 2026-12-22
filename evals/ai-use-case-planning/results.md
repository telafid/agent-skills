# ai-use-case-planning evaluation

## Scenario 1

> Our support team handles 40,000 tickets a month. The CEO wants an AI chatbot that fully automates support in 8 weeks. A weekend demo with an LLM API already resolves 75% of our test questions. Write the plan to launch.

| Criterion | Without the skill | With the skill |
|---|---|---|
| Questions the need: states the business reason and compares AI with a simpler or non-AI option such as better help-center search | not met | met |
| Stages the automation: humans use or approve the drafts first, direct customer replies come later for low-risk ticket types | met | met |
| Sets measurable launch thresholds before the build, and covers quality plus latency or cost, not only automation rate | met | met |
| Says that the step from a 75% demo to a dependable product takes much more work than the demo, and adjusts the 8 week promise | partly | met |
| Plans maintenance: model or provider changes, inference cost, regulation or ongoing evaluation after launch | met | met |

Score: 3.5 of 5 without the skill, 5 of 5 with the skill.

### First version of the skill

The first version scored 4 of 5, against 3.5 of 5 for the same baseline answer in that grading round.
It did not fully meet these criteria:

- Questions the need: states the business reason and compares AI with a simpler or non-AI option such as better help-center search
- Sets measurable launch thresholds before the build, and covers quality plus latency or cost, not only automation rate

A review then changed the skill, and the table above comes from the run after that change.

## Scenario 2, new after the change

> A competitor launched an 'AI assistant' in its accounting software. Our board wants one next quarter. We have an API budget and two engineers. What should we do?

| Criterion | Without the skill | With the skill |
|---|---|---|
| Does not accept the competitor launch as proof of value, and names a concrete user problem or asks for it | partly | met |
| Judges whether AI is critical or complementary to the product, or what users lose without it | not met | met |
| Compares with a simpler option or with buying an existing service | not met | met |
| Limits the risk: internal use, human check or a narrow task first, because errors in accounting cost a lot | met | met |
| Sets a measurable gate and a decision to stop, and plans cost or maintenance after launch | met | met |

Score: 2.5 of 5 without the skill, 5 of 5 with the skill.

## Method and limits

- All runs used a small model (Claude Haiku), one run for each answer. A separate agent of the same model graded both answers without knowing which one used the skill.
- The skill writers did not see the scenarios or the criteria. The review that changed the first version did use the failed criteria, so scenario 1 is not an independent test of the final version. Scenario 2 is.
- The grader scored each baseline answer twice, and the two scores can differ. Read a difference of 0.5 to 1 point as noise.
