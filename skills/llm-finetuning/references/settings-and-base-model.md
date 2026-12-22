# Settings and base model

Read this file when you choose the base model, run the first experiments, set the learning rate, batch size or epochs, or read a loss curve.

## Contents

- Base model choice
- Progression path
- Switching base models
- Learning rate
- Batch size
- Epochs and validation loss
- Loss curve patterns
- Prompt loss weight

## Base model choice

1. Pick the strongest model that you can afford to run for the feasibility test. A weaker model is likely to perform worse on the same data.
2. Pick a post-trained model for chat or instruction tasks. Use a raw base model only when you need full control of the output style and you plan a supervised pass.
3. Test a strong general model on your eval set with prompts before you train. If it passes, stop. Do not finetune for a gain that prompting already gives.
4. Test weaker or smaller models against the strong benchmark after the first run passes. Keep the smallest model that meets the gate.

## Progression path

Run the steps in this order. Each step has its own cost and its own check.

1. Test the code on the cheapest, fastest model. Check that the run finishes, the checkpoints save and the eval runs.
2. Test the data on a middling model. If training loss does not fall as the data grows, check the data pipeline before you change hyperparameters.
3. Run more experiments on the best model that you can afford.
4. Train each candidate. Plot cost against the eval score, then pick the point that meets the gate at the lowest cost.

## Switching base models

Before a new base model arrives, write the rule for switching:

- The eval gain that justifies a switch, stated as a number on the primary metric.
- The cost of running the data and the training again on the new base.
- The ongoing cost of the new serving stack.

Run the same eval pipeline on each new base. Switch only when the candidate passes the rule on the same items. Skip a switch when its gain is smaller than the retraining cost.

## Learning rate

- Search between 1e-7 and 1e-3 when you have no prior run.
- Start from a value between 0.1 and 1 times the final pre-training rate, when the publisher gives one.
- LoRA often needs a higher rate than full finetuning. Search the upper part of the range for LoRA.
- Compare several values on a log scale. Compare them on validation loss and on the eval set.
- Use a schedule when the curve needs a high rate at the start and a low rate at the end.

## Batch size

- Batches below about 8 examples can train unstably. When the loss is unstable at that size, raise the effective batch size first.
- Hardware sets the largest batch that fits. Use gradient accumulation to reach the effective batch size. Accumulation combines the gradients of several micro-batches before one weight update.
- Keep the effective batch size fixed when you compare learning rates. Otherwise the comparison mixes two changes.

## Epochs and validation loss

- An epoch is one pass over the training data.
- Millions of examples may need only 1 or 2 epochs. Thousands of examples may gain from 4 to 10 epochs.
- Watch validation loss at each checkpoint. Keep the checkpoint with the lowest validation loss, or the best eval score, not the last one.
- Stop when validation loss rises while training loss still falls. The model is overfitting.

## Loss curve patterns

| Pattern | Likely cause | Action |
|---|---|---|
| Training and validation loss fall together | Learning works | Continue, then check the eval set |
| Training loss falls, validation loss rises | Overfitting | Cut epochs, use the earlier checkpoint, or add data |
| Loss fluctuates from step to step | Learning rate too high | Lower the rate or raise the effective batch size |
| Loss falls slowly and stays smooth | Learning rate too low | Raise the rate, within the search range |
| Loss stays flat from the first steps | Trainable count is wrong, or the labels or prompt format do not match | Check the trainable count and a few examples |
| Training loss does not fall as data grows | Data problem or pipeline bug | Check the data before you tune hyperparameters |

A falling loss does not show better behavior. Run the eval set on each checkpoint before you choose one.

## Prompt loss weight

In instruction finetuning, the loss covers both the prompt tokens and the response tokens. Users supply the prompts at inference, so the response matters more for training.

- 100% weights prompt tokens the same as response tokens.
- 0% trains on responses only.
- 10% is the default. Keep it unless you have a reason to change how much the model learns from prompts.
