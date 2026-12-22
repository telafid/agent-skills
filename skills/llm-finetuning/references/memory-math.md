# Memory math for finetuning

Read this file when you size a finetuning run, pick a device, choose a quantization level or decide between LoRA and QLoRA. All values are decimal GB (1 GB = 1e9 bytes).

## Contents

- Weights
- Gradients and optimizer states
- Trainable parameters for LoRA
- Activations
- Bits per value and quantization
- QLoRA
- Worked examples
- Limits of the script

## Weights

Weight memory = parameters x bits / 8 bytes.

- 13B at 16 bits: 26 GB.
- 70B at 16 bits: 140 GB, for weights alone.
- 65B at 4 bits: 32.5 GB.

Weights take the same memory in full finetuning and in LoRA, because LoRA keeps the base weights frozen in the same format. Only quantization or a smaller model reduces this term.

## Gradients and optimizer states

Each trainable parameter needs one gradient value and the optimizer states:

- Adam: 2 states. Momentum: 1 state. Plain SGD: 0 states.
- Gradients plus states = trainable parameters x (1 + states) x bits / 8.

Adam at 16 bits: 13B trainable parameters need 13e9 x 3 x 2 = 78 GB. One billion trainable parameters need 6 GB.

Count trainable parameters, not total parameters. Frozen weights need no gradient.

Mixed precision adds more. Many frameworks keep an fp32 master copy of the weights and fp32 Adam states. The commonly cited count for Adam with mixed precision is about 16 bytes per trainable parameter, including the 16-bit weights and the fp32 master copy. Use that count as a check when the framework runs AMP. Use the script with `--train-bits 32` to see the fp32 optimizer side.

## Trainable parameters for LoRA

For a matrix of size n x m and rank r, LoRA adds r x (n + m) trainable parameters. The script takes each adapted matrix as hidden x hidden, so it adds 2 x r x hidden per matrix.

- Layers x matrices per layer x 2 x r x hidden gives the total.
- Example: 40 layers, query and value matrices, hidden size 5120, rank 8 gives 6.55M trainable parameters.

Use exact shapes when the matrices are not square. Grouped-query key and value projections and feedforward projections have other sizes. Compute r x (n + m) for each one and add the results.

Shrinking the adapter saves little memory. A rank 2 adapter for a 13B model took 6.55 MB in one published example, against 26 GB of base weights. Cut the base weight memory with quantization or a smaller model.

## Activations

Activations are the values that the forward pass stores for the backward pass. They grow with sequence length and batch size. In long-context or large-batch training they can exceed the weight memory.

- The script does not model them. Pass a measured value with `--activation-gb`.
- Measure with a real batch at the longest sequence length in your data. Use the peak value, not the average.
- Gradient checkpointing, also called activation recomputation, stores fewer activations and recomputes them in the backward pass. It cuts memory and adds training time. Enable it when activations are the limit and slower training is acceptable.

## Bits per value and quantization

| Format | Bytes per value |
|---|---|
| FP32 | 4 |
| FP16 or BF16 | 2 |
| INT8 or FP8 | 1 |
| INT4 or FP4 | 0.5 |

- Quantization lowers bits per value to cut weight memory. A 10B model needs 40 GB at 32 bits and 20 GB at 16 bits.
- If values overflow in FP16, use BF16. BF16 has more range bits and fewer precision bits, so it rounds more. Check the value range of your data before you convert.
- Start with post-training quantization (PTQ) of the weights. Use the framework's built-in PTQ before you write a custom scheme.
- Use quantization-aware training (QAT) only when PTQ costs too much quality and you can pay for the extra training time. QAT improves quality at low precision. It does not cut training time, and it can add to it.
- Load the weights in the format that the publisher specifies. A wrong load format can lower quality a lot.
- Measure quality and latency after each precision change. Lower precision does not always speed up inference, because format conversion adds work.

## QLoRA

QLoRA stores the frozen base weights in 4-bit NF4, converts them to BF16 for each forward and backward pass, and trains LoRA adapters in 16 bits. A paged optimizer moves optimizer memory to host RAM when the GPU runs out of space. The original report fits a 65B model on one 48 GB GPU.

- Use QLoRA when the base weights do not fit with LoRA.
- Expect slower training than LoRA on 16-bit weights, because of the conversions.
- The script does not count the quantization constants or the paging buffers. Leave a margin of a few GB.
- CPU offloading moves memory to host RAM. Use it only as a fallback, and measure the speed cost.

## Worked examples

| Case | Weights (GB) | Gradients plus states (GB) | Note |
|---|---|---|---|
| 13B, full, Adam, 16 bits | 26.00 | 78.00 | Weights plus states need 104 GB before activations |
| 7B, full, Adam, 16 bits | 14.00 | 42.00 | Needs about 56 GB before activations |
| 13B, LoRA rank 8, query and value, hidden 5120, 40 layers | 26.00 | 0.04 | 6.55M trainable parameters |
| 65B, QLoRA rank 64, 4 matrices, hidden 8192, 80 layers | 32.50 | 2.01 | 0.34B trainable parameters, activations not counted |

## Limits of the script

- It uses one value for the bit width of the optimizer states and gradients (`--train-bits`).
- It counts no activations unless you pass them.
- It counts no fp32 master weights, no framework buffers and no CUDA context.
- It treats each LoRA matrix as square, unless you pass `--trainable-params-m` with an exact count.

Report the script result as a lower bound. Add the margin that your framework needs before you request hardware.
