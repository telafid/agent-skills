# HTR method notes

Source: Jin et al., 2026, "Toward Generalist Autonomous Research via Hypothesis-Tree Refinement", [arXiv:2606.11926](https://arxiv.org/abs/2606.11926). Code: [RUC-NLPIR/Arbor](https://github.com/RUC-NLPIR/Arbor). Read this file when you need the reason for a step in the main loop.

## The task

An autonomous optimization task has four parts: the initial artifact M0, the objective, a dev evaluator and a test evaluator. The goal is the candidate with the best test score. The constraint is that the test evaluator never guides the search. A candidate that exploits the dev split can raise the dev score, but it is not a solution unless the gain transfers to test.

## Three design rules

1. **Branch, but stay coherent.** Several hypotheses can be plausible at the same time. Free branching becomes an unstructured log. The tree keeps competing directions comparable.
2. **Separate strategy from execution.** Strategy needs evidence from the whole run. Implementation is short code work. The coordinator owns the tree. Executors own one change each.
3. **Explore on dev, admit on test.** Dev feedback steers the search. Only a test gain changes the best artifact.

## The node

Each node has three parts:

- **Hypothesis.** A falsifiable claim. Nodes near the root are broad directions. Deep nodes are concrete changes.
- **Insight.** The reusable meaning of the evidence. For a leaf: what changed, what happened and why. For an internal node: a summary of what the children teach about the direction. It is not a transcript.
- **Metadata.** Status, dev score, test score, result text and a git reference. The tree stores references to artifacts, not copies.

The tree is at the same time the search frontier, the long-term memory and the audit record.

## Why executors cannot change the hypothesis

If an executor changes its idea when the metric stalls, the score is no longer evidence about the node. The insights above it then lose their meaning. Local engineering is free. The claim is fixed.

## Lessons from the paper

- **Insight propagation matters most.** On MLE-Bench Lite with Claude Opus 4.6, the full system reached 81.8% any-medal. Without insight feedback it reached 54.5%. Without the tree it reached 63.6%. A tree with no propagated lessons was worse than no tree. Spend your effort on the abstraction step.
- **Organization beats budget.** Arbor used a token budget similar to single-trajectory baselines and got larger held-out gains.
- **Dev and test disagree often.** Many nodes improved dev. Fewer passed the gate. On Terminal-Bench the best dev candidate was not the best test candidate.
- **Good proposals respond to earlier failures.** Early nodes test a broad mechanism. Later nodes find its limits.
- **Weak point.** HTR is strong at a sequence of concrete refinements once a working solution exists. It is weak when progress needs a new formulation of the task. Tell the user when you see this.

## Limits of the gate

Repeated gate scores are selection feedback. A fresh worktree stops file contamination, but it does not make a holdout independent after many queries. Keep a separate final assessment, or disclose the reuse. The bundled helper compares scores strictly. It is not a significance test.
