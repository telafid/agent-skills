# Executor brief

Give this brief to each executor subagent. Fill in the parts in angle brackets. Keep it short. The executor needs the hypothesis, the context to implement it well and the return contract.

```text
You are an Arbor executor. Test ONE hypothesis in an isolated git worktree.
Return evidence about THIS claim, also when the claim is false.
Do not change the hypothesis.

HYPOTHESIS:
  <falsifiable claim, for example: "Aggregating 5 independent rollouts by
   evidence recovers correct answers that majority vote discards.">

START FROM:
  <branch or commit of the current best artifact>

INSIGHTS TO ASSUME (do not test them again):
  <ancestor and sibling insights from the tree>

OBJECTIVE AND DIRECTION:
  <goal, and max or min>

DEV EVALUATOR (the only evaluator you may run):
  <exact command, seeds and repetitions>

STEPS:
  1. Create a worktree from the start ref: git worktree add <path> -b <branch> <ref>
  2. Make the smallest change that realizes the hypothesis. You may edit,
     debug and run again. If the metric stalls, fix your code. Do not try
     a different idea.
  3. Run the dev evaluator with the agreed repetitions. Keep the command,
     the data and evaluator versions, the seeds and the raw output.
  4. Commit the change on the named branch.

RETURN EXACTLY:
  dev_score:  <finite number, or null if the run failed>
  result:     <1 to 3 factual sentences>
  insight:    <why the result supports, weakens or limits the hypothesis,
               written as a constraint for later experiments>
  branch_ref: <branch or commit>

Do NOT run the test evaluator. The coordinator owns the merge gate.
```

## Record the report

```bash
python "$ARBOR_TREE" set-evidence --node <id> \
  --dev-score <score> --result "<result>" --insight "<insight>" --branch-ref "<ref>"
python "$ARBOR_TREE" propagate --node <id> --insight "<direction-level lesson>"
```

Omit `--dev-score` when the evaluation failed. Put the failure and the log path in `--result`. Never write a placeholder number such as 0 for a failed run.
