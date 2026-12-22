#!/usr/bin/env python3
"""Compute tail latency, SLO attainment and goodput from one row per request.

Input CSV columns: ttft_ms, tpot_ms (required); start_s, output_tokens (optional).
Percentiles use the nearest-rank method. Goodput counts the requests that meet both SLOs
per second. Standard library only. Needs no network.

Run: python3 goodput.py --help
"""
import argparse
import csv
import math
import sys

REQUIRED = ("ttft_ms", "tpot_ms")
PERCENTILES = (50, 90, 95, 99)


class InputError(Exception):
    pass


def pos_float(text):
    try:
        value = float(text)
    except ValueError:
        raise argparse.ArgumentTypeError(f"not a number: {text}")
    if not math.isfinite(value) or value <= 0:
        raise argparse.ArgumentTypeError(f"must be a positive number: {text}")
    return value


def parse_args(argv):
    p = argparse.ArgumentParser(description="Report p50/p90/p95/p99, SLO attainment and goodput.")
    p.add_argument("csv_path", help="CSV file with one row per request")
    p.add_argument("--ttft-slo-ms", type=pos_float, required=True, help="TTFT target in ms")
    p.add_argument("--tpot-slo-ms", type=pos_float, required=True, help="TPOT target in ms")
    p.add_argument("--duration-s", type=pos_float, default=None,
                   help="length of the measured run in seconds; overrides the start_s window")
    return p.parse_args(argv)


def number(row, column, n, path):
    raw = (row.get(column) or "").strip()
    try:
        value = float(raw)
    except ValueError:
        raise InputError(f"{path}:{n}: {column} is not a number: {raw!r}")
    if not math.isfinite(value) or value < 0:
        raise InputError(f"{path}:{n}: {column} must be 0 or more: {raw!r}")
    return value


def read_rows(path):
    try:
        # utf-8-sig drops the byte order mark that spreadsheet exports add to the header.
        handle = open(path, newline="", encoding="utf-8-sig")
    except OSError as exc:
        raise InputError(f"cannot open {path}: {exc.strerror}")
    with handle:
        reader = csv.DictReader(handle)
        header = [h.strip() for h in (reader.fieldnames or [])]
        reader.fieldnames = header
        missing = [c for c in REQUIRED if c not in header]
        if missing:
            raise InputError(f"{path}: missing column(s) {', '.join(missing)}")
        has_start = "start_s" in header
        has_tokens = "output_tokens" in header
        rows = []
        for n, row in enumerate(reader, 2):  # line 1 is the header
            if None in row:
                raise InputError(f"{path}:{n}: more values than header columns")
            if not any((v or "").strip() for v in row.values()):
                continue
            item = {
                "ttft": number(row, "ttft_ms", n, path),
                "tpot": number(row, "tpot_ms", n, path),
            }
            if has_start:
                item["start"] = number(row, "start_s", n, path)
            if has_tokens:
                item["tokens"] = number(row, "output_tokens", n, path)
            rows.append(item)
    if not rows:
        raise InputError(f"{path}: no data rows")
    return rows, has_start, has_tokens


def nearest_rank(sorted_values, p):
    """Return the value at rank ceil(p x n / 100). Integer math avoids float rounding."""
    n = len(sorted_values)
    rank = (p * n + 99) // 100
    return sorted_values[min(max(rank, 1), n) - 1]


def window_seconds(args, rows, has_start):
    if args.duration_s is not None:
        return args.duration_s, "--duration-s"
    if not has_start:
        return None, "no duration: pass --duration-s or add a start_s column"
    starts = [r["start"] for r in rows]
    span = max(starts) - min(starts)
    if span <= 0:
        return None, "start_s values span no time: pass --duration-s"
    return span, "last start_s minus first start_s"


def main(argv):
    args = parse_args(argv)
    rows, has_start, has_tokens = read_rows(args.csv_path)
    n = len(rows)

    ttft_sorted = sorted(r["ttft"] for r in rows)
    tpot_sorted = sorted(r["tpot"] for r in rows)
    ttft_miss = sum(1 for r in rows if r["ttft"] > args.ttft_slo_ms)
    tpot_miss = sum(1 for r in rows if r["tpot"] > args.tpot_slo_ms)
    both_ok = sum(1 for r in rows if r["ttft"] <= args.ttft_slo_ms and r["tpot"] <= args.tpot_slo_ms)

    print("Assumptions")
    print(f"  nearest-rank percentiles over {n} request(s)")
    print(f"  SLO: TTFT <= {args.ttft_slo_ms:g} ms and TPOT <= {args.tpot_slo_ms:g} ms (both must hold)")
    window, source = window_seconds(args, rows, has_start)
    if window is not None:
        print(f"  measured window: {window:g} s ({source})")
    print()
    print("Latency (ms)")
    print("  percentile   TTFT        TPOT")
    for p in PERCENTILES:
        print(f"  p{p:<10d} {nearest_rank(ttft_sorted, p):<11.1f} {nearest_rank(tpot_sorted, p):.1f}")
    print(f"  mean         {sum(r['ttft'] for r in rows) / n:<11.1f} {sum(r['tpot'] for r in rows) / n:.1f}")
    print()
    print("SLO attainment")
    print(f"  meet both targets: {both_ok} of {n} ({100 * both_ok / n:.1f}%)")
    print(f"  TTFT misses: {ttft_miss} of {n} ({100 * ttft_miss / n:.1f}%)")
    print(f"  TPOT misses: {tpot_miss} of {n} ({100 * tpot_miss / n:.1f}%)")
    if ttft_miss == tpot_miss:
        print("  failing target: tie, both targets miss equally often")
    else:
        worse = "TTFT" if ttft_miss > tpot_miss else "TPOT"
        print(f"  failing target: {worse} misses more often")

    if window is not None:
        print()
        print("Rates")
        print(f"  goodput: {both_ok / window:.3f} requests/s ({both_ok} / {window:g} s)")
        print(f"  throughput: {n / window:.3f} requests/s (all requests)")
        if has_tokens:
            total_tokens = sum(r["tokens"] for r in rows)
            print(f"  output throughput: {total_tokens / window:.1f} tokens/s")
    else:
        print()
        print("Rates")
        print(f"  goodput not computed: {source}")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main(sys.argv[1:]))
    except InputError as exc:
        print(f"goodput.py: error: {exc}", file=sys.stderr)
        sys.exit(2)
    except BrokenPipeError:
        sys.exit(0)
