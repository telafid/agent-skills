#!/usr/bin/env python3
"""Score retrieval runs against graded relevance judgments.

For each run, prints precision@k, recall@k and NDCG@k for each cutoff k,
and MRR. All values are averages over every query in the qrels file.
With --fuse, also writes a reciprocal rank fusion (RRF) of all runs and scores it.

Standard library only. Needs no network.
"""
import argparse
import json
import math
import sys

# RRF constant from Cormack, Clarke and Buettcher (2009). It limits the weight of low ranks.
RRF_K = 60
DEFAULT_KS = "1,3,5,10"  # common cutoffs for a short list of results
FUSED_NAME = "rrf"  # run name of the fused ranking in the output table


class InputError(Exception):
    pass


def as_id(value, where):
    """Accept a string or an integer id. Return it as a string."""
    if isinstance(value, bool) or not isinstance(value, (str, int)):
        raise InputError(f"{where}: id must be a string or an integer, got {value!r}")
    return str(value)


def read_jsonl(path, label):
    """Return (line number, parsed object) pairs. Skip blank lines."""
    try:
        handle = open(path, encoding="utf-8")
    except OSError as exc:
        raise InputError(f"{label}: cannot open {path}: {exc.strerror}")
    rows = []
    with handle:
        for n, line in enumerate(handle, 1):
            if not line.strip():
                continue
            try:
                rows.append((n, json.loads(line)))
            except json.JSONDecodeError as exc:
                raise InputError(f"{path}:{n}: invalid JSON: {exc.msg}")
    return rows


def load_qrels(path):
    """Return {query_id: {doc_id: grade}} with grade > 0 only."""
    qrels = {}
    warnings = []
    for n, row in read_jsonl(path, "qrels"):
        where = f"{path}:{n}"
        if not isinstance(row, dict) or "query_id" not in row or "relevant" not in row:
            raise InputError(f"{where}: each line needs keys query_id and relevant")
        qid = as_id(row["query_id"], where)
        if qid in qrels:
            raise InputError(f"{where}: duplicate query_id {qid}")
        rel = row["relevant"]
        if isinstance(rel, list):
            rel = {as_id(doc, where): 1 for doc in rel}  # a plain list means grade 1
        if not isinstance(rel, dict):
            raise InputError(f"{where}: relevant must be an object or a list")
        grades = {}
        for doc, grade in rel.items():
            if isinstance(grade, bool) or not isinstance(grade, (int, float)) or grade < 0:
                raise InputError(f"{where}: grade of {doc} must be a number of 0 or more")
            if grade > 0:
                grades[str(doc)] = grade
        if not grades:
            warnings.append(f"query {qid} has no relevant ids; its scores are 0")
        qrels[qid] = grades
    if not qrels:
        raise InputError(f"{path}: no queries found")
    return qrels, warnings


def load_run(path):
    """Return {query_id: ranking}. Duplicate ids keep their first position."""
    run = {}
    warnings = []
    for n, row in read_jsonl(path, "run"):
        where = f"{path}:{n}"
        if not isinstance(row, dict) or "query_id" not in row or not isinstance(row.get("ranking"), list):
            raise InputError(f"{where}: each line needs query_id and a ranking list")
        qid = as_id(row["query_id"], where)
        if qid in run:
            raise InputError(f"{where}: duplicate query_id {qid}")
        seen = set()
        ranking = []
        dups = 0
        for doc in row["ranking"]:
            doc = as_id(doc, where)
            if doc in seen:
                dups += 1
                continue
            seen.add(doc)
            ranking.append(doc)
        if dups:
            warnings.append(f"{path}: query {qid} has {dups} duplicate id(s), first occurrence kept")
        run[qid] = ranking
    return run, warnings


def score_query(ranking, grades, ks):
    """Return metric values for one query. Keys are (name, k)."""
    total_relevant = len(grades)
    scores = {}
    for k in ks:
        top = ranking[:k]
        hits = sum(1 for doc in top if doc in grades)
        scores[("P", k)] = hits / k  # divide by k, even when the ranking is shorter
        scores[("R", k)] = hits / total_relevant if total_relevant else 0.0
        dcg = sum(grades[doc] / math.log2(i + 1) for i, doc in enumerate(top, 1) if doc in grades)
        ideal = sorted(grades.values(), reverse=True)[:k]
        idcg = sum(g / math.log2(i + 1) for i, g in enumerate(ideal, 1))
        scores[("N", k)] = dcg / idcg if idcg else 0.0
    rr = 0.0
    for i, doc in enumerate(ranking, 1):
        if doc in grades:
            rr = 1.0 / i
            break
    scores[("MRR", None)] = rr
    return scores


def evaluate(run, qrels, ks):
    """Average over all qrels queries. A missing query scores 0. Return (averages, missing ids)."""
    keys = [(name, k) for k in ks for name in ("P", "R", "N")] + [("MRR", None)]
    totals = {key: 0.0 for key in keys}
    missing = []
    for qid, grades in qrels.items():
        if qid in run:
            scores = score_query(run[qid], grades, ks)
        else:
            missing.append(qid)
            scores = {key: 0.0 for key in keys}
        for key in keys:
            totals[key] += scores[key]
    n = len(qrels)
    averages = {key: totals[key] / n for key in keys} if n else totals
    return averages, missing


