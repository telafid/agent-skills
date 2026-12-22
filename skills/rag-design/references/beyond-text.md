# Long context, tables and images

Read this file when you decide between RAG and a long prompt, when the corpus has per-user access rules, or when the answers come from tables or images.

## Long context or RAG

- Long context does not remove the need for retrieval. Cost and latency grow with prompt length. Extra text can also pull the model toward the wrong part of the input.
- Retrieve the relevant chunks even when the model accepts a large input. Use the whole-corpus prompt only when the test below says so.
- When the corpus is small, compare two systems on the labeled queries: the whole corpus in the prompt, and RAG. Compare the score, cost and latency.
- Anthropic guidance from 2024 says a knowledge base under about 200,000 tokens can go in the prompt with no RAG. Check the current limit for the target model before you use this figure.
- Place key instructions and key facts at the start or end of a long prompt. Models follow these positions better than the middle.

Needle test. Run it before you rely on a long prompt:

1. Write a random fact that the model cannot know, such as a made-up code. Use private data, not public text.
2. Insert the fact at several depths of a long prompt, for example at the start, middle and end.
3. Vary the prompt length. Ask the model to return the fact.
4. If recall falls as the prompt grows, shorten the prompt or use RAG.

## Per-user data

- Put the user filter in the retrieval query. Do not rely on the prompt to hide other users' chunks.
- Keep shared rules in the system instructions. Retrieve only the facts that belong to the current user.
- Test the filter with a query from one user that matches a chunk of another user. The chunk must not appear.

## Tables

Pick the method from the question type:

| Question type | Method |
|---|---|
| Lookup of one value or one row | Chunk the table by row or by small row groups. Repeat the header row in each chunk |
| Aggregate: total, count, average, maximum | Text-to-SQL pipeline (below). Text retrieval cannot add up rows |

Text-to-SQL pipeline:

1. Generate SQL from the user query and the schemas of the tables.
2. Run the SQL. Use a read-only database user, a row limit and a time limit.
3. Generate the answer from the query result, not from the raw schema.

Rules for this pipeline:

- Add a table selection step first when the schemas of all tables do not fit in the context. The step predicts which tables the query needs. Then generate SQL from the selected schemas only.
- Test the generated SQL on labeled questions. Compare the numbers with a reference query that a person wrote.
- Do not run generated SQL against a production database with write rights.

## Images and other media

- For simple image search, index the captions and metadata as text. Use normal text retrieval on them.
- For a match by visual content, use a multimodal embedding model. It embeds text and images in one vector space, such as CLIP.
- Embed all images and all queries with that same multimodal model. Mixing models gives meaningless distances.
- Pass retrieved images to a generator only if the generator accepts image input. Check the model documentation for the input types it supports.
