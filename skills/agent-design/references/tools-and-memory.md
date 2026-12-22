# Tools, ablation and memory tiers

Read this file when you build or prune a tool set, write tool descriptions, or design memory for an agent.

## Tool categories

| Category | Examples | Control level |
|---|---|---|
| Knowledge | Retriever, SQL reader, internal API read endpoint | Check data scope and row limits |
| Capability | Calculator, calendar, unit and time zone converter, translator | Check input range |
| Action | Send message, update record, move money, start a job | Approval gate and narrow scope |

Classify each candidate tool into one category and one read or write label. Review every action tool with the approval rule in the main skill.

Add a conversion tool for each modality that the base model lacks. Examples: OCR for images, transcription for audio, captioning for images, and an image generator for image output.

Web access counts as a knowledge tool with a trust problem. Restrict the domains, store the source URL with each fact, and mark unverified facts in the context.

Code execution counts as an action tool. Treat the generated code as untrusted. Run it in an isolated environment with no access to secrets and no network unless the task needs it.

## Retrieval tools

Build a term-based retriever, such as BM25, as the first baseline. Test embedding retrieval against that baseline. Use `rag-design` when the retriever needs tuning.

## Tool description checklist

Write each description so the model can fill the arguments without guessing:

- The purpose in one sentence, and the case where the tool is wrong to use.
- Each parameter with its type, unit, format and allowed values.
- Which parameters come from earlier outputs, and which come from the user.
- The shape of the output, and the error values it can return.

Test the descriptions with the tool choice mode `required` on tasks where the right tool is known. Count the wrong picks and read the reasons.

## Ablation procedure

1. Fix the task set, the model and the prompt. Record the baseline score on the set.
2. Remove one tool. Run the set again with the same settings.
3. Record the change in score, cost and steps per task.
4. Restore the tool. Repeat for each tool.
5. Remove each tool whose removal does not lower the score beyond the run-to-run noise. Run each task more than once to estimate that noise.
6. Repeat the whole procedure for each model and each task type. A tool that helps one model can hurt another.

Count how often the agent calls each tool, and how often each call fails. A tool that the model misuses after a description change is a removal candidate. Replace it with a simpler tool or with a fixed step.

## Combined tools from tool transitions

Log the tool that comes before each tool call. A pair that Y follows X in most runs of one task type is a candidate for a combined tool. Add the combined tool only after it passes the ablation test. Store each saved sequence in a library with a version and a test. Remove a sequence when its test fails after a tool change.

## Memory tiers

| Tier | Holds | Speed | Lifetime | Edit method |
|---|---|---|---|---|
| Model weights | Facts that every task needs | Fast | Until retraining | Retrain or finetune |
| Context | Current task data, plan, recent outputs | Fast, limited | One run | Add or drop messages |
| External long-term | Rare facts, records, past runs | Retrieval cost | Across runs | Insert, merge or replace |

Decide the tier for each item the agent must keep. List the items first: instructions, examples, tool inventory, plan, tool outputs, reflections, user facts.

## Context budget example

With a context limit of 8,000 tokens and `r = 0.3`:

- Short-term budget: `8,000 x (1 - 0.3) = 5,600` tokens.
- Reserve the other 2,400 tokens for the system prompt, the tool descriptions and the answer.
- Count the tokens of the tool descriptions first. If they take most of the budget, cut the tool set or shorten the descriptions before you change `r`.

## Overflow order

When the context passes the budget, apply these steps in order. Stop when the context fits:

1. Move old tool outputs that the plan no longer needs to external memory. Keep a pointer in the context.
2. Replace a long run of messages with a summary. Keep the purpose statement and the open decisions.
3. Move the summary's source messages to external memory.
4. Drop the oldest messages that remain. Use this step last, because early messages can state the purpose.

Test the overflow rule on long runs. Check that the agent still knows the goal and the open decisions after the overflow.

## Retrieval from long-term memory

- Retrieve by the current step, not only by the user's last message.
- Return the source and the date with each memory item. The agent needs the date to judge a stale fact.
- Limit the number of items returned. Measure how often the agent uses a retrieved item in its answer. A memory that is never used is a removal candidate.
