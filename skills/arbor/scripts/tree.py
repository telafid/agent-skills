#!/usr/bin/env python3
"""Bookkeeping for a Hypothesis Tree Refinement run.

The coordinator decides what to test and what the evidence means. This tool
only records those decisions so the research state survives outside the
conversation. It never runs an evaluator, creates a worktree or merges code.

Files, relative to --run-dir (default: the current directory):
  .arbor/tree.json   nodes with hypothesis, insight and metadata
  .arbor/run.json    objective, evaluators, budget and the current best

Every node holds a hypothesis, an insight (the lesson, written after the
experiment) and metadata (dev_score, test_score, result, branch_ref).
Statuses: root, pending, running, executed, merged, pruned.

Typical order: init, baseline, then per cycle: cycle, observe, add-node,
set-status running, set-evidence, propagate, and prune or merge.
"""

import argparse
import json
import math
import sys
import time
from pathlib import Path

STATUSES = ("executed", "merged", "pending", "pruned", "root", "running")
STATUS_HELP = str(list(STATUSES))
LEGEND = {"root": "*", "pending": "o", "running": "~", "executed": "=", "merged": "V", "pruned": "x"}
RULE = "=" * 72


def fail(message):
    """Print an error to stderr and exit with code 1."""
    sys.exit(f"error: {message}")


def score_arg(text):
    """argparse type for scores: a float that is neither NaN nor infinite."""
    try:
        value = float(text)
    except ValueError:
        raise argparse.ArgumentTypeError(f"invalid score: {text!r}")
    if math.isnan(value) or math.isinf(value):
        raise argparse.ArgumentTypeError("score must be finite (not NaN or infinity)")
    return value


def now():
    return int(time.time())


def blank_node(node_id, parent, depth, status, hypothesis):
    created = now()
    return {
        "id": node_id,
        "parent": parent,
        "depth": depth,
        "status": status,
        "hypothesis": hypothesis,
        "insight": "",
        "metadata": {"dev_score": None, "test_score": None, "result": "", "branch_ref": None},
        "created_at": created,
        "updated_at": created,
    }


def id_order(node_id):
    """Sort key: generated ids (n<number>) by number, other ids after them by name."""
    text = str(node_id)
    digits = text[1:]
    if isinstance(node_id, str) and text[:1] == "n" and digits.isdecimal():
        return (0, int(digits), text)
    return (1, 0, text)


class State:
    """The two JSON files of one run, loaded lazily and written atomically."""

    def __init__(self, run_dir):
        self.folder = Path(run_dir) / ".arbor"
        self.tree_file = self.folder / "tree.json"
        self.run_file = self.folder / "run.json"
        self._tree = None
        self._run = None

    @staticmethod
    def _read(path, label):
        if not path.exists():
            fail(f"no {label} found at {path}. Run `tree.py init` first "
                 "(from the run directory, or pass --run-dir).")
        return json.loads(path.read_text())

    @staticmethod
    def _write(path, payload):
        path.parent.mkdir(parents=True, exist_ok=True)
        scratch = path.with_suffix(".tmp")
        scratch.write_text(json.dumps(payload, indent=2))
        scratch.replace(path)

    @property
    def tree(self):
        if self._tree is None:
            self._tree = self._read(self.tree_file, "hypothesis tree")
        return self._tree

    @property
    def run(self):
        if self._run is None:
            self._run = self._read(self.run_file, "run config")
        return self._run

    def load_both(self):
        """Read tree.json before run.json, so a missing tree is reported first."""
        return self.tree, self.run

    def save_tree(self):
        self._write(self.tree_file, self._tree)

    def save_run(self):
        self._write(self.run_file, self._run)

    # --- tree queries ---------------------------------------------------

    @property
    def nodes(self):
        return self.tree["nodes"]

    def get(self, node_id):
        found = self.nodes.get(node_id)
        if found is None:
            fail(f"no node with id '{node_id}'. Run `tree.py status` to list nodes.")
        return found

    def kids(self, node_id):
        return [key for key, item in self.nodes.items() if item.get("parent") == node_id]

    def lineage(self, node_id):
        """Ids above node_id, parent first, root last."""
        chain = []
        step = self.nodes[node_id].get("parent")
        while step is not None:
            chain.append(step)
            step = self.nodes[step].get("parent")
        return chain

    def allocate_id(self):
        self.tree["_counter"] = self.tree.get("_counter", 0) + 1
        return f"n{self.tree['_counter']}"


