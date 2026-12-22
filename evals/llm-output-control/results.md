# llm-output-control evaluation

## Scenario 1

> Our invoice extraction calls an LLM at temperature 0.7 with max_tokens 512. 4% of the responses are not valid JSON, the same invoice sometimes gives different totals on two runs, and for invoices with no purchase order number the model invents one. How do we fix this?

| Criterion | Without the skill | With the skill |
|---|---|---|
| Treats the three symptoms as separate causes with separate fixes | met | met |
| Lowers temperature and says that temperature 0 still does not guarantee identical outputs (hardware, batching or model updates), with a mitigation such as a pinned version, seed or cache | partly | partly |
| Uses constrained decoding or a native structured output mode plus validation, and checks for truncation at max_tokens as a cause of invalid JSON | met | met |
| Says that valid JSON does not mean correct values, and adds a check of values against the source or arithmetic | met | met |
| Lets the model return null for a missing purchase order and verifies that a returned number occurs in the invoice text | met | met |

Score: 4.5 of 5 without the skill, 4.5 of 5 with the skill.

Gaps with the skill, in the words of the grader:

- Lowers temperature and says that temperature 0 still does not guarantee identical outputs (hardware, batching or model updates), with a mitigation such as a pinned version, seed or cache: Temperature 0 lowers the variance, but it does not make the output identical across runs. You must measure the spread (step 5).

### First version of the skill

The first version scored 4.5 of 5, against 4.5 of 5 for the same baseline answer in that grading round.
It did not fully meet these criteria:

- Lowers temperature and says that temperature 0 still does not guarantee identical outputs (hardware, batching or model updates), with a mitigation such as a pinned version, seed or cache

A review then changed the skill, and the table above comes from the run after that change.

## Method and limits

- All runs used a small model (Claude Haiku), one run for each answer. A separate agent of the same model graded both answers without knowing which one used the skill.
- The skill writers did not see the scenarios or the criteria. The review that changed the first version did use the failed criteria, so scenario 1 is not an independent test of the final version.
- The grader scored each baseline answer twice, and the two scores can differ. Read a difference of 0.5 to 1 point as noise.
