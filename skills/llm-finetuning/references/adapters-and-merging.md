# Adapters, serving and model merging

Read this file when you choose LoRA settings, decide how to serve adapters, or combine several finetuned models.

## Contents

- LoRA update and settings
- Target matrices under a budget
- Merge or serve adapters separately
- Storage for many variants
- Merging methods
- Other adapter families

## LoRA update and settings

LoRA trains two small matrices, A (n x r) and B (r x m), and keeps the base matrix W frozen. The effective weight is W' = W + (alpha / r) x A B.

- Choose the rank r. Start from 4 to 64. Raise it only when validation results improve.
- Choose alpha. Start with an alpha to r ratio between 1:8 and 8:1. A small rank often needs a larger alpha. Tune the pair (r, alpha) by experiment.
- Choose the target matrices. Start with the query and value projections. Add the feedforward projections when memory allows, and compare against an attention-only run.
- Raise the rank above 64 only when validation results improve. The LoRA authors found that a higher rank did not raise quality, though some practitioners found a high rank best on their tasks.

## Target matrices under a budget

When the parameter budget is fixed, spread it across matrices instead of putting a large rank on one matrix. In one published GPT-3 budget test, rank 2 on four matrices beat rank 8 on one matrix. Use the script to check the count for each option before you train.

## Merge or serve adapters separately

- Merge A and B into W when you serve one finetuned model. Inference then runs at the base model speed.
- Keep W, A and B apart when you serve many variants on one base. Load one adapter per task or per customer. The serving stack must support multi-LoRA loading.

## Storage for many variants

- A merged variant stores the full model again. N merged variants cost N full copies of the model.
- A shared base plus N adapters stores the base once and N small adapters.
- Adapter size per matrix is r x (n + m) values. A 4096 x 4096 matrix at rank 8 gives 8 x 8192 = 65,536 values, against 16.8M values for the full matrix.

Write the storage count for your model and your N before you choose the mode.

## Merging methods

Model merging combines several models into one without a training pass. It needs no GPU, which helps small teams. Test the merged model against each parent on your own task. A merge can beat each parent, but it can also lose a skill that one parent had.

| Method | Use when | Rule |
|---|---|---|
| Weighted average | Models share one base | Merge(A, B) = (w_A W_A + w_B W_B) / (w_A + w_B). Rescale models with very different parameter scales first. |
| Model soup | Several finetunes of one base | Average the whole finetuned models. Inference time stays the same. |
| Task vector | You want to add or remove a skill | Task vector = finetuned weights minus base weights. Add vectors to combine skills. Subtract one to remove a behavior. |
| SLERP | Exactly two models | Interpolate on the sphere. A factor below 0.5 favors the first model. Chain calls for more models. |
| TIES or DARE pruning | Many task vectors | Reset most task-vector values to the base before the merge. TIES keeps the values with the largest magnitude. DARE drops values at random. Keeping about 20% of the values gave results close to the full set in one published study. Pruning aims at quality, not memory. |
| Layer stacking | You need a new size or architecture | Stacked models usually need a finetuning pass after the merge. |
| Sparse upcycling | You want a mixture-of-experts model | Copy the dense layers, add a router, then train the router and the copies. |
| Depthwise scaling | You need a bigger model than you can train from scratch | Total layers = 2L - k, where k layers are summed and the rest are stacked. Train toward the target after the change. |
| Concatenation | Avoid unless the gain is large | The rank of two adapters adds up (r1 + r2). It saves no memory over separate models. |

Rules for merging:

- Average only models that share a base. Models from different bases usually produce a broken merge.
- Prune task vectors before you merge many models.
- Avoid sequential finetuning when earlier tasks must keep their quality. Each new round can cause catastrophic forgetting. Finetune the tasks in parallel from the same base, then merge.
- Use ensembling instead of merging when each model must stay intact. An ensemble runs every model on each request, so inference cost rises.

## Other adapter families

- Additive adapters add small layers inside each block. In one BERT study, they reached within 0.4% of full finetuning on GLUE with 3% of the parameters. They add layers to the forward pass, so inference slows.
- Soft prompts add learned vectors to the input. Prompt tuning adds them at the input only. Prefix tuning adds them at every layer. The architecture stays the same.
- IA3 scales activations with small vectors and suits batches that mix several tasks.
- Choose the family by whether you can add layers at serving time. If latency matters, choose a method that adds no layers after merging, such as LoRA.