def touch(node):
    node["updated_at"] = now()


def require_status(value):
    if value not in STATUSES:
        fail(f"status must be one of {STATUS_HELP}")


def scores_label(node):
    meta = node["metadata"]
    parts = [f"{tag}={meta.get(key)}" for tag, key in (("dev", "dev_score"), ("test", "test_score"))
             if meta.get(key) is not None]
    return f" [{' '.join(parts)}]" if parts else ""


def sorted_by_id(items):
    return sorted(items, key=lambda item: id_order(item["id"]))


# --- mutating commands ---------------------------------------------------


def do_init(opts, state):
    if state.tree_file.exists() and not opts.force:
        fail(f"a tree already exists at {state.tree_file}. "
             "Use --force to overwrite (this erases the current run).")
    state._tree = {"_counter": 0, "root": "n0",
                   "nodes": {"n0": blank_node("n0", None, 0, "root", opts.objective)}}
    state._run = {
        "objective": opts.objective,
        "metric_direction": opts.metric_direction,
        "dev_eval": opts.dev_eval,
        "test_eval": opts.test_eval,
        "material": opts.material,
        "branching": opts.branching,
        "max_depth": opts.max_depth,
        "budget_cycles": opts.budget,
        "cycles_used": 0,
        "best_node": None,
        "best_test_score": None,
        "best_branch_ref": None,
        "created_at": now(),
    }
    state.save_tree()
    state.save_run()
    print(f"Initialized Arbor run in {state.folder}")
    for label, value in (
        ("objective       ", opts.objective),
        ("metric direction", f"{opts.metric_direction} (higher-is-better after orienting)"),
        ("dev evaluator   ", opts.dev_eval),
        ("test evaluator  ", opts.test_eval),
        ("budget          ", f"{opts.budget} cycles, branching {opts.branching}, max depth {opts.max_depth}"),
    ):
        print(f"  {label}: {value}")
    print("\nNext: `tree.py observe` to read the state, then add direction nodes under n0.")


def do_baseline(opts, state):
    _, run = state.load_both()
    if run["best_node"] is not None or run["best_test_score"] is not None:
        fail("a baseline or best artifact is already recorded; start a new run to change the baseline.")
    root_id = state.tree["root"]
    root = state.get(root_id)
    root["metadata"].update(test_score=opts.test_score, branch_ref=opts.branch_ref)
    run.update(best_node=root_id, best_test_score=opts.test_score, best_branch_ref=opts.branch_ref)
    touch(root)
    state.save_tree()
    state.save_run()
    print(f"Recorded baseline {root_id}: test={opts.test_score}, ref={opts.branch_ref}")


def do_add_node(opts, state):
    state.get(opts.parent)
    limit = state.run["max_depth"]
    new_id = state.allocate_id()
    depth = len(state.lineage(opts.parent)) + 1
    if depth > limit:
        print(f"warning: node depth {depth} exceeds max_depth {limit}. "
              "Deep nodes should be concrete, executable interventions.", file=sys.stderr)
    state.nodes[new_id] = blank_node(new_id, opts.parent, depth, "pending", opts.hypothesis)
    state.save_tree()
    role = "direction" if depth == 1 else "intervention"
    print(f"Added {role} node {new_id} (depth {depth}) under {opts.parent}: {opts.hypothesis}")


def do_set_status(opts, state):
    node = state.get(opts.node)
    require_status(opts.status)
    node["status"] = opts.status
    touch(node)
    state.save_tree()
    print(f"{opts.node} -> status={opts.status}")


