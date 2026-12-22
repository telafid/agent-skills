#!/usr/bin/env python3
"""Estimate GPU memory for the weights, gradients and optimizer states of a finetuning run.

Units are decimal GB (1 GB = 1e9 bytes). Example: 13B parameters at 16 bits is 26 GB.
Activation memory is not modeled. Pass a measured value with --activation-gb.

Usage: python3 scripts/training_memory.py --help
Standard library only. No network.
"""
import argparse
import math

BYTES_PER_GB = 1e9  # decimal GB, so 13e9 values at 2 bytes give 26 GB
GRAD_VALUES = 1  # one gradient value per trainable parameter
OPTIMIZER_STATES = {"adam": 2, "momentum": 1, "sgd": 0}  # Adam keeps two moments, momentum keeps one
DEFAULT_WEIGHT_BITS = {"full": 16, "lora": 16, "qlora": 4}  # QLoRA stores frozen weights in 4 bits
ADAPTED_MATRIX_SIDES = 2  # each adapted matrix is hidden x hidden, LoRA adds rank x (hidden + hidden)


def build_parser():
    p = argparse.ArgumentParser(
        description="Estimate finetuning memory in decimal GB: weights, gradients, optimizer states.")
    p.add_argument("--params-b", type=float, required=True, help="total parameters in billions")
    p.add_argument("--method", choices=["full", "lora", "qlora"], required=True,
                   help="full updates every weight, lora trains adapters on bf16/fp16 weights, qlora trains adapters on 4-bit weights")
    p.add_argument("--weight-bits", type=int, default=None,
                   help="bits per frozen or base weight (default: 16 for full and lora, 4 for qlora)")
    p.add_argument("--train-bits", type=int, default=16, help="bits per gradient and optimizer state value (default 16)")
    p.add_argument("--optimizer", choices=sorted(OPTIMIZER_STATES), default="adam",
                   help="optimizer, which sets the states per trainable parameter (default adam)")
    p.add_argument("--trainable-params-m", type=float, default=None,
                   help="trainable parameters in millions, overrides the count from the method")
    p.add_argument("--rank", type=int, help="LoRA rank r, for lora and qlora")
    p.add_argument("--hidden-size", type=int, help="model hidden size, for lora and qlora")
    p.add_argument("--layers", type=int, help="transformer layer count, for lora and qlora")
    p.add_argument("--modules-per-layer", type=int,
                   help="adapted matrices per layer, for example 2 for query and value, for lora and qlora")
    p.add_argument("--activation-gb", type=float, default=0.0,
                   help="measured activation memory in GB (default 0, which means not counted)")
    p.add_argument("--gpu-gb", type=float, help="device memory in GB, adds a fit verdict")
    return p


def require_positive(parser, name, value):
    if value is None:
        parser.error(f"{name} is required for this method")
    if value <= 0:
        parser.error(f"{name} must be positive, got {value}")


def main():
    parser = build_parser()
    a = parser.parse_args()

    for name, value in (("--params-b", a.params_b), ("--activation-gb", a.activation_gb),
                        ("--gpu-gb", a.gpu_gb), ("--trainable-params-m", a.trainable_params_m)):
        if value is not None and not math.isfinite(value):
            parser.error(f"{name} must be a finite number, got {value}")
    if a.params_b <= 0:
        parser.error("--params-b must be positive")
    if a.train_bits not in (8, 16, 32, 64):
        parser.error("--train-bits must be 8, 16, 32 or 64")
    if a.weight_bits is None:
        a.weight_bits = DEFAULT_WEIGHT_BITS[a.method]
    if a.weight_bits not in (2, 4, 8, 16, 32, 64):
        parser.error("--weight-bits must be 2, 4, 8, 16, 32 or 64")
    if a.activation_gb < 0:
        parser.error("--activation-gb cannot be negative")
    if a.gpu_gb is not None and a.gpu_gb <= 0:
        parser.error("--gpu-gb must be positive")

    total = a.params_b * 1e9
    lora_fields_given = any(v is not None for v in (a.rank, a.hidden_size, a.layers, a.modules_per_layer))

    if a.trainable_params_m is not None:
        if a.trainable_params_m <= 0:
            parser.error("--trainable-params-m must be positive")
        trainable = a.trainable_params_m * 1e6
        source = "from --trainable-params-m"
    elif a.method == "full":
        trainable = total
        source = "every weight is trainable"
    else:
        for name, value in (("--rank", a.rank), ("--hidden-size", a.hidden_size),
                            ("--layers", a.layers), ("--modules-per-layer", a.modules_per_layer)):
            require_positive(parser, name, value)
        adapter_per_matrix = a.rank * ADAPTED_MATRIX_SIDES * a.hidden_size
        trainable = a.layers * a.modules_per_layer * adapter_per_matrix
        source = (f"LoRA adapters: {a.layers} layers x {a.modules_per_layer} matrices x "
                  f"2 x {a.rank} x {a.hidden_size}")
    if lora_fields_given and a.method == "full":
        print("note: --rank, --hidden-size, --layers and --modules-per-layer are ignored for full finetuning")
    if trainable > total:
        parser.error(f"trainable parameters ({trainable / 1e9:.3f} B) exceed total parameters ({a.params_b} B)")

    states = OPTIMIZER_STATES[a.optimizer]
    weights_gb = total * a.weight_bits / 8 / BYTES_PER_GB
    grads_gb = trainable * GRAD_VALUES * a.train_bits / 8 / BYTES_PER_GB
    states_gb = trainable * states * a.train_bits / 8 / BYTES_PER_GB
    total_gb = weights_gb + grads_gb + states_gb + a.activation_gb

    print("Assumptions")
    print(f"  method: {a.method}")
    print(f"  total parameters: {a.params_b:.3f} B")
    print(f"  trainable parameters: {trainable / 1e9:.6f} B ({source})")
    print(f"  trainable share: {100 * trainable / total:.4f} %")
    print(f"  weight format: {a.weight_bits} bits, all frozen or base weights")
    print(f"  gradient and optimizer format: {a.train_bits} bits")
    print(f"  optimizer: {a.optimizer} ({states} states per trainable parameter)")
    print("  not counted: fp32 master weights, mixed-precision copies, quantization constants, CUDA context")
    if a.activation_gb == 0:
        print("  warning: activation memory is not counted (--activation-gb 0), so the total is a lower bound")
    else:
        print(f"  activations: {a.activation_gb:.2f} GB, measured value given")

    print("Memory (decimal GB)")
    print(f"  weights: {weights_gb:.2f}")
    print(f"  gradients: {grads_gb:.2f}")
    print(f"  optimizer states: {states_gb:.2f}")
    print(f"  gradients plus optimizer states: {grads_gb + states_gb:.2f}")
    print(f"  activations: {a.activation_gb:.2f}")
    print(f"  total: {total_gb:.2f}")

    if a.gpu_gb is not None:
        if total_gb <= a.gpu_gb:
            free = a.gpu_gb - total_gb
            qualifier = " before activations" if a.activation_gb == 0 else ""
            print(f"Verdict: fits{qualifier} on {a.gpu_gb:.1f} GB, {free:.2f} GB free")
        else:
            print(f"Verdict: does not fit on {a.gpu_gb:.1f} GB, over by {total_gb - a.gpu_gb:.2f} GB")


if __name__ == "__main__":
    main()
