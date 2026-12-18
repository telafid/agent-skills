# Eval plan template

Copy this structure into the plan file. Fill each part. Write "unknown" and the next step when a value is not known yet.

```markdown
# Eval plan: <system>

## Decision
- Decision this eval supports:
- Reader and action for each outcome:
- Minimum effect that matters:
- Constraints (cost, time, privacy):

## Items
- One item is:
- Source of items and its gaps:
- Slices and items per slice:
- Costly-case set:
- Set version and location:

## Metrics
- Primary metric:
- Guardrails:
- Baseline:

## Labels and graders
- Labeling guidelines (link):
- Human agreement:
- Grader per metric:
- Judge calibration (agreement with people, n items):

## Run settings
- Model and version, prompt hash, decoding, tools, data version, grader version:
- Runs per item:

## Analysis
- Comparison method (paired bootstrap, McNemar):
- Items needed (from the minimum effect):
- Error analysis plan (number of failures to read):

## Upkeep
- CI subset and threshold:
- Refresh rule for the test set:
```
