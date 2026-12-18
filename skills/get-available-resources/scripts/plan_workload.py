#!/usr/bin/env python3
"""Turn a resource snapshot into a worker count, threads per worker and a memory budget.

The plan is arithmetic over the snapshot. Nothing is started or measured.
"""

from __future__ import annotations

import argparse
import math
import sys
from pathlib import Path
from typing import Any, Mapping, Sequence

_HERE = str(Path(__file__).resolve().parent)
if _HERE not in sys.path:  # `python3 -I` leaves the script directory out
    sys.path.insert(0, _HERE)

from _common import (  # noqa: E402
    BYTE_LIMIT,
    MIB,
    SCHEMA_VERSION,
    TASK_LIMIT,
    WORKER_LIMIT,
    ToolError,
    abort,
    finite,
    int_option,
    load_snapshot,
    publish,
)
from snapshot_tools import validate_snapshot  # noqa: E402

MIB_OPTION_LIMIT = 1 << 20  # largest accepted --*-mib value (1 TiB)
IO_WORKER_CAP = 32
DEFAULT_RESERVE_FLOOR = 256 * MIB
WORKLOADS = ("cpu", "io", "mixed")
ACCELERATORS = ("none", "any", "cuda", "rocm", "metal")
BACKENDS = ("cuda", "metal", "rocm")


def _gpu_section(snapshot: Mapping[str, Any], wanted: str) -> dict[str, Any]:
    """Describe GPU candidates for the requested backend. Usability is never claimed."""
    if wanted == "none":
        return {"candidate_count_upper_bound": 0, "requested": "none", "status": "not_requested"}
    info = snapshot["accelerators"]
    bounds = info.get("candidate_upper_bounds", {})
    counts = info.get("candidate_counts", {})
    if wanted == "any":
        known = [bounds[b] for b in bounds if b in BACKENDS and isinstance(bounds[b], int)]
        upper = sum(known) if known else None
        seen = sum(counts[b] for b in counts if b in BACKENDS and isinstance(counts[b], int))
    else:
        upper = bounds.get(wanted)
        seen = counts.get(wanted, 0)

    if not seen:
        status = "no_management_visible_candidate"
    elif upper == 0:
        status = "restricted_by_allocation_or_visibility"
    else:
        status = "diagnostic_required"
    return {
        "candidate_count_upper_bound": upper,
        "management_query_count": seen,
        "requested": wanted,
        "status": status,
        "usability": "not_verified",
    }


def _check_int(label: str, value: Any, low: int, high: int) -> None:
    if value is None:
        return
    if isinstance(value, bool) or not isinstance(value, int) or not low <= value <= high:
        raise ToolError(f"{label} must be an integer from {low} to {high}")


