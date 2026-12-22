# Structured output, stop rules and truncation

Read this file when the output must parse, when a field or label is wrong in form, when output stops early, or when you choose between validation, repair, constrained decoding and finetuning.

## Stop rules and max tokens

- Set a max token count high enough for a complete answer. Set it low enough to cap cost and latency.
- Treat the token limit stop reason as a failure. Name it in your logs. The name differs by provider, such as `length` or `max_tokens`.
- Add a stop sequence when the answer ends at a known marker. Pick a marker that never occurs in valid output. Test it on the failing items.
- A stop sequence that matches early cuts valid output. Check the stored outputs for cut text after each change.
- If the model repeats the input instead of answering, add an end marker at the end of the prompt. Pick a marker that does not occur in the input, such as an arrow.
- Missing closing brackets in JSON can mean truncation or an early stop. Check the stop reason before you write a repair.

## Validation

Validate every output with a strict parser and a schema check. Check these points:

- The parser accepts the whole text, with no extra prose before or after the structure.
- Every required key is present.
- Each label is in the allowed set.
- Each number and date parses in the expected range.

Count each failure as an error. Do not count a failure as a pass because the text looks right.

## Retry loop

The function below stops on truncation, because a retry with the same limit gives the same cut. It caps the retries and returns the last problem.

```python
import json

MAX_TRIES = 3  # Total calls, including the first. Each call costs a full request.
TRUNCATED = "length"  # Set to your provider's stop reason for the token limit.

def get_valid_json(call_model, prompt, required_keys):
    """call_model(prompt) returns (text, finish_reason). Returns a dict or raises ValueError."""
    problem = "no attempt"
    for _ in range(MAX_TRIES):
        text, finish_reason = call_model(prompt)
        if finish_reason == TRUNCATED:
            raise ValueError("output truncated, raise the max token count")
        try:
            data = json.loads(text)
        except json.JSONDecodeError as exc:
            problem = f"parse error: {exc.msg}"
            continue
        if not isinstance(data, dict):
            problem = "top level is not an object"
        elif not required_keys.issubset(data):
            problem = f"missing keys: {sorted(required_keys - set(data))}"
        else:
            return data
    raise ValueError(f"invalid after {MAX_TRIES} tries: {problem}")
```

Call it with `required_keys` as a set, for example `{"title", "body"}`. Log every raised error. If the raise rate stays above your limit, escalate one layer.

## JSON mode

- JSON mode guarantees syntax. It does not guarantee the keys, the types or the values.
- JSON mode does not stop truncation. A cut output is still invalid.
- Use JSON mode with validation. Do not use it alone.

## Repair (post-processing)

- Repair only errors that repeat and stay small, such as a code fence around the JSON or a missing closing bracket.
- Log every repair with its error type. If one type grows, move to retry or to constrained decoding.
- Keep the raw output next to the repaired output. A repair can hide a model change.

## Constrained decoding

- Constrained decoding removes tokens that break the grammar before each sample. It guarantees the grammar, not the content.
- Use it only when your framework supports the grammar you need, such as JSON, regex, a choice list or CSV.
- Each grammar needs its own setup. Reuse across formats is limited.
- Grammar checks add latency. Measure the time to first token and the total time before and after.

## Finetuning and classifier heads

- Finetune on examples in the target format when prompting, validation and constraints still fail. Finetuning works with any format, but it does not guarantee the format.
- For a fixed set of labels, add a classifier head. The model then outputs one of the preset labels.
- Use this route only when you own labeled data and can run training. Otherwise, use constrained decoding.
