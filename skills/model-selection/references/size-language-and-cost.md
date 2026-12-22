# Size, language and cost fit

Read this file in step 5 of the workflow, when you check whether a candidate fits the hardware, the language and the budget.

## Memory floor

- Minimum memory in bytes is parameters times bytes per parameter. A 7B model at 2 bytes per parameter (16 bit weights) needs at least 14 GB of GPU memory.
- Use the floor only to rule out hardware. Real use needs more memory for the context and the runtime. Plan with a margin.
- Common GPU memory sizes are 16, 24, 48 and 80 GB. For a self-hosted model, choose the largest size that fits your GPUs with the margin, unless a smaller size passes your tests at lower cost.
- Context length raises memory use. It does not change the parameter count.

## Reading a model configuration

- Compare models by four values: number of blocks, model dimension, feedforward dimension and vocabulary size. Do not compare models by name alone.
- Check that the head count times the head dimension equals the model dimension. A mismatch means you read the wrong field.
- Check the position count and the context limit together. The position count sets the naive maximum context. Some methods extend context without new positions, so test the claimed limit.
- A context window claim does not prove good long-context results. Test long inputs with your own data.

## Architecture choices

- Transformers dominate language models. Their attention cost grows with the square of the sequence length, and their memory for keys and values grows with the sequence length.
- State space models and hybrid models can help when context length or memory is the main limit. Test their quality on long inputs before you adopt them.
- Judge any new architecture by its results at production scale and on your production hardware.

## Mixture of experts and sparse models

- A mixture-of-experts model stores all experts in memory. It runs only some experts for each token.
- Example: an 8-expert model with 46.7B total parameters and 12.9B active parameters per token runs at the speed of a 12.9B dense model. It still needs memory for all 46.7B parameters.
- For a sparse model, compare non-zero parameters and compute, not the total count.

## Size and data

- Compare parameters, training tokens and training compute together. Within one model family, a larger model usually performs better. Across generations, use benchmarks.
- Test a larger model on your task before you assume it wins.
- Gains near the top cost much more than the early gains. Compare the cost of a larger model with the quality it adds on your tests.
- A large model trained on too little data can perform worse than a smaller model trained on more data. Compare size and tokens before you judge a model.
- If you serve many requests, count inference cost in the size choice. A smaller model that holds quality can cost less over its life.

## Language fit

- A model learns only what its training data contains. Languages with little training data give weaker results.
- English dominates most web training data. Treat every other language as a risk until you test it.
- English benchmark scores do not prove quality in other languages. Run your evaluation in each target language.
- Safety behavior can differ by language. Run safety tests in each language you serve.
- Translate-answer-translate-back pipelines lose information. Avoid them when relation, politeness or tone matters. Test the translated output before you use it.

## Token count and cost by language

- Latency and API cost scale with input and output tokens. The same content can need several times more tokens in one language than in English.
- Count the tokens with the tokenizer of each candidate model, not with a word count.
- Use the token counts to estimate cost, latency and context fit for each language.

## Domain fit

- General models do well in common domains such as code, law, science and business, if their training data covered them.
- For a domain with rare or private data, such as protein sequences, medical scans or internal contracts, general models often fail. Plan the data before you expect accuracy.
- Test a general model on your domain before you consider a specialized model.

## Latency and limits

- Output tokens drive total latency. Each output token needs one sequential decoding step. Cap the output length before you reject a model for latency.
- Time to first token depends on the input length and the prefill step.
- Write a hard limit and an ideal target for each criterion. Treat only a true must-have as a hard limit.
- Filter on hard limits first. Rank the remaining candidates by quality. Then compare cost.
