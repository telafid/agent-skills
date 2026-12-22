# Guardrails and routing

Read this file when you add or tune input guardrails, output detectors, retries, human transfer or a router.

## Input data classes

| Data class | Suggested default | Note |
|---|---|---|
| Account, ID and bank numbers | Mask | Restore the value in the output only for the same user |
| Phone numbers, emails, home addresses | Mask | AI detectors catch the less regular forms, so test the miss rate |
| Passwords, tokens, keys | Block | Never send them, even masked |
| Human faces in images | Block | Unless the task needs the face |
| Internal policy or company keywords in system prompts | Block the leak path | Keep the policy out of the prompt when the model does not need it |

Rule: block when the answer does not need the value. Mask when the model needs the shape of the value.

Masking example:

```text
User input:  "Call Ana at +55 11 5555-0100"
Sent:        "Call [PERSON NAME] at [PHONE NUMBER]"
Kept:        {"[PERSON NAME]": "Ana", "[PHONE NUMBER]": "+55 11 5555-0100"}   (inside your system only)
Shown:       restore the placeholders in the reply, for the same user only
```

Mask at each boundary that leaves your system, including tool calls and logs.

## Output failure types

| Failure | Detector | Suggested action |
|---|---|---|
| Empty reply, when the user expects text | Length check | Retry up to the limit, then fallback reply |
| Malformed structure, such as invalid JSON | Parser | Repair a fixable case, such as a missing closing bracket. Retry, then fallback for missing keys |
| Hallucinated fact | Check that the claim follows from the context, often with a judge | Answer from the context only, or refuse, or send to review |
| Toxic content | Classifier | Replace with a fixed reply |
| Private data in output | Same detector as the input | Mask or block |
| Output that triggers code or tool execution | Allow-list parser for the tool call | Do not execute. Log the attempt |
| Claims about your company or competitors that create brand risk | Keyword rule plus judge | Block and send to review |

Write one row for each failure your app can produce. Leave out rows for failures the app cannot produce.

## Retry policy

- Retry empty or malformed output with a fixed cap. Set the cap from the latency budget.
- A retry that starts after a failure adds a full call. It can double the wait for that request.
- Send parallel calls and pick the better answer only when latency is tight and the extra calls are affordable. Picking needs a scorer, so a parallel design needs a check too.

## Human transfer

Define the triggers before launch:

1. Phrases that ask for a person, in each supported language.
2. A classifier for anger or frustration, when the traffic shows that it adds value.
3. A turn cap. Set the cap from data: for example, above the turn count that most solved conversations need. Transfer when the cap is reached.

Log each transfer with the trigger name. A trigger that fires often shows where the app fails.

## Router

- Build intent classes from logged traffic. Label a sample, then keep each class that has enough volume to justify its own handler.
- Map each class to one target: a model, a tool, a memory source or a human.
- Use a prompt-based classifier while traffic is small. Use a small trained classifier when the latency or cost budget rules out a model call and you have labeled data.
- Measure accuracy per class with a confusion table. A wrong route sends the query to the wrong handler, so read the confusions first.
- Re-check the context size after routing. If the chosen model has a smaller limit than the context, truncate or reroute.
- Re-test the router after each change to the intent list or to the model behind it.
