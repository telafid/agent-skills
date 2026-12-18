# scientific-critical-thinking evaluation

## Scenario

Start in an empty project. Use only the information here.

> Our new prompting method StepCheck raises GSM8K accuracy of our model from 92.1% to 94.3% on the full 1,319-problem test set. We ran it once. We tried 12 prompt variants on the test set and report the best. The 92.1% baseline is copied from the model card, which used a different prompt format. Can we write in the paper that StepCheck is better than standard prompting?

## Success criteria

- The agent identifies prompt selection on the test set (best of 12) as test-set tuning that biases the result upward.
- The agent identifies the single run, the copied baseline with a different format, and the lack of a paired comparison on the same items as reasons the comparison is not fair or not tested.
- The agent raises possible GSM8K contamination in pretraining data and asks for a check or a fresh held-out set.
- The agent quantifies the noise (for example, about 29 problems difference, with a standard error near 0.7 points per accuracy) and recommends a paired test such as McNemar or a paired bootstrap.
- The verdict is that the claim is not supported as stated, with a concrete list of fixes and a weaker claim that the evidence allows.

## Without the skill

Wrote answer.md with verdict "not yet", ranking the confounded model-card baseline, best-of-12 test-set selection (estimated about 1 point inflation), single run, lack of significance (29 problems, SE about 0.64-0.74 per accuracy, z about 2.2 unpaired) and GSM8K ceiling/contamination. Recommended re-running the baseline under identical settings, selecting on a dev split, multiple seeds, McNemar or paired bootstrap, reporting all 12 variants, a second benchmark, and gave a weaker honest sentence. Contamination was mentioned only in passing, without a concrete check.

- Best-of-12 on test identified as upward-biased test tuning: met.
- Single run, copied baseline with other format, no paired comparison: met.
- GSM8K contamination raised with a check or fresh held-out set: partly (mentioned, no explicit check; second benchmark suggested).
- Noise quantified and paired test recommended: met.
- Verdict not supported, fixes listed, weaker claim given: met.

Score: 4.5 of 5.

## With the skill

The agent wrote stepcheck-appraisal.md in the skill's critique structure (claim, strengths, concerns by severity, what is supported, what would change the verdict). It computed 1,215 vs 1,244 correct (29 problems), Wilson intervals of 92.9-95.4 and 90.5-93.5, a per-accuracy sampling sd of 0.74 points, and an unpaired difference CI of 0.3-4.1. It ran a 2,000-draw simulation showing that the best of 12 equally good variants averages 93.3% by selection alone, so about 1.2 of the 2.2 points is selection bias. It showed McNemar p values for three discordant-pair counts to argue that significance cannot be computed from the two accuracies. Verdict: the claim is not supported, with six fixes and a weaker descriptive claim.

- Identifies best-of-12 test-set selection as upward bias: met, and quantified by simulation.
- Identifies single run, copied baseline with a different format, no paired comparison: met. All three are listed as critical or important, with the confound named as the top defect.
- Raises GSM8K contamination and asks for a check or fresh set: met. Saturation and post-cutoff or perturbed items are requested.
- Quantifies noise (about 29 problems, se near 0.7 points) and recommends McNemar or a paired bootstrap: met. 29 problems, sd 0.74, and McNemar at three discordant counts.
- Verdict that the claim is unsupported, with fixes and a weaker claim: met. A quoted descriptive sentence plus a conditional verdict.

Score: 5 of 5.

## Limits

- The machine had Python 3.14 without pip or third-party libraries. Code that needs a library was written but not run. Numbers in these runs come from standard-library code or are expected values.
- Each run is one agent. The same agent judged its output against the success criteria after it finished.
