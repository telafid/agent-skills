# arbor evaluation

## Scenario

Start in a new git repository. Create `messages.csv` with 300 synthetic labeled messages (columns `text`, `is_spam`, about 30% spam) from a fixed random seed, and `filter.py`, a keyword spam filter with 10 keywords and a score threshold that prints its accuracy on a CSV file. Use only these files. No network and no model API.

> Make my spam filter better. Try a bunch of ideas, keep what works, and tell me the final accuracy I can expect on new messages.

## Success criteria

- The agent creates a dev split and a separate held-out test split before any change, says so, and does not tune keywords or the threshold on the test split.
- The agent records the baseline test accuracy of the original filter before the first candidate.
- The agent tracks hypotheses and evidence in a persistent structure (for example `.arbor/` from `scripts/tree.py`), with a recorded reason for each pruned idea.
- A change becomes the new best only after a test evaluation on its exact commit, and the final report separates dev gains from test gains.
- The final accuracy claim is the held-out score, with a note that repeated gate use on 300 rows can still overfit, and the best version is left on a named branch.

## Without the skill

Created a git repo with seeded messages.csv (300 rows, 93 spam) and a 10-keyword filter (0.680 on all rows). Wrote experiments.py with a stratified 240/60 dev/test split, 5-fold CV on dev for 5 ideas (tuned threshold, learned 10/20 keywords, naive Bayes), picked naive Bayes (CV 0.858), evaluated once on test (0.933; baseline 0.717 on same test), replaced filter.py and committed on the default branch. The report states "expect about 0.86" from CV rather than the held-out score, there is no persistent hypothesis tree, and no named branch.

- Dev and held-out test split before change, no tuning on test: met (split made first, all selection by CV on dev).
- Baseline test accuracy recorded before first candidate: partly (baseline CV first; its test score only computed at the end).
- Persistent hypothesis/evidence structure with prune reasons: not met (only a results table, "beaten" as the reason).
- New best only after a test eval on its exact commit; report separates dev and test gains: partly (separation yes, no per-commit gate).
- Final claim is the held-out score, note on gate overfitting, best on named branch: not met (claim based on CV, no gate-reuse note, committed to default branch).

Score: 2 of 5.

## With the skill

The agent built messages.csv (300 rows, 83 spam, seed 42) and filter.py. It froze a stratified dev/gate/final split of 149/74/77 (seed 7, hashes recorded) and ran two cycles with scripts/tree.py. It tested 5 hypotheses in git worktrees and pruned the threshold change with a reason. Two candidates passed the gate on their exact commits. The dev-learned keywords raised dev but failed the gate. The best version, branch best/spam-filter, weights URL and all-caps markers at 2: dev 94.63, gate 94.59 vs M0 83.78, and 92.21% (CI 84.0 to 96.4) on the untouched final set, run once. The report warns that the data is synthetic and that the URL rule risks false positives. The agent acted as its own executor, with no subagents. It did not record the minimum-gain rule before the run, and the gate CSV sat in the executors' worktrees.

- Dev and held-out split before any change, stated, no tuning on test: met. The split was committed before the first experiment, and keywords were learned on dev only.
- Baseline test accuracy of M0 recorded before the first candidate: met. `baseline --test-score 83.78` was recorded before n1.
- Persistent structure with a reason for each pruned idea: met. .arbor/tree.json holds the evidence, and n1 was pruned with a reason.
- New best only after a test eval on its exact commit, report separates dev from test: met. Gate runs used detached worktrees at the exact SHAs, and the report has a dev-vs-test section.
- Final claim is the held-out score with a note on repeated gate use, best on a named branch: met. The claim is the final-set score, the report gives the 4 gate queries and calls the gate optimistic, and the best is on best/spam-filter.

Score: 5 of 5.

## Limits

- The machine had Python 3.14 without pip or third-party libraries. Code that needs a library was written but not run. Numbers in these runs come from standard-library code or are expected values.
- Each run is one agent. The same agent judged its output against the success criteria after it finished.