def build_plan(
    snapshot: Mapping[str, Any],
    *,
    workload: str = "cpu",
    task_count: int | None = None,
    requested_workers: int | None = None,
    memory_per_worker_mib: int | None = None,
    reserve_memory_mib: int | None = None,
    accelerator: str = "none",
) -> dict[str, Any]:
    """Compute the plan. Raises ToolError for an invalid snapshot or option."""
    if not validate_snapshot(snapshot)["valid"]:
        raise ToolError("the snapshot fails schema 1.1. Run snapshot_tools.py validate for details")
    if workload not in WORKLOADS:
        raise ToolError("workload must be one of cpu, io, mixed")
    if accelerator not in ACCELERATORS:
        raise ToolError("accelerator must be one of none, any, cuda, metal, rocm")
    _check_int("task_count", task_count, 1, TASK_LIMIT)
    _check_int("requested_workers", requested_workers, 1, WORKER_LIMIT)
    _check_int("memory_per_worker_mib", memory_per_worker_mib, 1, MIB_OPTION_LIMIT)
    _check_int("reserve_memory_mib", reserve_memory_mib, 0, MIB_OPTION_LIMIT)

    notes: list[dict[str, str]] = []

    def warn(code: str, message: str) -> None:
        notes.append({"code": code, "message": message})

    # CPU ceiling: the detector's worker ceiling, never above floor(capacity).
    cpu_block = snapshot["cpu"]["effective"]
    cores = finite(cpu_block.get("capacity_cores"), high=float(BYTE_LIMIT))
    raw_ceiling = cpu_block.get("worker_ceiling", 1)
    cpu_cap = min(WORKER_LIMIT, max(1, raw_ceiling if isinstance(raw_ceiling, int) else 1))
    if cores is not None:
        cpu_cap = min(cpu_cap, max(1, math.floor(cores)))
    # I/O-bound work may run about two workers per core, between 2 and 32.
    shape_cap = min(WORKER_LIMIT, IO_WORKER_CAP, max(2, 2 * cpu_cap)) if workload == "io" else cpu_cap

    # Memory kept aside: the user's value, or 10 % of available memory
    # (at least 256 MiB, at most half of it).
    free_memory = finite(snapshot["memory"]["effective"].get("available_bytes"), high=float(BYTE_LIMIT))
    if reserve_memory_mib is not None:
        reserve = reserve_memory_mib * MIB
    elif free_memory is not None:
        reserve = min(int(free_memory * 0.5), max(DEFAULT_RESERVE_FLOOR, int(free_memory * 0.1)))
    else:
        reserve = None

    memory_cap: int | None = None
    if memory_per_worker_mib is not None:
        need = memory_per_worker_mib * MIB
        if free_memory is None or reserve is None:
            memory_cap = 1
            warn("MEMORY_UNKNOWN", "Available memory is unknown, so the plan allows one worker for the given per-worker memory.")
        else:
            budget = max(0, int(free_memory) - reserve)
            memory_cap = min(WORKER_LIMIT, budget // need)
            if budget < need:
                warn(
                    "MEMORY_REQUIREMENT_EXCEEDS_BUDGET",
                    "One worker needs more memory than is left after the reserve. Lower the per-worker memory or process the data in chunks.",
                )

    limits = {"workload_cpu": shape_cap}
    if memory_cap is not None:
        limits["memory"] = memory_cap
    if task_count is not None:
        limits["tasks"] = min(task_count, WORKER_LIMIT)
    if requested_workers is not None:
        limits["user_request"] = requested_workers
    workers = min(limits.values())
    binding = sorted(name for name, cap in limits.items() if cap == workers)

    if workload == "io":
        warn("IO_OVERSUBSCRIPTION_HEURISTIC", "The I/O worker count is a rule of thumb. Measure the real job and stay inside the allocation.")
    if snapshot["scheduler"].get("detected"):
        warn("SCHEDULER_SCOPE", "A scheduler allocation was found. Stay inside it even if the host shows more resources.")
    if cores is None:
        warn("CPU_CAPACITY_UNKNOWN", "Effective CPU capacity is unknown, so the plan stays conservative.")

    if not workers:
        threads = 0
    elif workload != "io" and cores is not None:
        threads = max(1, math.floor(cores / workers))
    else:
        threads = 1

    if not workers:
        status = "insufficient_memory"
    elif cores is None or free_memory is None:
        status = "review_required"
    else:
        status = "provisional"

    return {
        "accelerator": _gpu_section(snapshot, accelerator),
        "inputs": {
            "accelerator": accelerator,
            "memory_per_worker_bytes": None if memory_per_worker_mib is None else memory_per_worker_mib * MIB,
            "requested_workers": requested_workers,
            "reserve_memory_bytes": reserve,
            "task_count": task_count,
            "workload": workload,
        },
        "kind": "workload_plan",
        "limits": {
            "cpu_capacity_cores": cores,
            "cpu_worker_ceiling": cpu_cap,
            "memory_worker_ceiling": memory_cap,
            "workload_worker_ceiling": shape_cap,
        },
        "recommendation": {
            "binding_limits": binding,
            "status": status,
            "suggested_workers": workers,
            "threads_per_worker": threads,
        },
        "schema_version": SCHEMA_VERSION,
        "warnings": sorted(notes, key=lambda n: (n["code"], n["message"])),
    }


def _parser() -> argparse.ArgumentParser:
    cli = argparse.ArgumentParser(description="Plan workers, threads and memory from a resource snapshot.")
    cli.add_argument("snapshot", help="snapshot JSON written by detect_resources.py")
    cli.add_argument("--workload", choices=WORKLOADS, default="cpu", help="kind of work (default: cpu)")
    cli.add_argument("--tasks", type=int_option(1, TASK_LIMIT), help="number of independent tasks")
    cli.add_argument("--workers", type=int_option(1, WORKER_LIMIT), help="upper bound on workers chosen by the user")
    cli.add_argument("--memory-per-worker-mib", type=int_option(1, MIB_OPTION_LIMIT), help="memory one worker needs, in MiB")
    cli.add_argument("--reserve-memory-mib", type=int_option(0, MIB_OPTION_LIMIT), help="memory to keep free, in MiB")
    cli.add_argument("--accelerator", choices=ACCELERATORS, default="none", help="GPU backend to look for. Candidates are not verified")
    cli.add_argument("--output", metavar="FILE.json", help="write the plan to this new file (mode 0600) instead of stdout")
    cli.add_argument("--force", action="store_true", help="allow --output to replace an existing file")
    return cli


def main(argv: Sequence[str] | None = None) -> int:
    cli = _parser()
    options = cli.parse_args(argv)
    if options.force and not options.output:
        cli.error("--force only works together with --output")
    try:
        plan = build_plan(
            load_snapshot(options.snapshot),
            workload=options.workload,
            task_count=options.tasks,
            requested_workers=options.workers,
            memory_per_worker_mib=options.memory_per_worker_mib,
            reserve_memory_mib=options.reserve_memory_mib,
            accelerator=options.accelerator,
        )
        publish(plan, options.output, force=options.force)
    except ToolError as problem:
        return abort(cli, problem)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
