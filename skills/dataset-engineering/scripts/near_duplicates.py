#!/usr/bin/env python3
"""Find exact and near-duplicate records in a JSONL dataset.

Method: normalize the text, group exact copies by hash, then find near copies
with word shingles, MinHash and LSH banding. Each candidate pair is confirmed
with the exact Jaccard score of its shingle sets. Records are clustered with
union-find. The input file is never changed. Standard library only, no network.

Run: python3 scripts/near_duplicates.py data/train.jsonl --field prompt --field response
"""
import argparse
import hashlib
import json
import os
import random
import sys
import unicodedata
from collections import defaultdict

NUM_PERM = 120             # Many divisors, so band and row splits can be tuned.
MERSENNE = (1 << 61) - 1   # Prime modulus for the MinHash permutations.
RECALL_TARGET = 0.99       # Minimum chance that a pair at the threshold becomes a candidate.
MISSING = object()


def fail(msg):
    print(f"error: {msg}", file=sys.stderr)
    sys.exit(2)


def get_path(obj, path):
    """Follow a dotted path through dicts and list indexes. Return MISSING if absent."""
    for part in path.split("."):
        if isinstance(obj, dict) and part in obj:
            obj = obj[part]
        elif isinstance(obj, list) and part.isdigit() and int(part) < len(obj):
            obj = obj[int(part)]
        else:
            return MISSING
    return obj


def content_text(content):
    if content is None:
        return ""
    if isinstance(content, str):
        return content
    if isinstance(content, list):  # multimodal parts: keep the text parts only
        return "\n".join(p["text"] for p in content
                         if isinstance(p, dict) and isinstance(p.get("text"), str))
    fail(f"message content has type {type(content).__name__}, expected string or list")


def to_text(value, where):
    if value is None:  # JSON null counts as empty text
        return ""
    if isinstance(value, str):
        return value
    if isinstance(value, list):  # a list of messages, each with a content field
        out = []
        for m in value:
            if isinstance(m, str):
                out.append(m)
            elif isinstance(m, dict):
                out.append(content_text(m.get("content")))
            else:
                fail(f"{where}: list item is not a message object")
        return "\n".join(out)
    fail(f"{where}: field must be a string or a list of messages")


def normalize(text):
    """Lower case, map punctuation and symbols to spaces, collapse white space."""
    text = unicodedata.normalize("NFKC", text).casefold()
    kept = [c if unicodedata.category(c)[0] in "LN" else " " for c in text]
    return " ".join("".join(kept).split())


def shingles(norm, k):
    """Return a set of 64-bit hashes of word k-grams. Short texts give one shingle."""
    words = norm.split()
    if len(words) < k:
        grams = [norm]
    else:
        grams = [" ".join(words[i:i + k]) for i in range(len(words) - k + 1)]
    # blake2b is stable across runs, unlike hash(). 64 bits make collisions rare.
    return {int.from_bytes(hashlib.blake2b(g.encode("utf-8"), digest_size=8).digest(), "big")
            for g in grams}


def minhash_params(seed):
    rng = random.Random(seed)
    return [(rng.randrange(1, MERSENNE), rng.randrange(0, MERSENNE)) for _ in range(NUM_PERM)]


def signature(hashes, params):
    return tuple(min((a * x + b) % MERSENNE for x in hashes) for a, b in params)


def choose_bands(threshold):
    """Pick the largest row count r whose LSH recall at the threshold stays >= RECALL_TARGET.

    Recall for one pair with Jaccard s is 1 - (1 - s**r) ** b, where b = NUM_PERM / r.
    Recall falls as r grows, so the largest valid r gives the fewest false candidates.
    The exact Jaccard check removes the false candidates that remain.
    """
    best = (NUM_PERM, 1, 1 - (1 - threshold) ** NUM_PERM)  # fallback: any shared band
    for r in range(1, NUM_PERM + 1):
        if NUM_PERM % r:
            continue
        b = NUM_PERM // r
        recall = 1 - (1 - threshold ** r) ** b
        if recall >= RECALL_TARGET:
            best = (b, r, recall)
    return best


def load(path, fields, source):
    items, missing = [], 0
    try:
        fh = open(path, encoding="utf-8", newline="")
    except OSError as e:
        fail(f"cannot read {path}: {e.strerror}")
    with fh:
        for n, raw in enumerate(fh, 1):
            if not raw.strip():
                continue
            try:
                rec = json.loads(raw)
            except json.JSONDecodeError as e:
                fail(f"{path} line {n}: invalid JSON ({e.msg})")
            if not isinstance(rec, dict):
                fail(f"{path} line {n}: record is not a JSON object")
            parts, complete = [], True
            for f in fields:
                v = get_path(rec, f)
                if v is MISSING:
                    complete = False
                    break
                parts.append(to_text(v, f"{path} line {n} field '{f}'"))
            if not complete:
                missing += 1  # a record with a missing field counts as empty text
            text = "\n".join(parts) if complete else ""
            items.append({"line": n, "source": source, "raw": raw,
                          "norm": normalize(text)})
    return items, missing


