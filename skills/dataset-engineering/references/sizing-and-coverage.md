# Sizing and coverage

Read this file when the user asks how many examples they need, whether to label more data, or how to check that the data covers the task.

## Contents

- Size unit by training phase
- Pilot and scaling curve
- Budget cap
- Method and data size
- Task diversity
- Coverage grid
- Mix of sources and tasks

## Size unit by training phase

| Phase | Unit | Convert before you compare |
|---|---|---|
| Pre-training | tokens | examples = tokens / tokens per example |
| Supervised finetuning | examples (pairs) | none |
| Preference finetuning | pairs or triples | none |

Example: at 2,000 tokens per example, 16 trillion tokens is 8 billion examples. Convert both sides to the same unit before you compare a pre-training set with a finetuning set.

## Pilot and scaling curve

1. Write 50 to 100 well-made examples. Finetune on them and read the loss and the outputs. Check the learning rate, the prompts and the labels before you scale.
2. If the pilot shows no gain, do not expect more data to fix it. Fix the spec, the labels or the prompts first.
3. Train with the same settings on 25%, 50% and 100% of the data. Score each run on the same held-out set.
4. Compare the two gains: score at 50% minus score at 25%, and score at 100% minus score at 50%.
5. Decide:
   - A gain that stays large per doubling: label more. Estimate the labeling cost of one more doubling first.
   - A gain that shrinks to a small step: stop labeling the same task. Add task types (see below) or improve the labels.

Returns diminish. In one illustration, the first 1,000 examples add 10 accuracy points and the next 1,000 add 5. Use the slope of your own curve, not this example.

## Budget cap

Compute the cap before collection starts:

    max examples = annotation budget / cost per example

Example: a budget of $10,000 at $2 per example gives at most 5,000 examples.

- Put review and re-annotation rounds into the cost per example. Real projects re-label after each guideline change.
- Data spend reduces the compute budget. Check that the training run for the capped size still fits.

## Method and data size

Choose the method first. The method sets the data need.

| Method | Typical data need | Notes |
|---|---|---|
| LoRA or other PEFT | a few hundred to a few thousand examples | Default when labeled data is small |
| Full finetuning | tens of thousands to millions of pairs | Needs a full model copy for each variant |
| Training from scratch | Millions of examples or more. Pre-training counts in tokens. | Compare it with finetuning before you commit, and only at large scale |

- A simple task, such as classifying reviews, needs far fewer examples than a complex task, such as question answering over financial filings.
- A base model closer to the target needs fewer examples. With little data, use PEFT on the strongest base model you can run.

## Task diversity

Count the task types, not only the examples. A 2022 study found that gains rose as the number of finetuning tasks grew from 9 to 282, stayed positive up to 1,836 tasks, and flattened after 282.

- Add new task types and new output formats, such as JSON, yes or no, short labels and long answers.
- Adding more examples of one task rarely fixes a task gap.
- List the diversity axes that fit the app before you collect. Examples:
  - A translation tool needs variety in topic, length and style, not in language pairs.
  - A global chatbot needs language and cultural variety.
  - A general assistant needs wide topics and speaking styles.

## Coverage grid

Build a grid of the task type against the output format or topic, and fill each cell with the count from the data.

| Task \ Output | Free text | JSON | Yes or no |
|---|---|---|---|
| Summarize | 420 | 0 | 0 |
| Extract fields | 30 | 310 | 12 |
| Classify | 0 | 85 | 240 |

Mark the empty and thin cells. Collect or generate data for those cells before you add more data to full cells.

## Mix of sources and tasks

- Start with the mix of real usage. Copy the mix of real requests unless you have a reason to change it.
- Run small pilot mixes to test a different mix. Compare each pilot with the baseline on the same held-out set.
- Adding a new subset can lower quality. Test each added subset against the baseline before you keep it.
- Record the count on each axis for every dataset version, so that you can compare the mixes across rounds.
