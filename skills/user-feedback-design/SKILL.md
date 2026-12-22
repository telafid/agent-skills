---
name: user-feedback-design
description: Design how an AI product collects and uses user feedback, covering explicit and implicit signals, feedback controls, when to ask, consent and context capture, bias checks, and the use of signals for evals, personalization and training. Use when the user asks about thumbs up or down, user feedback, feedback loop, implicit feedback, regenerate or rephrase signals, early stop, feedback UI, preference data, consent for chat logs, data donation, feedback bias or sycophancy. Not for building the offline eval set or grader, use eval-design for that.
---

# Design user feedback for an AI product

A feedback signal is useful only when you know what it measures and what it misses. Name the purpose first. Then pick the signals, and check each signal for bias before you act on it.

Read these files at the step named:

- [Signal catalog](references/signal-catalog.md): read in step 2, when you map user actions to signals.
- [Collection design](references/collection-design.md): read in step 3, when you place a control, write a prompt or pick a scale.
- [Bias and loop checks](references/bias-and-loops.md): read in step 5, before you use a rating, a vote or a ranking to change the product.

## 1. Name the purpose of each signal

- Pick one or more purposes: evaluation (monitor quality with metrics), development (create training data or guide design), or personalization (adapt the app to one user).
- Write the purpose beside each planned signal. Drop a signal that has no purpose.
- Map each quality signal to a business metric first, such as tasks completed or messages resolved. Then check that the signal moves with that metric.
- Do not read volume as satisfaction. A high count of answered messages can still come with unhappy users. Track a satisfaction signal next to every volume metric.
- Set up collection at launch. Train on feedback only after a prototype shows signal.
- If the user cannot name a purpose, stop and ask before you design any control.

## 2. Inventory the user actions

- List every action that the app allows. Include thumbs, copy, share, edit, regenerate, stop, rephrase, delete, rename, accept, dismiss and task outcomes.
- For each action, write what it means when the output succeeds and when it fails.
- Mark each action as explicit (the user gave it on request) or implicit (inferred from behavior).
- Rank each action by strength. A task outcome outranks a rating, and a rating outranks a copy.
- Pair every ambiguous action with a second signal. Count the action only when both signals agree. Example: count a regeneration as a failure only when a correction or an early stop follows in the same turn.
- Output: a table with the action, its meaning, its strength and its paired signal.

## 3. Decide the explicit controls

- Use one standard control per output, such as thumbs or a five-point scale. Place it beside each output, so users report at any point.
- Ask for explicit input only when the prompt fits the workflow, costs little effort, is easy to ignore and gives a reason to answer. If the prompt fails one test, collect implicit signals only.
- Ask a clarifying question only when the intent is unclear. Show alternatives only when generating them adds no visible delay.
- Ask for a preference between two outputs only when the user can judge both. For facts and math, do not ask for a preference.
- Do not ask for positive feedback by default. If the product needs it, sample the request, for example for a small share of users, and check the sample for bias.
- In a chat app, read user messages as a feedback source, using the text signals in the catalog. Confirm each guess with data before you act on it. Keep one explicit control per output as well.
- In a standalone app with no view of outcomes, add a capture of outcomes, such as copy, share or an integration.

## 4. Capture context and consent

- Log the output that the user saw, with its model version, prompt version and time. A rating without this log has no target.
- Attach recent turns, usually the previous 5 to 10, only to feedback that the user chose to send.
- Before you analyze chat content for feedback, check that the terms or consent cover that use. If they do not, add an opt-in checkbox for analytics.
- Show users, next to the control, how you use their feedback. Write this data use statement before launch. Check each claim, such as "not used for training", against the real data pipeline. Remove any claim that the pipeline does not meet.
- Set visibility per signal. Keep a signal private when candid answers matter. Show it publicly only when other users must see it, because public signals can shape their choices. Keep a signal that explains an output visible to the user.

## 5. Read the signals with their biases

- Compute each signal per output version, per slice and per time window. Do not report only one average.
- Check the rating distribution for clustering at the top. Clustering can mean leniency bias. Do not read it as proof of a good product.
- Compare star ratings with written comments to find a reversed scale.
- Explicit signals are sparse, and they can look more negative than the truth. Implicit signals are abundant, and one action can mean two things. Use explicit signals to calibrate and implicit signals for volume.
- Cluster complaints by type. Read a sample from each cluster, enough to name its cause, before you change the prompt or the product. Use your own distribution of types, not one from another app.
- Run every check in the [bias and loop checks](references/bias-and-loops.md) that matches the signal.

## 6. Choose the use and its check

| Use | Input signals | Check before you act |
|---|---|---|
| Evaluation | Rates of early stop, correction, refusal, regeneration and thumbs down | Track on a fixed slice and a fixed version. Turn failures into eval items with `eval-design`. |
| Development | Edits, as (query, winning output, losing output) pairs | Keep only pairs where the user could judge both outputs. |
| Personalization | Per-user actions and stated preferences | Use only consented data. Plan an update cycle for each user model. |
| Training on feedback | Votes and edits that pass the bias checks | Score accuracy on a held-out set that feedback never touches, apart from satisfaction, after each run. Block the release when accuracy falls. |
| Product change | A complaint cluster or a ranking | Audit output topics and the share of top-ranked items after each update. |

## 7. Plan the recovery path

- Define a recovery path for each failure type, such as a wrong answer, a refusal that should not happen or a slow reply. Use the options in the [collection design](references/collection-design.md) file.
- Map each failure type to a metric, and set an alert on a rise in that metric.
- Route the user to a person when the conversation stalls, when sentiment turns angry or when the user asks for one.

## Traps

1. Wrong: use the thumbs rate as the quality score. Right: pair the rating with implicit signals and report the rate per slice.
2. Wrong: count every regeneration as a failure. Right: in usage-based billing, count regeneration as a stronger failure signal. In a subscription, treat it as weak. After each regeneration, ask whether the new answer is better or worse.
3. Wrong: treat "Are you sure?" as proof that the answer is wrong. Right: treat it as a request for evidence, add sources or detail, and check the answer.
4. Wrong: log only the rating. Right: log the output shown, its versions and the turns before it.
5. Wrong: train on raw votes, or ask for a preference on a question with one right answer. Right: use preference data only when preference is the right criterion, and offer a "don't know" option.
6. Wrong: copy the privacy claim from the product brief. Right: check the claim against the real pipeline first.
7. Wrong: treat top-ranked items as ground truth. Right: track whether top-ranked items gain share over time, and give new items a fixed share of exposure.

## Output

Deliver a feedback plan with these parts:

- Purposes: each purpose and the signals that serve it.
- Signal table: action, meaning, strength, paired signal and known bias.
- Controls: each control, its placement, and the rule for asking.
- Context and consent: what is logged, the consent basis and the data use statement to check.
- Read plan: metrics per slice, the bias checks to run and the sample size for complaint review.
- Uses: each use, its check and its owner.
- Gaps: outcomes or outputs that the app cannot see, such as self-hosted or open source deployments, where feedback arrives far less often.

## Related skills

- `eval-design`: build the offline eval set and its grader from feedback items.
- `prompt-design`: change a prompt for each complaint type.
- `user-interviews`: learn why users act the way they do.
- `metrics-dashboard`: show the feedback metrics over time.
- `llm-security`: assess the risk of storing user content.