def fuse(runs):
    """Reciprocal rank fusion. Return {query_id: fused ranking}."""
    query_ids = []
    seen_q = set()
    for run in runs.values():
        for qid in run:
            if qid not in seen_q:
                seen_q.add(qid)
                query_ids.append(qid)
    fused = {}
    for qid in query_ids:
        scores = {}
        for run in runs.values():
            for rank, doc in enumerate(run.get(qid, []), 1):
                scores[doc] = scores.get(doc, 0.0) + 1.0 / (RRF_K + rank)
        fused[qid] = sorted(scores, key=lambda d: (-scores[d], d))  # ties break by id
    return fused


def parse_ks(text):
    try:
        ks = sorted({int(part) for part in text.split(",")})
    except ValueError:
        raise InputError(f"--k must be a comma-separated list of integers, got {text!r}")
    if not ks or ks[0] < 1:
        raise InputError("--k values must be 1 or more")
    return ks


def print_table(name, averages, missing, ks, n_queries):
    print(f"Run: {name}  (qrels queries: {n_queries}, missing from run: {len(missing)})")
    print(f"{'k':>4}  {'P@k':>8}  {'R@k':>8}  {'NDCG@k':>8}")
    for k in ks:
        print(f"{k:>4}  {averages[('P', k)]:>8.4f}  {averages[('R', k)]:>8.4f}  {averages[('N', k)]:>8.4f}")
    print(f"MRR: {averages[('MRR', None)]:.4f}")
    if missing:
        print("Missing queries (scored 0): " + ", ".join(missing))
    print()


def write_jsonl(path, rankings):
    try:
        with open(path, "w", encoding="utf-8") as handle:
            for qid, ranking in rankings.items():
                handle.write(json.dumps({"query_id": qid, "ranking": ranking}) + "\n")
    except OSError as exc:
        raise InputError(f"cannot write {path}: {exc.strerror}")


def main(argv=None):
    parser = argparse.ArgumentParser(
        description="Score retrieval runs with precision, recall, NDCG and MRR. Optional RRF fusion.")
    parser.add_argument("--qrels", required=True,
                        help='JSONL lines: {"query_id": "q1", "relevant": {"doc3": 1}} or a list of ids')
    parser.add_argument("--run", action="append", default=[], metavar="NAME=FILE",
                        help='run JSONL lines: {"query_id": "q1", "ranking": ["doc3", "doc7"]}. Repeat for each run')
    parser.add_argument("--k", default=DEFAULT_KS, help="comma-separated cutoffs (default: %(default)s)")
    parser.add_argument("--fuse", metavar="OUT.JSONL",
                        help=f"write RRF (k={RRF_K}) of all runs to this file and score it as run '{FUSED_NAME}'. "
                             "Needs two or more --run")
    args = parser.parse_args(argv)

    try:
        if not args.run:
            raise InputError("give at least one --run NAME=FILE")
        ks = parse_ks(args.k)
        qrels, warnings = load_qrels(args.qrels)

        runs = {}
        for spec in args.run:
            if "=" not in spec:
                raise InputError(f"--run must be NAME=FILE, got {spec!r}")
            name, path = spec.split("=", 1)
            if not name or name in runs:
                raise InputError(f"run name must be unique and not empty: {name!r}")
            if args.fuse and name == FUSED_NAME:
                raise InputError(f"run name '{FUSED_NAME}' is reserved when --fuse is used")
            runs[name], run_warnings = load_run(path)
            warnings.extend(run_warnings)
            unknown = [q for q in runs[name] if q not in qrels]
            if unknown:
                warnings.append(f"run {name}: {len(unknown)} query id(s) not in qrels are ignored")

        if args.fuse:
            if len(runs) < 2:
                raise InputError("--fuse needs two or more --run")
            fused = fuse(runs)
            write_jsonl(args.fuse, fused)
            runs[FUSED_NAME] = fused
    except InputError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2

    for message in warnings:
        print(f"warning: {message}", file=sys.stderr)

    print("Assumptions:")
    print("- relevant means grade > 0. Linear gain in NDCG: gain = grade, discount = log2(rank + 1)")
    print("- precision@k divides by k. recall@k divides by the relevant ids of the query")
    print("- MRR uses the first relevant id. A query with no relevant id scores 0")
    print("- a query missing from a run scores 0 on every metric")
    print(f"- averages cover all {len(qrels)} qrels queries. Cutoffs: {','.join(str(k) for k in ks)}")
    if args.fuse:
        print(f"- fused ranking: RRF with k = {RRF_K}, written to {args.fuse}")
    print()

    for name, ranking_by_query in runs.items():
        averages, missing = evaluate(ranking_by_query, qrels, ks)
        print_table(name, averages, missing, ks, len(qrels))
    return 0


if __name__ == "__main__":
    sys.exit(main())
