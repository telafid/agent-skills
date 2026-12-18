# Model judge guide

A model judge is a grader. Treat it like any other measurement instrument. Calibrate it before you trust it, and check it again when you change the judge model or the prompt.

## Write the rubric

- Grade one property per judge call. Examples are faithfulness, completeness and tone. A single overall score mixes them.
- Prefer a binary or three-level scale with a written definition for each level. Long numeric scales give unstable grades.
- Give the judge what a human grader gets: the input, the output, the reference answer or the source when it exists, and the guidelines.
- Ask for a short reason before the grade. Store the reason for error analysis.
- For faithfulness, ask the judge to list the claims and mark each claim as supported or not supported by the source.

## Choose pointwise or pairwise

- Pointwise grades one output against the rubric. Use it for pass and fail properties and for tracking over time.
- Pairwise compares two outputs for the same input. Use it to choose between two systems when quality is subjective.
- In pairwise mode, run each pair two times with the positions swapped. Count a result only when both orders agree, or count it as a tie.

## Calibrate against people

1. Take 50 to 100 items that cover the slices and the hard cases.
2. Get human labels with the same rubric. Use two labelers on part of them to measure human agreement.
3. Run the judge on the same items.
4. Compute agreement between judge and people (Cohen's kappa, or precision and recall of the judge's fail grade).
5. Read every disagreement. Fix the rubric or the prompt. Repeat on new items, not on the same items.
6. Record the final agreement in the eval plan. A judge that agrees with people less than people agree with each other is the limit of what you can claim.

## Known biases to control

| Bias | Control |
|---|---|
| Position bias in pairwise mode | Swap positions and require agreement |
| Length bias, longer answers score higher | Put a length rule in the rubric. Check the score against output length |
| Self-preference, a judge prefers outputs of its own model family | Use a judge from another family, or calibrate on items from both systems |
| Style over substance | Separate the correctness rubric from the style rubric |
| Drift when the provider updates the judge | Pin the judge version. Re-run the calibration set after a change |

## Cost

- Use the judge only where a programmatic check cannot work.
- Cache judge results by the hash of the input, the output, the rubric and the judge version.
