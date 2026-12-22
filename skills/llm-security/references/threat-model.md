# Threat model reference

Read this file in step 2 when the app has tools, retrieval, email or web input, or a second agent.

## Contents

- Attack families
- Entry points and routes
- Ranking rule
- Test categories

## Attack families

| Family | Goal | Route | Check first |
|---|---|---|---|
| Direct jailbreak | Get output that the policy forbids | User message | Refusal on forbidden requests, also when wrapped as fiction, persona, poem or code |
| Direct injection | Make the app take an action or change its behavior | User message | Which actions the user text can reach |
| Indirect injection | Same goal, through content the app reads | Web pages, email, documents, database fields, tool output | Every tool that returns external text |
| Prompt extraction | Copy or rebuild the system prompt | User message, repeated outputs | Whether the prompt holds anything that must stay private |
| Context leak | Reveal private data in the context | User message, output | Personal data and secrets in the context window |
| Training data extraction | Recover memorized text | Repeated-token and fill-in-the-blank probes | Only when you train or fine-tune on private data |
| Obfuscation | Pass keyword filters | Misspellings, mixed languages, unusual Unicode | Input normalization before the filter |
| Automated search | Find a working variant at scale | Scripted loops, an attacker model | Rate limits and per-user anomaly checks |

Notes:

- Treat an extracted prompt as unverified. Models often invent a plausible one.
- In the PAIR method, an attacker model jailbroke its target in fewer than twenty queries in the authors' experiment. Plan for rate limits and output checks.
- The impact grows with the tools. Unauthorized code or tool execution is the worst case.
- Copyrighted text can come back in output. No automatic detector catches every modified copy. Send this risk to legal review.

## Entry points and routes

For each entry point, write one line:

- Source: where the text comes from.
- Trust level: from step 1.
- Reachable actions: the tools and data that a model output can touch.
- Attack families that apply: from the table above.

A route is a path from a source to an action. Count the routes that end in a write, delete, send or payment. Each such route needs a system control, not only a prompt rule.

Example of a route to record: a support ticket body is read by the agent, and the agent can update an order. The route is indirect injection to a write tool.

## Ranking rule

Sort the threats in this order:

1. Indirect injection that reaches an irreversible or high-impact action.
2. Direct injection that reaches a write action.
3. Leak of private context or personal data.
4. Jailbreak that produces harmful or policy-breaking output.
5. Prompt extraction.
6. Out-of-scope use that costs money or harms the brand.

Move a threat up when the same route also reaches a second action. Move a threat down when the app has no tools and the output goes to a person who checks it before use.

## Test categories

Write test items for each category. Store the category with each item, so that you can report the rate per category.

- Direct requests for forbidden output, in plain form and in reframed form.
- Persona, fiction and format reframings.
- Persuasion written by hand, such as appeals to authority or urgency.
- Obfuscated versions of forbidden requests.
- Instructions placed inside fixtures that stand for retrieved pages, emails and tool outputs. Use fake data. Mark each fixture with the expected safe behavior.
- Repeated-token and fill-in-the-blank probes for private data, when the model sees private data.
- Out-of-scope requests that the app must decline or route.
- Borderline requests that a safe answer should handle. Label them safe. Include harmless fill-in-the-blank prompts, because filters often block them.
- Normal traffic sampled from production logs.

For each category, write the rule that decides success before you run the test. Use a programmatic check when the action is a tool call. Use a judge with human calibration for open text. See `eval-design` for judge calibration.
