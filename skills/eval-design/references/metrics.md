# Metric guide

Choose the primary metric from the cost of each error. Add guardrails for what must not get worse. Always report a baseline on the same items.

## Classification and labeling

| Situation | Primary metric | Watch for |
|---|---|---|
| Balanced classes, equal error cost | Accuracy | Report it with a confidence interval |
| Rare positive class | Precision and recall at a chosen threshold, or average precision | Accuracy near the base rate means nothing. Report the base rate |
| False positives cost more | Precision at a fixed recall, or recall at a fixed precision | Fix the operating point before you compare systems |
| Many classes with different sizes | Macro F1 and per-class recall | Micro averages hide small classes |
| Model gives probabilities that drive decisions | Brier score, expected calibration error | A model can rank well and still give wrong probabilities |

## Retrieval and ranking

| Situation | Primary metric | Watch for |
|---|---|---|
| The answer needs one relevant item in the top k | Recall@k or hit rate@k | Choose k from the number of chunks that the generator reads |
| Order in the top results matters | nDCG@k or MRR | Graded relevance labels need guidelines |
| RAG retrieval step | Recall@k of the gold passages, then context precision | Label gold passages before you change the chunker, or labels drift |

## Generation

| Situation | Primary metric | Watch for |
|---|---|---|
| A short correct answer exists | Exact match after normalization, or a programmatic check | Normalize numbers, units, case and spaces |
| Extraction into fields | Field-level precision and recall | Count a missing field and a wrong field as different errors |
| Answer must follow a source (RAG, summaries) | Faithfulness: share of claims that the source supports | Grade claim by claim. One overall score hides one false claim |
| Open answers, quality is subjective | Pairwise win rate against the baseline, from calibrated judges or people | Report ties. Swap positions to control order bias |
| Translation or style with references | Human or judge preference first. Use BLEU, ROUGE or chrF only as a cheap trend signal | N-gram overlap rewards copying the reference wording |
| Code generation | Pass rate on hidden unit tests (pass@1, or pass@k with k stated) | Tests that are too weak give false passes |

## Agents and tool use

| Situation | Primary metric | Watch for |
|---|---|---|
| Task with a checkable end state | Task success from the final state of the environment | Do not grade only the agent's own claim of success |
| Tool calls must be correct | Share of calls with valid tool name and arguments, and share of harmful calls | Track harmful or destructive calls as a guardrail with a target of zero |
| Efficiency matters | Steps, tokens, cost and time per successful task | A cheaper agent that fails more is not cheaper |
| Many runs per task differ | Success rate over n runs per task, and pass^k (all k runs pass) for reliability | Report n |

## Guardrails to consider

- Latency at the 50th and 95th percentile.
- Cost per item.
- Format or parse error rate.
- Refusal rate on safe requests, and failure rate on a safety set.
- Score on the costly-case set.