def do_set_evidence(opts, state):
    node = state.get(opts.node)
    if opts.status is not None:
        require_status(opts.status)
    meta = node["metadata"]
    for key, value in (("dev_score", opts.dev_score), ("result", opts.result), ("branch_ref", opts.branch_ref)):
        if value is not None:
            meta[key] = value
    if opts.insight is not None:
        node["insight"] = opts.insight
    node["status"] = opts.status or "executed"
    touch(node)
    state.save_tree()
    print(f"Wrote evidence to {opts.node}: dev_score={meta['dev_score']} status={node['status']}")
    if node["insight"]:
        print(f"  insight: {node['insight']}")
    above = state.lineage(opts.node)
    if above:
        print("\nReminder: abstract this leaf insight upward. Decide what direction-level "
              f"lesson it implies for ancestors {above} and record it with "
              f"`tree.py propagate --node {opts.node} --insight \"...\"` (and update n0 "
              "global insights if it generalizes).")


def do_propagate(opts, state):
    state.get(opts.node)
    above = state.lineage(opts.node)
    if not above:
        fail("node has no ancestors (is it the root?).")
    receivers = above if opts.to_root else above[:1]
    entry = f"[from {opts.node}] {opts.insight}"
    for target_id in receivers:
        target = state.nodes[target_id]
        previous = target.get("insight", "")
        target["insight"] = f"{previous}\n{entry}".strip() if previous else entry
        touch(target)
    state.save_tree()
    print(f"Propagated insight from {opts.node} to ancestors {receivers}")


def do_prune(opts, state):
    state.get(opts.node)
    marked = []
    todo = [opts.node]
    while todo:
        current_id = todo.pop()
        current = state.nodes[current_id]
        # Merged and root nodes keep their status and shield their subtrees.
        if current["status"] in ("merged", "root"):
            continue
        current["status"] = "pruned"
        if opts.reason and current_id == opts.node:
            current["metadata"]["prune_reason"] = opts.reason
        touch(current)
        marked.append(current_id)
        todo += state.kids(current_id)
    state.save_tree()
    suffix = f" -- reason: {opts.reason}" if opts.reason else ""
    print(f"Pruned {marked}{suffix}")


def do_merge(opts, state):
    _, run = state.load_both()
    node = state.get(opts.node)
    best = run["best_test_score"]
    if best is None:
        fail("evaluate the initial artifact and run `tree.py baseline` before merging candidates.")
    if not math.isfinite(best):
        fail("stored best score is not finite; restore a valid scored run before merging.")
    if opts.node == state.tree["root"]:
        fail("merge a candidate node; the root stores the initial baseline.")

    direction = run["metric_direction"]
    candidate = opts.test_score
    passed = candidate > best if direction == "max" else candidate < best
    meta = node["metadata"]
    meta["test_score"] = candidate
    if opts.branch_ref is not None:
        meta["branch_ref"] = opts.branch_ref
    touch(node)
    if not passed:
        state.save_tree()
        print(f"MERGE GATE REJECTED: {opts.node} test={candidate} does not beat "
              f"best={best} (direction={direction}). This is informative, not a failure: "
              "a high-dev / low-test gap means the candidate may be exploiting the dev "
              "signal. Record that lesson and keep M_best unchanged.")
        return
    node["status"] = "merged"
    run.update(best_node=opts.node, best_test_score=candidate, best_branch_ref=meta.get("branch_ref"))
    state.save_tree()
    state.save_run()
    print(f"MERGE GATE PASSED: {opts.node} test={candidate} beats previous best={best}. "
          f"M_best is now {opts.node} (ref: {run['best_branch_ref']}).")


def do_cycle(opts, state):
    run = state.run
    run["cycles_used"] += 1
    state.save_run()
    used, total = run["cycles_used"], run["budget_cycles"]
    print(f"Cycle {used}/{total} ({total - used} remaining).")
    if total - used <= 0:
        print("Budget exhausted -- finish the run: do a final merge-gate check and report.")


# --- read-only commands --------------------------------------------------


