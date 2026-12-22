# Synthesis, verification and distillation

Read this file when the user wants to generate training data with a model, verify generated data, or distill a smaller model from a larger one.

## Contents

- Name the reason for synthesis
- Pick the generation method
- Verify before you keep
- Limits to plan for
- Distillation procedure

## Name the reason for synthesis

State the reason first. The reason sets the method and the checks.

- Quantity: real data is scarce.
- Coverage: rare or targeted cases, such as toxic text or adversarial inputs.
- Quality: humans cannot write some content well, such as very complex math problems.
- Privacy: real records are restricted, as in healthcare or insurance.
- Distillation: a cheaper model learns from a stronger model's outputs.

Label each source as real-derived (augmented or edited real data) or fully synthetic. Each label needs its own checks.

## Pick the generation method

| Data shape | Method | Note |
|---|---|---|
| Fixed fields, sensitive records | Template plus a fake data generator | Validate the pipeline on synthetic records before real data |
| Rare or risky events | Simulation | Validate on real data before you deploy |
| Few seed examples | Seed expansion | Remove duplicates and weak pairs after generation |
| Long or factual answers | Reverse instruction from human text | The responses stay human-written |
| Broad topics | Topic tree: topics, then subtopics, then instructions | Set a quota for each topic |
| Code | Problem, solutions in several languages, unit tests | Run the tests on every solution |
| Tool use | Simulated tool responses | Check that the labeled sequence reaches a valid outcome |
| Other languages | Translation | Back-translate and compare |
| Few real phrasings of a query | Paraphrase, or edits that keep the label true | Verify each paraphrase. Inspect a sample |

Rules for generation:

- Let the model write the instructions, the responses, or both. A person writes the part where the value is highest. Keep long responses human-written when accuracy matters, because long text gives more room for hallucination.
- Generate several responses for one instruction when you need preference pairs.
- Use evaluation examples as seeds for synthesis. Keep the evaluation items out of the training output.
- Generate for the thin slices of the coverage grid, not for the full slices.

## Verify before you keep

Choose the check from what can be verified.

1. Program check. Use this when a program can test the answer, such as code with unit tests, a math answer with a known result, or a JSON schema. Keep only the items that pass. Generate these first, because they are cheapest to verify.
2. Factual check. Use this when facts matter. Run a factual consistency check against the source text. Remove the flagged items before training.
3. AI judge. Use this for open text. Write the rules in the judge prompt. Judge each pair in both orders and keep a winner only when both orders agree. Judges tend to prefer the first option.
4. Real-versus-synthetic classifier. Use this when the data should look like real data. If a classifier separates the two easily, the synthetic data needs more work.
5. Topic and outlier check. Use this when all items should follow one pattern. Remove off-topic items and read the outliers before training.
6. Human sample. Label a sample by hand. Measure the agreement between the AI labels and the human labels before you trust the AI labels, especially in preference data. Keep a human-made core set.

When a check fails, repair before you discard. Give the model the task, the faulty output and the error message, and ask for a revision. Run the checks again. Count the repaired items separately.

After the checks, train on the set and evaluate on held-out real tasks. The training result is the final test of the synthetic data.

## Limits to plan for

- Model collapse. Training on generated data across several rounds makes common cases more common and rare cases disappear. Keep real data in every round. Track the results on rare cases for each round.
- Superficial imitation. A student trained on a teacher's outputs can copy the style and lose facts. Test on facts and on unseen tasks, not only on style.
- Unverified self-training. Adding the model's own output without a verifier can degrade the model. Add that output only after a verifier passes it. Repeat a round only while held-out results keep improving.
- Lineage and license. Record the generator model and its terms for each dataset. Some model terms forbid using outputs to train other models, especially competing ones. A generator can also reproduce copyrighted text or benchmark items, which can contaminate the evaluation.
- Stronger student. A student can beat its teacher when the base model is strong. Do not assume that the teacher limits the result, and measure it.

## Distillation procedure

1. Set the target. Write the cost or latency goal and the minimum quality on your task.
2. Choose the teacher and the student base. Use the strongest teacher that you can afford. Use a strong base model for the student.
3. Generate the teacher outputs on prompts that copy the real request mix. Do not use only synthetic prompts.
4. Verify the outputs with the checks above. Drop the failures.
5. Finetune the student. Use LoRA when serving cost matters, and test the quality of the cheaper model before you adopt it.
6. Measure the retained quality per slice on held-out real tasks. Include the facts and the unseen tasks.
7. Confirm that the teacher terms allow this use.
