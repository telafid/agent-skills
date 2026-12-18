# Final report template

Write this report when the run stops. Make it an honest audit, not a list of wins. Base each line on the tree and on raw evaluator output.

```markdown
# Arbor run report: <objective>

## Result
- Best artifact: <branch or commit>
- Gate score: <best> against baseline <M0 score>, change <delta>
- Final untouched evaluation: <score and protocol, or "not done">
- Evidence: <commit, evaluator and data versions, seeds, repetitions, log paths>
- Checkout: git checkout <ref>
- Winning change in one line: <summary>

## What was tried
<output of: python "$ARBOR_TREE" status>

## How understanding changed
<2 to 4 bullets. Which broad mechanisms were tested first, what they
confirmed or excluded, and which constraints shaped the final design.>

## Dev against test
- Nodes that improved dev: <count>
- Nodes that passed the gate: <count>
- Gate queries made on the same holdout: <count>
- High-dev, low-test candidates and what they showed: <text>

## Open directions
<What to test with more budget. Name any direction that needs a new
formulation of the task, because the tree method is weak there.>
```

Leave the best artifact on a named branch that runs.