def do_observe(opts, state):
    tree, run = state.load_both()
    nodes = tree["nodes"]
    root = nodes[state.tree["root"]]
    if run["best_node"]:
        best = f"{run['best_node']} (test={run['best_test_score']}, ref={run['best_branch_ref']})"
    else:
        best = "none yet -- M_best is the initial material"
    out = [
        RULE, "OBSERVE -- current research state", RULE,
        f"Objective       : {run['objective']}",
        f"Metric direction: {run['metric_direction']}",
        f"Dev evaluator   : {run['dev_eval']}",
        f"Test evaluator  : {run['test_eval']}",
        f"Budget          : cycle {run['cycles_used']}/{run['budget_cycles']}, "
        f"branching {run['branching']}, max depth {run['max_depth']}",
        f"Current best    : {best}",
        "", "-- Global insights (root) --",
        root["insight"].strip() or "  (none yet)",
    ]

    open_leaves = [item for item in nodes.values()
                   if item["status"] in ("pending", "running") and not state.kids(item["id"])]
    out += ["", "-- Active frontier (selectable hypotheses) --"]
    if not open_leaves:
        out.append("  (empty -- ideate new children under a promising node)")
    for item in sorted_by_id(open_leaves):
        out.append(f"  {item['id']} (depth {item['depth']}, {item['status']}): {item['hypothesis']}")
        inherited = [nodes[a]["insight"].replace("\n", " ")[:80]
                     for a in state.lineage(item["id"]) if nodes[a]["insight"].strip()]
        if inherited:
            out.append(f"      ancestor insights: {' | '.join(inherited)}")

    done = [item for item in nodes.values() if item["status"] in ("executed", "merged")]
    out += ["", "-- Executed / merged nodes (evidence) --"]
    if not done:
        out.append("  (none yet)")
    for item in sorted_by_id(done):
        out.append(f"  {item['id']} [{item['status']}]{scores_label(item)}: {item['hypothesis']}")
        if item["insight"].strip():
            out.append(f"      insight: {item['insight'].splitlines()[0][:120]}")

    dead = [item for item in nodes.values() if item["status"] == "pruned"]
    out += ["", "-- Pruned lessons (negative constraints -- avoid these) --"]
    if not dead:
        out.append("  (none yet)")
    for item in sorted_by_id(dead):
        why = item["metadata"].get("prune_reason", "")
        out.append(f"  {item['id']}: {item['hypothesis']}" + (f" -- {why}" if why else ""))

    out += ["", RULE,
            "Next: Ideate children under a promising node, Select one or more frontier\n"
            "leaves, Dispatch each to an executor subagent in an isolated worktree."]
    print("\n".join(out))


def do_status(opts, state):
    tree, run = state.load_both()
    nodes = tree["nodes"]
    print(f"Run: {run['objective']}")
    print(f"Cycle {run['cycles_used']}/{run['budget_cycles']}  |  legend: "
          "* root  o pending  ~ running  = executed  V merged  x pruned\n")
    # Depth-first walk with an explicit stack; children are visited in id order.
    stack = [(state.tree["root"], 0)]
    while stack:
        node_id, level = stack.pop()
        item = nodes[node_id]
        mark = LEGEND.get(item["status"], "?")
        tag = " <== M_best" if node_id == run["best_node"] else ""
        print(f"{'    ' * level}[{mark}] {node_id} {item['hypothesis'][:70]}{scores_label(item)}{tag}")
        children = sorted(state.kids(node_id), key=id_order)
        stack.extend((child, level + 1) for child in reversed(children))


def do_validate(opts, state):
    tree, run = state.load_both()
    nodes = tree["nodes"]
    root_id, best = state.tree["root"], run["best_node"]
    issues = []
    if root_id not in nodes:
        issues.append("root id not present in nodes")
    for node_id, item in nodes.items():
        parent = item.get("parent")
        if parent is not None and parent not in nodes:
            issues.append(f"{node_id}: parent {parent} missing")
        if item["status"] not in STATUSES:
            issues.append(f"{node_id}: invalid status {item['status']}")
    if best:
        if best not in nodes:
            issues.append(f"best_node {best} missing")
        if best != root_id and nodes.get(best, {}).get("status") != "merged":
            issues.append(f"best_node {best} is not marked merged")
    if issues:
        print("INVALID:")
        print("\n".join(f"  - {issue}" for issue in issues))
        sys.exit(1)
    print(f"OK -- {len(nodes)} nodes, root={root_id}, best={best}")


