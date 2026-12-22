# Collection design

Read this file when you place a feedback control, write a feedback prompt, choose a question type or scale, or design the recovery path for a failure.

## Place the control

- Put the control next to each output. Do not put it in a menu that the user must open.
- Let the user report an error at any point in the workflow. The control must not stop the workflow.
- Keep the control visible in the same place across screens, so users learn it once.

## Test each prompt

Check each feedback prompt against four criteria before release. Fix or remove a prompt that fails one of them.

1. The prompt fits the workflow. It appears at a natural pause, not in the middle of a task.
2. The prompt needs little effort. One click or one tap is the goal. A form with more than one step fails.
3. The user can ignore the prompt with no cost. Do not block the next action.
4. The prompt gives a reason to answer, such as a visible improvement or a shorter path to the result.

## Choose the question type

| Type | Use when | Avoid when |
|---|---|---|
| Thumbs | You need a fast quality rate per output | You need the reason for a failure |
| Star scale | You need a rating with some spread | Users rate by default with the top value |
| Short comment | You need the cause of a failure | The comment box is the only path |
| Pair vote | The user can judge both outputs | Facts, math or code with one right answer |
| Clarifying choice | Intent is unclear and alternatives are cheap | The answer is clear |
| Targeted edit | The error sits in one part of the output | The whole output is wrong |

Always add a "don't know" option to a pair vote or a clarifying choice.

## Check the scale

- Read the labels in the UI as a user would. Ambiguous labels create noisy feedback.
- Compare the rating with the written comment. A five star rating with a complaint in the comment points to a reversed scale.
- Use icons or tooltips where an option has a meaning that users may misread.
- Use descriptive labels for low ratings if the text feels harsh. Test the labels with a sample of users before you adopt them.

## Ask for positive feedback with care

- Do not request positive and negative feedback together by default. Good results should work without a request.
- If the team needs positive feedback, show the request to a small share of users, for example one percent, and raise the share only after the sample shows no bias.
- Check the sample against the full population on segment, device and task type.

## Handle onboarding input

- Make onboarding input mandatory only when the product cannot work without it, such as a voice sample for a wake word.
- Otherwise keep the input optional, and start with a neutral default.
- Recalibrate from usage over time. Tell the user that the app learns from use.

## Define recovery paths

For each failure type, define the first option and the escalation. Use the same model, a different model, or a person.

| Failure | First option | Next option |
|---|---|---|
| Wrong or ungrounded answer | Downvote with a reason, then regenerate | Show sources, then hand off |
| Blocked valid request | Rephrase prompt or show the reason | Hand off to a person |
| Harmful output | Report button with a category | Hide output and review |
| Slow response | Retry or switch to a faster option | Notify the user of the delay |
| Hard-to-read or too long output | Ask for a shorter version | Let the user edit the output |
| Stalled or angry conversation | Ask what went wrong, then offer a person | Hand off to a person |

Route to a person when the other options fail or when the user asks for one.
