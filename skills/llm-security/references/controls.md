# Controls reference

Read this file in step 3 when you choose or design a control. Each section names the level of the control.

## Contents

- System level: tool permissions
- System level: isolation and credentials
- Guardrails: input
- Guardrails: output
- Human fallback
- Prompt level
- Model level
- Off-the-shelf guardrails
- Trade-offs

## System level: tool permissions

Apply these rules to every tool. Write the result in a table with one row per tool.

- Label the tool as read or write. Give each tool the least access that it needs. Default to read-only.
- For a write tool, classify the action. Irreversible or high-impact actions include delete, drop, bulk update, sending a message, payment and code merge. Require explicit human approval before each of these runs.
- Check each argument before the call runs. Check the type, the allowed range and the allowed IDs. Check that the ID belongs to the current user. Reject the call when a check fails, and return the reason to the model.
- Log the arguments and the result of each call. Log the call even when a check rejects it.
- Limit the steps, cost and time of one task. Stop the run and report when a limit is reached.
- Add a tool only when a test shows that the task needs it. Each extra tool adds a route for attack.

Human approval must show the exact action and its arguments. An approval for "run the cleanup" is not enough.

## System level: isolation and credentials

- Give each app its own credential, and give each user access through the app. Do not hand raw provider keys to users or teams.
- Route all model calls through one gateway module. Set usage limits and per-user quotas in that module. Rate-limit each user, and flag bursts of similar queries.
- Scope each cache key to the user when the answer depends on user data. A shared cache can return one user's answer to another user.
- For database access, use a read-only role that sees only the views the task needs. Never give the model the owner account.
- Run generated code in an isolated container or virtual machine. Remove network access and credentials from it unless the task needs them. Remove the user's files from its mount.
- Apply the same rule to code from web pages or repositories that the model retrieves. Review it, then run it only in the isolated environment.
- Keep private data out of the context when the task does not need it. Fetch the data in the tool, and return only the fields the answer needs.
## Guardrails: input

- Normalize the text before any check. Apply Unicode normalization, unify case and remove invisible characters. Then run the keyword and pattern checks.
- Block unusual characters only when the app has no use for them. Otherwise log them and let the model read them.
- Mask personal data by class. Replace each value with a placeholder such as a class label. Keep the reverse map inside your system, so that the original values never reach a third-party API.
- Choose block or mask for each data class. Block when the request has no use without the value. Mask when the model can answer without the value.
- Detect out-of-scope requests. Start with a keyword list that returns a fixed reply. Add an intent classifier with an explicit out-of-scope class for hard cases. The classifier must be fast and cheap.
- Set a latency budget for the whole input stack. Measure the time that each check adds.

## Guardrails: output

- Write one detector and one handling action for each failure type. Start with empty and malformed output, then add personal data, toxic content, unsafe tool calls and brand claims.
- For malformed output, set a retry limit that fits the latency budget. Each retry adds latency. Return a fixed fallback after the limit.
- For high-risk output, buffer the full response. Check it, then send it. Streaming sends text before the check.
- Sample the blocked outputs by hand. Count each block that a reviewer judges safe to answer as a false refusal.

## Human fallback

Define these before launch:

- Phrases that move the conversation to a person.
- A classifier for anger or distress, if the app needs one.
- A turn cap. After the cap, hand the conversation to a person or end it with a fixed reply.

## Prompt level

- Write the rule as a specific "do not" statement. Name the data types. For example, name email addresses, phone numbers and postal addresses.
- When the app needs only a few data types, write an allow list. Say that the model gives only the named information and refuses the rest.
- Repeat the key rules before and after the user input in long or risky prompts. This costs tokens and latency, so use it only for risky paths.
- Add one defensive clause for each attack family that you have seen in tests. Keep each clause short.
- Read the default templates of any prompt framework. Add the missing restrictions to your own template.
- State that the model must not reveal its instructions. Do not rely on this clause alone.

## Model level

Use these rules only when you choose a model or train one.

- Use the instruction hierarchy: system prompt, user message, model output, tool output. Training can make the model favor the higher level. It does not guarantee this, so keep the system controls.
- When you fine-tune, include examples where the system and user instructions conflict. Include borderline requests with safe answers, such as a pointer to a locksmith, not a refusal and not unsafe steps.
- Pin the model version when the provider allows it.
- Re-run the attack set after each model change. A model update can change the violation rate.

## Off-the-shelf guardrails

Before you build a guardrail, check what the model provider covers. Then compare these options against your threat list and build only the missing checks:

- NeMo Guardrails, a framework for rules and dialogue flows.
- Llama Guard, a classifier with a harm taxonomy.
- Purple Llama, a set of safety tools and benchmarks.
- Perspective API, a toxicity scorer.
- Provider moderation endpoints.

Check the current version, the license and the data terms of each tool before you adopt it. Provider guardrails can block valid use, so measure their false refusal rate in your app.

## Trade-offs

- Stronger guardrails lower the violation rate and raise the false refusal rate. Tune both with one threshold sweep on the same items.
- Each guardrail adds latency. A check that runs before the model call adds its time to every request.
- A self-hosted model keeps data inside your system. It reduces the need for some input checks, but it does not remove the injection risk.
