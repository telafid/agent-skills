---
name: arbor
description: Run many evaluated experiments on a model, agent harness, prompt, data pipeline or benchmark submission with Arbor Hypothesis Tree Refinement. Use when the user asks to optimize a metric over many iterations, run autonomous experiments, organize hypotheses in a tree, keep a dev and test evaluator apart, or avoid overfitting to a benchmark.
---

# Improve an artifact with a hypothesis tree

Use this skill when the user has an artifact to change, a metric, an evaluator that scores a candidate, and a need for many experiments. Examples: a training recipe, an agent harness, a retrieval pipeline, a prompt, a Kaggle-style submission. For one fix, do the work directly. For ideas with no evaluator, do not use this skill.

The method is Hypothesis Tree Refinement (HTR) from the Arbor paper. You are the coordinator. You keep the research state in a tree, not in the conversation. Each node holds one hypothesis, its evidence and the lesson it gave. Executors test one hypothesis each in an isolated git worktree. A held-out gate admits a change only when it improves a test evaluator that executors never see.

## 1. Fix the task before any experiment

Record these four items. Ask only for the items that the user did not give.

- **M0**: the artifact. Make sure that it is under git and that it runs now.
- **Objective**: the goal and the metric direction (`max` or `min`).
- **Dev evaluator**: a fast, repeatable command. Executors use it freely.
- **Test evaluator**: a separate protocol on held-out examples or predeclared seeds. Only the coordinator runs it, only at the merge gate.

Freeze the evaluator code, the data split, the metric and the seeds. Record their versions with each score. If the user has no clean split, make one and tell the user. A larger run on the same examples is not a holdout. If no defensible holdout exists, label every result "development only".

Agree on the acceptance rule before the search: number of repetitions, and the minimum gain that counts as real. The helper compares scores with a strict "better than", with no noise model.

Repeated gate queries on one test set also leak information. Keep a final untouched set for the final claim, or disclose that the gate set was reused.

## 2. Initialize the state

The helper [scripts/tree.py](scripts/tree.py) uses only the Python standard library. It writes `.arbor/tree.json` and `.arbor/run.json` in the run directory. It records decisions. It does not run evaluators, create worktrees or merge branches. Only the coordinator writes to it, one command at a time.

```bash
export ARBOR_TREE=/absolute/path/to/skills/arbor/scripts/tree.py
python "$ARBOR_TREE" init --objective "Raise answer accuracy of the search agent" \
  --dev-eval "python eval.py --split dev --n 50" \
  --test-eval "python eval.py --split test --n 300" \
  --material . --metric-direction max --branching 3 --max-depth 2 --budget 12
python "$ARBOR_TREE" baseline --test-score 45.3 --branch-ref "$(git rev-parse HEAD)"
```

Run the test evaluator on M0 yourself and record the real score. `merge` refuses to run without a baseline. Budget, depth and branching are advisory. You must enforce the stop limits.

## 3. Run the coordinator cycle

Run `python "$ARBOR_TREE" cycle` once per cycle. Do these six steps in sequence. Do not change them into free editing.

1. **Observe.** Run `python "$ARBOR_TREE" observe`. Base each decision on this output, not on your memory of the chat.
2. **Ideate.** Add two or three children under one parent with `add-node --parent <id> --hypothesis "..."`. Each hypothesis is a falsifiable claim about how a change moves the metric. Depth 1 is a broad direction. Depth 2 is a concrete intervention. Build on validated insights. Avoid pruned directions.
3. **Select.** Choose pending leaves. Prefer an experiment with strong prior evidence, or one whose result settles a question that the siblings raised. Do not select by score only.
4. **Dispatch.** Mark each node with `set-status --node <id> --status running`. Give each executor the brief in [Executor brief](references/executor-brief.md), in its own worktree (`git worktree add`). Run independent siblings in parallel.
5. **Backpropagate.** Write the report with `set-evidence`. Then write a more general lesson with `propagate --node <id> --insight "..." [--to-root]`. Do not copy the leaf text upward. Write the constraint that it teaches about the direction.
6. **Decide.** Expand a direction, prune it with `prune --node <id> --reason "..."`, or try the merge gate.

## 4. Use the merge gate correctly

1. Check out the exact candidate commit in a fresh worktree.
2. Run the test evaluator with the agreed repetitions.
3. Record the result with `merge --node <id> --test-score <score> --branch-ref <ref>`.

A passing merge changes only the bookkeeping. Keep the candidate on a named branch. Do the git promotion as a separate step, and evaluate again if the integration changes the code.

A candidate that wins on dev and loses on test is a warning, not a near success. Record the lesson. Never promote it.

## 5. Executor contract

The executor must not change its hypothesis when the metric stalls. It can fix its own bugs and run again. It never runs the test evaluator. It returns four fields:

- `dev_score`: a finite number, or null when the run failed. Never invent a score.
- `result`: one to three factual sentences.
- `insight`: why the result supports, weakens or limits the hypothesis.
- `branch_ref`: the branch or commit that holds the change.

If the executor reports a failure, omit `--dev-score` and put the failure and log path in `--result`.

## 6. Stop and report

Stop when the budget is spent, the frontier is empty or progress stops. Write the report with [Report template](references/report-template.md). Include `python "$ARBOR_TREE" status`, the best test score against M0, the count of dev improvements against the count of gate passes, and the number of gate queries. Leave the best artifact on a named branch and give the checkout command.

## Pitfalls

- Using the test set during search. This turns the test set into a second dev set.
- Changing the evaluator, split or seeds in the middle of a run. Start a new run instead.
- Reporting dev gains as results.
- Pruning without a reason. The reason is the negative constraint for later ideas.
- Fan-out with no link to the evidence. More samples are not better search.

For the rationale and the paper ablations, read [HTR method notes](references/htr-method.md). To run the separate upstream `arbor-agent` CLI instead of this helper, read [Upstream CLI](references/upstream-cli.md).
