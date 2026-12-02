# Project records

Resolve `founder/` from the current project root. Use the same directory across sessions and skills.

## Use saved evidence

Read `founder/facts.md` and the available files named by the skill before asking a question. Use the founder's latest statement when it changes an earlier fact. Identify the old value and its replacement in the reply.

If the request and saved records supply none of the necessary inputs, state what you found and ask for the missing items together. Stop there. For partial input, proceed where possible. Put each working assumption at the top on a line starting with `Assumption:`.

Verify outside claims against current sources and put a link beside each claim. Include the year and audience for a benchmark. Reuse dated sources when the skill calls for them. For missing evidence, write `Not found`, or label an estimate and show its calculation. Respect a request to work from supplied material only.

Use the founder's words or records for company results, quotes, customer names and team credentials. Insert a descriptive bracketed placeholder wherever proof is missing. Distinguish proposed targets from observed results.

## Save a completed deliverable

Create the directory when you have a deliverable to save. Write the latest version to the skill's named output file. For a request to revise only part of an existing document, preserve the other sections. Start the file with this comment. Use the actual skill name, date and a one-line account of the input.

```html
<!-- /founder:<skill-name> · YYYY-MM-DD · input: <request> -->
```

Use one line per fact. Record each new founder-supplied fact once in `founder/facts.md`, with the recording date and skill name. Update a superseded entry so the next reader can tell which value is current. Preserve unrelated facts. Keep calculations, proposed prices, hypotheses and targets out of this record unless the founder confirms them.

Use plain language and sentence case. Replace long dashes and promotional adjectives with specific details. In the reply, give the saved path. Mention up to two follow-on skills if they would use the result. The status skill only reads the project.

Source conventions by Emotix. [Upstream conventions](https://github.com/emotixco/claude-skills-founder/blob/ea6864c05c2f4a3666b9d6c14c550b20f35a04c9/shared/conventions.md)
