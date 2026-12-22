# Examples and context

Read this file when you choose a shot count, a format for examples, or a place for a long input or a source.

## Contents

- Shot count procedure
- Example format
- Edge-case examples
- Cost of examples
- Long-context test
- Answers from the context only

## Shot count procedure

1. Run the prompt with 0 examples. Record the dev score.
2. Run the same prompt with 2, then 5 examples. Use the same examples in the same order for each run.
3. Add more counts only when 5 examples still miss the target and the context has room.
4. Keep the smallest count that reaches the target on dev.
5. Confirm the chosen count on the test set. Do not choose a count on the test set.

## Example format

Use one format for all examples and for the real input. Keep the labels the same.

Labeled format:

```text
Text: The app crashes on login.
Sentiment: negative
```

Compact format:

```text
The app crashes on login. => negative
```

Both formats can carry the same examples. When both score the same, keep the format with fewer tokens. The compact format is often shorter, but count the tokens to confirm. Use the count tool of the provider or its tokenizer. Do not estimate tokens from characters.

## Edge-case examples

Write an example for each edge case that a rule describes badly. Good cases are:

- An out-of-scope question that needs a fixed refusal.
- A question where the right answer is a fixed "unknown".
- A tone that the output must keep, such as a formal reply to an angry user.

Do not write examples for easy cases. They add tokens and do not change the output.

## Cost of examples

Each example adds input tokens to every call. Use this formula to estimate the input tokens of a prompt:

```text
input tokens per call = instruction tokens + (tokens per example × number of examples) + query tokens
```

Multiply by the number of calls and by the input price of the model that you plan to use. Check the price on the provider page on the day of the decision. Do not use a price from memory.

## Long-context test

Use this test when the input is long and key facts sit in the middle.

1. Make a fact that the model cannot know, such as a random code or a made-up name. Use private data, not public facts.
2. Insert the fact at three depths in a long input: near the start, in the middle and near the end.
3. Repeat with several input lengths, such as a short, a medium and a long input.
4. Ask a question whose answer is the fact. Score exact matches by depth and length.
5. If the middle depth fails at your working length, shorten the input, split it or move the key facts to the start or end.

## Answers from the context only

Use three parts together:

- A rule that says to answer only from the given context.
- One out-of-scope example that shows the fixed refusal.
- A required quote of the source sentence for each claim.

Then check the output in code. Each quoted span must appear in the context as a substring. Test with questions whose answer is outside the context. Count the answers that use outside facts. The prompt parts lower this rate. They do not remove it, so keep a test for it in the eval set.