def main():
    ap = argparse.ArgumentParser(description="Find exact and near-duplicate JSONL records.")
    ap.add_argument("input", help="JSONL file to check. It is never changed.")
    ap.add_argument("--field", action="append", required=True,
                    help="dotted path to the text, for example messages or prompt.text. "
                         "Repeat to join several fields. A list of messages uses their content.")
    ap.add_argument("--shingle", type=int, default=3, help="words per shingle (default 3)")
    ap.add_argument("--threshold", type=float, default=0.8,
                    help="exact Jaccard score that makes a near-duplicate (default 0.8)")
    ap.add_argument("--seed", type=int, default=1, help="MinHash seed (default 1)")
    ap.add_argument("--top", type=int, default=5, help="clusters to print (default 5)")
    ap.add_argument("--against", help="second JSONL file, such as the test set. Reports overlap only.")
    ap.add_argument("--out", help="write the input with one record per cluster to this path")
    ap.add_argument("--drop-overlap", action="store_true",
                    help="with --against and --out, also drop input records that match the other file")
    args = ap.parse_args()
    if args.drop_overlap and not (args.against and args.out):
        fail("--drop-overlap needs both --against and --out")

    if not 0 < args.threshold <= 1:
        fail("--threshold must be above 0 and at most 1")
    if args.shingle < 1:
        fail("--shingle must be at least 1")
    if args.top < 0:
        fail("--top must be 0 or more")
    in_abs = os.path.abspath(args.input)
    if args.against and os.path.abspath(args.against) == in_abs:
        fail("--against must be a different file from the input")
    if args.out:
        protected = {in_abs} | ({os.path.abspath(args.against)} if args.against else set())
        if os.path.abspath(args.out) in protected:
            fail("--out must not be the input or the --against file")

    src, missing0 = load(args.input, args.field, 0)
    oth, missing1 = load(args.against, args.field, 1) if args.against else ([], 0)
    items = src + oth

    # Exact groups: one representative per normalized text.
    rep_of, reps = {}, []
    for idx, it in enumerate(items):
        if not it["norm"]:
            continue
        key = hashlib.sha256(it["norm"].encode("utf-8")).hexdigest()
        if key not in rep_of:
            rep_of[key] = len(reps)
            reps.append({"norm": it["norm"], "members": []})
        reps[rep_of[key]]["members"].append(idx)

    # Near groups: MinHash signatures, LSH buckets, then exact Jaccard confirmation.
    bands, rows, recall = choose_bands(args.threshold)
    params = minhash_params(args.seed)
    buckets = defaultdict(list)
    for rid, rep in enumerate(reps):
        rep["sh"] = shingles(rep["norm"], args.shingle)
        sig = signature(rep["sh"], params)
        for band in range(bands):
            buckets[(band, sig[band * rows:(band + 1) * rows])].append(rid)
    candidates = set()
    for ids in buckets.values():
        for i in range(len(ids)):
            for j in range(i + 1, len(ids)):
                candidates.add((ids[i], ids[j]))
    confirmed = []
    for a, b in sorted(candidates):
        sa, sb = reps[a]["sh"], reps[b]["sh"]
        jac = len(sa & sb) / len(sa | sb)
        if jac >= args.threshold:
            confirmed.append((a, b, jac))

    def srcs(rid):
        s = {items[m]["source"] for m in reps[rid]["members"]}
        return 0 in s, 1 in s

    # Overlap with --against. Computed before clustering, because --drop-overlap
    # needs to know which records match the other file.
    leak0, leak1, cross = set(), set(), []
    if args.against:
        for rid in range(len(reps)):
            s0, s1 = srcs(rid)
            if s0 and s1:
                leak0 |= {m for m in reps[rid]["members"] if items[m]["source"] == 0}
                leak1 |= {m for m in reps[rid]["members"] if items[m]["source"] == 1}
        for a, b, j in confirmed:
            (a0, a1), (b0, b1) = srcs(a), srcs(b)
            for x, y, x0, y1 in ((a, b, a0, b1), (b, a, b0, a1)):
                if x0 and y1:
                    leak0 |= {m for m in reps[x]["members"] if items[m]["source"] == 0}
                    leak1 |= {m for m in reps[y]["members"] if items[m]["source"] == 1}
                    if len(cross) < 5:
                        la = next(items[m]["line"] for m in reps[x]["members"] if items[m]["source"] == 0)
                        lb = next(items[m]["line"] for m in reps[y]["members"] if items[m]["source"] == 1)
                        cross.append((la, lb, j))

    # Cluster the input file only. Overlap with --against is reported, not clustered.
    parent = list(range(len(reps)))

    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    for a, b, _ in confirmed:
        if srcs(a)[0] and srcs(b)[0]:
            ra, rb = find(a), find(b)
            if ra != rb:
                parent[max(ra, rb)] = min(ra, rb)

    clusters = defaultdict(list)
    for rid, rep in enumerate(reps):
        if srcs(rid)[0]:
            for m in rep["members"]:
                if items[m]["source"] == 0:
                    clusters[find(rid)].append(m)
    dup_clusters = [sorted(v) for v in clusters.values() if len(v) > 1]
    dup_clusters.sort(key=lambda c: (-len(c), c[0]))

    # Keep the first record of each cluster that does not match the other file.
    # With --drop-overlap, a leaked first record must not take the whole cluster with it.
    drop_set = leak0 if args.drop_overlap else set()
    removed = set()
    for c in dup_clusters:
        survivors = [m for m in c if m not in drop_set]
        keep = survivors[0] if survivors else None
        removed |= {m for m in c if m != keep}
    removed_for_out = removed | drop_set
    exact_groups = [r for r in reps if sum(items[m]["source"] == 0 for m in r["members"]) > 1]
    exact_extra = sum(sum(items[m]["source"] == 0 for m in r["members"]) - 1 for r in exact_groups)
    near_pairs = [(a, b, j) for a, b, j in confirmed if srcs(a)[0] and srcs(b)[0]]
    empty0 = sum(1 for it in src if not it["norm"])

    print(f"input: {args.input}")
    print(f"records: {len(src)} ({empty0} with empty text, kept and not compared)"
          + (f", {missing0} missing a field" if missing0 else ""))
    print(f"assumptions: fields={args.field} shingle={args.shingle} words "
          f"threshold={args.threshold} seed={args.seed}")
    print(f"method: minhash={NUM_PERM} perms, bands={bands} x rows={rows}, "
          f"recall at threshold ~{recall:.3f}")
    print(f"exact duplicate groups: {len(exact_groups)} (extra copies: {exact_extra})")
    print(f"near-duplicate pairs (distinct texts, J >= threshold): {len(near_pairs)}")
    print(f"clusters with 2+ records: {len(dup_clusters)}, duplicates removable: {len(removed)}")
    if args.drop_overlap:
        print(f"input records matching {args.against}, dropped: {len(drop_set)}")
    print(f"records kept: {len(src) - len(removed_for_out)}")

    if dup_clusters:
        print(f"largest clusters (top {args.top}):")
        for c in dup_clusters[:args.top]:
            lines = [items[m]["line"] for m in c]
            shown = ", ".join(str(x) for x in lines[:10]) + (", ..." if len(lines) > 10 else "")
            print(f"  size {len(c)}: lines {shown}")
            sample = items[c[0]]["norm"][:80]
            print(f"    sample: \"{sample}\"")
    if near_pairs:
        print("sample near-duplicate pairs:")
        for a, b, j in sorted(near_pairs, key=lambda t: t[2])[:5]:
            la = next(items[m]["line"] for m in reps[a]["members"] if items[m]["source"] == 0)
            lb = next(items[m]["line"] for m in reps[b]["members"] if items[m]["source"] == 0)
            print(f"  lines {la} and {lb}: J={j:.3f}")

    if args.against:
        n1 = len(oth)
        print(f"overlap with {args.against}:")
        print(f"  input records with a match in the other file: {len(leak0)} of {len(src)}")
        print(f"  other-file records with a match in the input: {len(leak1)} of {n1}"
              + (f", {missing1} missing a field" if missing1 else ""))
        for la, lb, j in cross:
            print(f"  input line {la} and other line {lb}: J={j:.3f}")

    if args.out:
        kept = [it["raw"] for i, it in enumerate(src) if i not in removed_for_out]
        try:
            with open(args.out, "w", encoding="utf-8", newline="") as fh:
                fh.writelines(kept)
        except OSError as e:
            fail(f"cannot write {args.out}: {e.strerror}")
        print(f"wrote {len(kept)} records to {args.out}")

if __name__ == "__main__":
    main()
