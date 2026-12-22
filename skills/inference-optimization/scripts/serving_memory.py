#!/usr/bin/env python3
"""Estimate serving memory for a transformer LLM and its decode speed ceiling.

Weights = params x weight bits / 8 bytes.
KV cache per sequence = 2 x context x layers x kv heads x head dim x kv bits / 8 bytes.
All sizes are decimal GB (1 GB = 1e9 bytes). Standard library only. Needs no network.

Run: python3 serving_memory.py --help
"""
import argparse
import math
import sys

# Keys and values: the cache stores one key vector and one value vector per layer and head.
KV_VECTORS = 2
# Vendors quote memory in decimal GB, so the script does too. A GiB is 2**30 bytes.
BYTES_PER_GB = 1e9


def pos_float(text):
    try:
        value = float(text)
    except ValueError:
        raise argparse.ArgumentTypeError(f"not a number: {text}")
    if not math.isfinite(value) or value <= 0:
        raise argparse.ArgumentTypeError(f"must be a positive number: {text}")
    return value


def pos_int(text):
    try:
        value = int(text)
    except ValueError:
        raise argparse.ArgumentTypeError(f"not an integer: {text}")
    if value < 1:
        raise argparse.ArgumentTypeError(f"must be 1 or more: {text}")
    return value


def fraction(text):
    try:
        value = float(text)
    except ValueError:
        raise argparse.ArgumentTypeError(f"not a number: {text}")
    if not 0 <= value < 1:
        raise argparse.ArgumentTypeError(f"must be at least 0 and below 1: {text}")
    return value


def bits_value(text):
    value = pos_float(text)
    if value > 32:
        raise argparse.ArgumentTypeError(f"bits must be 32 or fewer: {text}")
    return value


def parse_args(argv):
    p = argparse.ArgumentParser(
        description="Estimate weight and KV cache memory, the concurrency limit and the decode ceiling.")
    p.add_argument("--params-b", type=pos_float, required=True, help="parameters in billions")
    p.add_argument("--weight-bits", type=bits_value, default=16.0, help="bits per weight (default 16)")
    p.add_argument("--layers", type=pos_int, required=True, help="transformer layers")
    p.add_argument("--kv-heads", type=pos_int, required=True,
                   help="key-value heads (equals attention heads for multi-head attention)")
    p.add_argument("--head-dim", type=pos_int, required=True, help="dimension of one head")
    p.add_argument("--context", type=pos_int, required=True, help="tokens per sequence")
    p.add_argument("--batch", type=pos_int, default=1, help="sequences held at once (default 1)")
    p.add_argument("--kv-bits", type=bits_value, default=16.0, help="bits per cached value (default 16)")
    p.add_argument("--gpu-gb", type=pos_float, required=True, help="memory per device in GB")
    p.add_argument("--gpu-count", type=pos_int, default=1, help="devices that hold the model (default 1)")
    p.add_argument("--reserve", type=fraction, default=0.1,
                   help="fraction of memory kept free for activations and runtime (default 0.1)")
    p.add_argument("--bandwidth-gbs", type=pos_float, default=None,
                   help="memory bandwidth per device in GB/s, for the decode ceiling")
    return p.parse_args(argv)


def main(argv):
    a = parse_args(argv)
    bytes_per_value_w = a.weight_bits / 8
    bytes_per_value_kv = a.kv_bits / 8

    weights_gb = a.params_b * bytes_per_value_w
    kv_per_seq_gb = (KV_VECTORS * a.context * a.layers * a.kv_heads * a.head_dim
                     * bytes_per_value_kv / BYTES_PER_GB)
    kv_batch_gb = kv_per_seq_gb * a.batch
    total_gb = a.gpu_gb * a.gpu_count
    usable_gb = total_gb * (1 - a.reserve)
    need_gb = weights_gb + kv_batch_gb

    print("Assumptions")
    print(f"  decimal GB (1 GB = 1e9 bytes); weights at {a.weight_bits:g} bits, KV cache at {a.kv_bits:g} bits")
    print(f"  usable memory = {a.gpu_gb:g} GB x {a.gpu_count} device(s) x (1 - {a.reserve:g} reserve) = {usable_gb:.2f} GB")
    print("  the model is split evenly over the devices; activations are covered by the reserve")
    print()
    print(f"Weights: {weights_gb:.2f} GB")
    print(f"KV cache per sequence at context {a.context}: {kv_per_seq_gb:.3f} GB")
    print(f"KV cache at batch {a.batch}: {kv_batch_gb:.2f} GB")
    print(f"Total at batch {a.batch}: {need_gb:.2f} GB")

    if weights_gb > usable_gb:
        max_seqs = 0
        verdict = f"does not fit: weights alone need {weights_gb:.2f} GB, usable is {usable_gb:.2f} GB"
    else:
        max_seqs = int((usable_gb - weights_gb) // kv_per_seq_gb)
        if need_gb <= usable_gb:
            verdict = f"fits: {usable_gb - need_gb:.2f} GB free at batch {a.batch}"
        else:
            verdict = f"does not fit at batch {a.batch}: over by {need_gb - usable_gb:.2f} GB"
    print(f"Max concurrent sequences at full context: {max_seqs}")
    print(f"Verdict: {verdict}")

    if a.bandwidth_gbs is not None:
        total_bw = a.bandwidth_gbs * a.gpu_count
        ceiling = total_bw / weights_gb
        print()
        print("Decode ceiling (upper limit)")
        print(f"  bandwidth used = {a.bandwidth_gbs:g} GB/s x {a.gpu_count} device(s) = {total_bw:g} GB/s")
        print("  each token reads all weights once at batch 1; KV reads and overhead are ignored")
        print(f"  ceiling = {total_bw:g} / {weights_gb:.2f} = {ceiling:.1f} tokens/s")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main(sys.argv[1:]))
    except BrokenPipeError:
        sys.exit(0)
