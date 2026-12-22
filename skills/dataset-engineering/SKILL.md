---
name: dataset-engineering
description: Build a dataset for finetuning or evaluation. Covers record formats by training type, quality, coverage and quantity scoring, pilot and scaling curves, budget caps, annotation guidelines, verified synthetic data, distillation, chat templates, and exact and near-duplicate removal with a bundled script that also checks train and test overlap. Use when the user types dataset, training data, finetuning data, instruction data, preference data, synthetic data, labeling, annotation guidelines, deduplicate, near duplicates, data leakage, how many examples or distill. Not for tabular exploratory data analysis, which is exploratory-data-analysis, and not for eval design, which is eval-design.
---

# Build a dataset that teaches one behavior

Decide the behavior first, then the records that show it, then score the plan on quality, coverage and quantity before you collect or generate data. Write the result as a dataset card (step 7).

## 1. Fix the training type and the record format

- Read the training method from the user's plan. Pick the record shape from it:
  - Pre-training: sequences of text. Count in tokens.
  - Supervised finetuning: (instruction, response) pairs. Count in examples.
  - Preference finetuning: (instruction, chosen, rejected) triples.
  - Reward model: preference triples, or ((instruction, response), score) records.
- Convert token counts to example counts before you compare sizes.
- Choose single-turn or multi-turn data from the app design. Multi-turn data needs scenarios that you write on purpose, and it costs more.
- If the model must show its reasoning, budget extra annotation time. Step-by-step answers are rare and slow to write.
- If the plan has no training method yet, do step 2 first.

Output: the record format and its fields.

## 2. Write the behaviors and the annotation spec

- List each behavior the model must show. For each one, write one example that shows it and one near miss that must fail.
- Write the required properties of each output: format, length, factual or creative, and any score with its justification field.
- Write the guideline with hard cases. Include a rule for border cases, such as where a score of 3 ends and a score of 4 begins.
- Test the guideline before labeling. Have two or more annotators label a shared sample. Measure agreement, for example with Cohen's kappa for two annotators. Fix the guideline where they disagree, then label the rest.
- Use one guideline for training and evaluation data when possible.

Output: the annotation spec and the agreement score.

## 3. Score the plan on quality, coverage and quantity

Score each planned source on all three before you collect. Read [sizing and coverage](references/sizing-and-coverage.md) for the pilot curve, the budget formula and the coverage grid.

- Quality: score six properties for each source: relevant, aligned with the task, consistent across annotators, correctly formatted, sufficiently unique and compliant with policy.
- Coverage: list the diversity axes that fit the app, such as task type, topic, length, style, language and output format. Fill the grid with counts and mark the empty cells.
- Quality and diversity are both required. A clean set with low diversity and a varied set with low quality both score lower than a set with both.
- Quantity: run a pilot of 50 to 100 examples. Train on 25%, 50% and 100% of the data, then decide from the slope of the gains.
- Budget: cap the size before collection starts. Divide the annotation budget by the cost per example, and count review rounds in that cost.

Output: one score per criterion for each source, and the size cap.

## 4. Collect or generate, and verify

Choose each source by cost, privacy limits and the gaps in the grid.

1. Use application data first if the privacy rules allow it. It matches the real distribution.
2. Search for existing datasets next. Record the license and origin of each subset. One dataset can mix sources with different licenses.
3. Annotate by hand for the behaviors that the model must learn.
4. Generate synthetic data for thin grid cells only. Read [synthesis and verification](references/synthesis-and-verification.md) before any generation.
5. When target labels are scarce, test whether related or synthetic data gives a head start. Keep that extra stage only if it beats a direct run on the target data.

Label each source as real-derived or fully synthetic. Keep the generator name and version for each synthetic item.

Output: a source table with the label, license and count of each source.

## 5. Process cheap-first, then deduplicate

Read [processing and deduplication](references/processing-and-deduplication.md) for the duplicate definition, the filters, the script output and the chat format.

1. Keep the raw file. Write each step to a new file.
2. Normalize the format: strip markup, fix white space and casing, check column types.
3. Apply the policy filter: remove personal data, prohibited content and banned fields.
4. Apply the heuristic filters for empty, very short and very long records. Time each step on a sample. Run the faster step first.
5. Remove exact and near duplicates. From the skill folder, run the script with the full paths of your files:

   `python3 scripts/near_duplicates.py train.jsonl --field prompt --field response --out train_dedup.jsonl`

6. Keep the default `--threshold` and `--shingle` values. Change one only after you read sample pairs that the default gets wrong.
7. Apply the target model's chat template to every record. Print three formatted records and read them.

Output: the output file of each step and the script output for the dedup step.

## 6. Inspect the data by hand

- Read 15 minutes of samples from each source. Automated checks miss problems that a person sees at once.
- Look for one query with several answers and one answer with several queries.
- Check the topic, language and length distributions by source, time and annotator. Flag an annotator whose score distribution differs from the group.
- If the model shows an unwanted pattern, search the data for it, delete those examples, and add counterexamples that show the wanted behavior.
- Resolve every conflicting label before training. Remove an item whose conflict stays unresolved.

Output: one note per source with the problems found and the fix.

## 7. Split, check leakage and report

Split after deduplication. Keep all items from one seed, document or user on one side of the split, because rewrites of one seed can pass the near-duplicate check. Build the test set from real examples when the training data is synthetic.

Then run the script on the training file with the test file as `--against`. It drops each training record that matches the test set and writes the final training file:

`python3 scripts/near_duplicates.py train_dedup.jsonl --field prompt --field response --against test.jsonl --drop-overlap --out train_final.jsonl`

Report the dataset card:

```
Dataset: {name}, version {version}
Training type and record format: {type}, {fields}
Counts: raw {n}, after filters {n}, after dedup {n}, train {n}, test {n}
Quality: six properties scored per source, weak points
Coverage grid: axes, empty cells, cells added
Quantity: pilot result, curve slope, budget cap, chosen size
Sources and licenses: {one line per source}
Duplicates: exact groups {n}, near pairs {n}, leaked test items {n}
Known gaps and next step
```

## Traps

- Wrong: copy the data size of another team or a public model. Right: run a pilot, then set the size from your own scaling curve.
- Wrong: add more examples of the same task to fix a plateau. Right: add task types and output formats, then test each added subset against the baseline.
- Wrong: deduplicate after the split, or check overlap with exact matches only. Right: deduplicate before the split, then run `--against` to catch near copies in the test set.
- Wrong: run the near-duplicate script on code. Right: the script maps punctuation to spaces, so different code can match. Hash the raw text of code files, for example with SHA-256, to find identical files.
- Wrong: keep generated data because it reads well. Right: check it with a program, a factual check or a judge that runs in both orders. Repair a failed item once, keep the passing items, and keep real data in every round.
- Wrong: skip the guideline and let the model write the labels. Right: write the guideline, have two annotators label a shared sample, and measure agreement before you label at scale.

## Output

Return the dataset card from step 7. Then give one line on the next action, such as "pilot run on 100 examples" or "label 300 items in the thin cells". Attach the output file paths and the script output that the counts come from.

## Related skills

- `exploratory-data-analysis`: tabular EDA and profiling of data files.
- `eval-design`: eval sets, metrics, graders and their sample sizes.
- `llm-finetuning`: the training run that uses this dataset.
- `rag-design`: retrieval corpora and their chunking.
- `statistical-power`: the sample size of a test set.
