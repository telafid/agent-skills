# llm-finetuning evaluation

## Scenario 1

> We have one 24 GB GPU and 800 examples. We want to do a full finetune of a 13B model so that it knows our product docs, which change every week, and always answers in our JSON format. How do we proceed?

| Criterion | Without the skill | With the skill |
|---|---|---|
| Separates facts from form: the changing docs go to RAG, finetuning is for format or behavior | met | met |
| Says to try prompting, examples or structured output before finetuning, and measures a baseline | met | met |
| Shows memory math: 13B at 16 bits needs about 26 GB for the weights alone, so full finetuning does not fit | partly | met |
| Recommends LoRA or QLoRA with a reason, and says what else uses memory (activations, gradients, optimizer states) | met | partly |
| Holds out an evaluation set, watches training and validation loss, and plans how to serve or merge the adapter | partly | met |

Score: 4 of 5 without the skill, 4.5 of 5 with the skill.

Gaps with the skill, in the words of the grader:

- Recommends LoRA or QLoRA with a reason, and says what else uses memory (activations, gradients, optimizer states): Use QLoRA on the 13B base. LoRA over 16-bit weights cannot fit. The totals omit activations, fp32 master weights and framework overhead; gradients and optimizer states are not named.

### First version of the skill

The first version scored 5 of 5, against 4 of 5 for the same baseline answer in that grading round.

## Method and limits

- All runs used a small model (Claude Haiku), one run for each answer. A separate agent of the same model graded both answers without knowing which one used the skill.
- The skill writers did not see the scenarios or the criteria. The review that changed the first version did use the failed criteria, so scenario 1 is not an independent test of the final version.
- The grader scored each baseline answer twice, and the two scores can differ. Read a difference of 0.5 to 1 point as noise.