# --- command line --------------------------------------------------------


def make_parser():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--run-dir", default=".", help="directory that holds .arbor/ (default: .)")
    commands = parser.add_subparsers(dest="command", required=True)

    def command(name, handler, summary, *options):
        sub = commands.add_parser(name, help=summary)
        for flags, settings in options:
            sub.add_argument(*flags, **settings)
        sub.set_defaults(handler=handler)

    command(
        "init", do_init, "start a new run and its root node",
        (["--objective"], dict(required=True, help="research goal; becomes the root hypothesis")),
        (["--dev-eval"], dict(required=True, help="development evaluator command or description")),
        (["--test-eval"], dict(required=True, help="held-out test evaluator command or description")),
        (["--material"], dict(default="", help="path or ref of the starting artifact M0")),
        (["--metric-direction"], dict(choices=["max", "min"], default="max", help="whether higher (max) or lower (min) scores win")),
        (["--branching"], dict(type=int, default=3, help="children to propose per parent (default 3)")),
        (["--max-depth"], dict(type=int, default=2, help="deepest level; 1 = directions, 2+ = interventions (default 2)")),
        (["--budget"], dict(type=int, default=20, help="number of coordinator cycles (default 20)")),
        (["--force"], dict(action="store_true", help="replace an existing run")),
    )
    command(
        "baseline", do_baseline, "store the test score of M0; required once before any merge",
        (["--test-score"], dict(type=score_arg, required=True, help="test evaluator score of M0")),
        (["--branch-ref"], dict(required=True, help="commit or branch that holds M0")),
    )
    command("observe", do_observe, "print the current state at the start of a cycle")
    command(
        "add-node", do_add_node, "add a pending hypothesis under a parent",
        (["--parent"], dict(required=True, help="parent id; n0 starts a new direction")),
        (["--hypothesis"], dict(required=True, help="the falsifiable claim to test")),
    )
    command(
        "set-status", do_set_status, "change a node's status",
        (["--node"], dict(required=True)),
        (["--status"], dict(required=True, help=f"one of {STATUS_HELP}")),
    )
    command(
        "set-evidence", do_set_evidence, "record an executor report on its node",
        (["--node"], dict(required=True)),
        (["--dev-score"], dict(type=score_arg, default=None, help="dev evaluator score; omit when the run failed")),
        (["--result"], dict(default=None, help="short factual summary of what happened")),
        (["--insight"], dict(default=None, help="lesson learned from this experiment")),
        (["--branch-ref"], dict(default=None, help="branch, commit or worktree holding the change")),
        (["--status"], dict(default=None, help=f"status to set instead of executed; one of {STATUS_HELP}")),
    )
    command(
        "propagate", do_propagate, "append a general lesson to the parent (or every ancestor)",
        (["--node"], dict(required=True, help="node the lesson came from")),
        (["--insight"], dict(required=True, help="the lesson, phrased at direction level")),
        (["--to-root"], dict(action="store_true", help="write it to every ancestor up to the root")),
    )
    command(
        "prune", do_prune, "mark a node and its subtree as pruned",
        (["--node"], dict(required=True)),
        (["--reason"], dict(default="", help="why the idea failed; later ideation avoids it")),
    )
    command(
        "merge", do_merge, "record the held-out gate result for a candidate",
        (["--node"], dict(required=True)),
        (["--test-score"], dict(type=score_arg, required=True, help="test evaluator score of the exact candidate commit")),
        (["--branch-ref"], dict(default=None, help="ref to record as the best artifact if it passes")),
    )
    command("cycle", do_cycle, "count one coordinator cycle against the budget")
    command("status", do_status, "draw the tree as text")
    command("validate", do_validate, "check that the state files are consistent")
    return parser


def main(argv=None):
    opts = make_parser().parse_args(argv)
    opts.handler(opts, State(opts.run_dir))


if __name__ == "__main__":
    main()
