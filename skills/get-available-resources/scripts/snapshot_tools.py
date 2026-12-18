#!/usr/bin/env python3
"""Check a resource snapshot against schema 1.1, or compare two snapshots.

  snapshot_tools.py validate SNAPSHOT.json        exit 0 when valid, 1 when not
  snapshot_tools.py diff BEFORE.json AFTER.json   list changed paths
"""

from __future__ import annotations

import argparse
import datetime as dt
import sys
from itertools import islice
from pathlib import Path
from typing import Any, Iterator, Mapping, Sequence

_HERE = str(Path(__file__).resolve().parent)
if _HERE not in sys.path:  # `python3 -I` leaves the script directory out
    sys.path.insert(0, _HERE)

from _common import (  # noqa: E402
    BYTE_LIMIT,
    SCHEMA_VERSION,
    ToolError,
    abort,
    finite,
    load_snapshot,
    publish,
)

CHANGE_LIMIT = 512
BACKENDS = ("cuda", "metal", "rocm")
VOLATILE_KEYS = ("observed_at",)


def _is_number(value: Any) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


class _Checker:
    """Collect schema findings. Errors make a snapshot invalid, notes do not."""

    def __init__(self) -> None:
        self.errors: list[dict[str, str]] = []
        self.notes: list[dict[str, str]] = []

    def error(self, path: str, code: str, message: str) -> None:
        self.errors.append({"code": code, "message": message, "path": path})

    def note(self, path: str, code: str, message: str) -> None:
        self.notes.append({"code": code, "message": message, "path": path})

    def section(self, parent: Mapping[str, Any], key: str, path: str) -> Mapping[str, Any]:
        """Return parent[key] when it is an object. Otherwise log an error and use {}."""
        child = parent.get(key)
        if isinstance(child, dict):
            return child
        self.error(f"{path}.{key}", "TYPE", "expected an object")
        return {}

    def numbers(self, block: Mapping[str, Any], path: str, keys: Sequence[str]) -> None:
        """Each key must exist and hold null or a finite number in [0, 2**63]."""
        for key in keys:
            present = key in block
            value = block.get(key)
            if present and (value is None or finite(value, high=float(BYTE_LIMIT)) is not None):
                continue
            self.error(
                f"{path}.{key}", "NUMBER",
                "required, and must be null or a finite number from 0 to 2**63",
            )


def _utc_stamp(value: Any) -> bool:
    if not isinstance(value, str) or not value.endswith("Z"):
        return False
    try:
        moment = dt.datetime.fromisoformat(value[:-1] + "+00:00")
    except ValueError:
        return False
    return moment.utcoffset() == dt.timedelta(0)


def validate_snapshot(snapshot: Mapping[str, Any]) -> dict[str, Any]:
    """Return a validation report for one snapshot."""
    check = _Checker()

    if snapshot.get("schema_version") != SCHEMA_VERSION:
        check.error("$.schema_version", "SCHEMA_VERSION", f"expected {SCHEMA_VERSION}")
    if snapshot.get("snapshot_kind") != "effective_resource_snapshot":
        check.error("$.snapshot_kind", "SNAPSHOT_KIND", "expected effective_resource_snapshot")
    if not _utc_stamp(snapshot.get("observed_at")):
        check.error("$.observed_at", "TIMESTAMP", "expected an ISO 8601 UTC time ending in Z")

    platform_info = check.section(snapshot, "platform", "$")
    for key in ("system", "machine", "python_version"):
        text = platform_info.get(key)
        if not (isinstance(text, str) and text):
            check.error(f"$.platform.{key}", "PLATFORM", "expected a nonempty string")

    # CPU
    cpu = check.section(snapshot, "cpu", "$")
    check.numbers(check.section(cpu, "host", "$.cpu"), "$.cpu.host", ("logical", "physical"))
    check.numbers(
        check.section(cpu, "process", "$.cpu"), "$.cpu.process",
        ("affinity_logical", "python_available_logical"),
    )
    check.numbers(
        check.section(cpu, "cgroup_v2", "$.cpu"), "$.cpu.cgroup_v2",
        ("cpuset_logical", "quota_cores"),
    )
    effective = check.section(cpu, "effective", "$.cpu")
    check.numbers(effective, "$.cpu.effective", ("capacity_cores",))
    ceiling = effective.get("worker_ceiling")
    if not (isinstance(ceiling, int) and not isinstance(ceiling, bool) and 1 <= ceiling <= 1024):
        check.error(
            "$.cpu.effective.worker_ceiling", "WORKER_CEILING",
            "expected an integer from 1 to 1024",
        )
    if not isinstance(effective.get("limiting_sources"), list):
        check.error("$.cpu.effective.limiting_sources", "LIMIT_SOURCES", "expected an array")

    # Memory
    memory = check.section(snapshot, "memory", "$")
    check.numbers(
        check.section(memory, "host", "$.memory"), "$.memory.host",
        ("available_bytes", "total_bytes"),
    )
    mem_effective = check.section(memory, "effective", "$.memory")
    check.numbers(
        mem_effective, "$.memory.effective",
        ("available_bytes", "hard_limit_bytes", "pressure_threshold_bytes"),
    )
    check.numbers(
        check.section(memory, "cgroup_v2", "$.memory"), "$.memory.cgroup_v2",
        ("available_bytes", "current_bytes", "high_bytes", "max_bytes"),
    )
    check.numbers(
        check.section(memory, "swap", "$.memory"), "$.memory.swap",
        ("free_bytes", "total_bytes"),
    )
    available = mem_effective.get("available_bytes")
    hard = mem_effective.get("hard_limit_bytes")
    if _is_number(available) and _is_number(hard) and available > hard:
        check.error(
            "$.memory.effective.available_bytes", "MEMORY_ORDER",
            "available memory is larger than the hard limit",
        )

    # Disk
    disk = check.section(snapshot, "disk", "$")
    check.numbers(disk, "$.disk", ("capacity_bytes", "free_bytes", "user_available_bytes"))
    writable = disk.get("writable")
    if writable is not None and not isinstance(writable, bool):
        check.error("$.disk.writable", "DISK_WRITABLE", "expected true, false or null")
    capacity, free, usable = (
        disk.get("capacity_bytes"), disk.get("free_bytes"), disk.get("user_available_bytes")
    )
    if all(_is_number(v) for v in (capacity, free, usable)) and not (
        0 <= usable <= free <= capacity
    ):
        check.error("$.disk", "DISK_ORDER", "expected 0 <= user_available <= free <= capacity")

    # Accelerators
    accelerators = check.section(snapshot, "accelerators", "$")
    for table in ("candidate_counts", "candidate_upper_bounds"):
        counts = check.section(accelerators, table, "$.accelerators")
        null_allowed = table == "candidate_upper_bounds"
        for backend in BACKENDS:
            value = counts.get(backend)
            if backend not in counts:
                ok = False
            elif value is None:
                ok = null_allowed
            else:
                ok = isinstance(value, int) and not isinstance(value, bool) and 0 <= value <= 256
            if not ok:
                check.error(
                    f"$.accelerators.{table}.{backend}", "ACCELERATOR_COUNT",
                    "expected an integer from 0 to 256" + (" or null" if null_allowed else ""),
                )
    devices = accelerators.get("devices")
    if not isinstance(devices, list) or len(devices) > 256:
        check.error("$.accelerators.devices", "ACCELERATOR_DEVICES", "expected an array of up to 256 items")
    else:
        for position, device in enumerate(devices):
            where = f"$.accelerators.devices[{position}]"
            if not isinstance(device, dict):
                check.error(where, "ACCELERATOR_DEVICE", "expected an object")
                continue
            if device.get("backend_candidate") not in BACKENDS:
                check.error(
                    f"{where}.backend_candidate", "ACCELERATOR_BACKEND",
                    "expected cuda, metal or rocm",
                )
            if device.get("device_permission") != "not_tested":
                check.note(
                    f"{where}.device_permission", "PERMISSION_ASSERTION",
                    "the detector never tests permission, so this value came from elsewhere",
                )
            if device.get("runtime_compatibility") != "not_tested":
                check.note(
                    f"{where}.runtime_compatibility", "RUNTIME_ASSERTION",
                    "the detector never tests runtimes, so this value came from elsewhere",
                )

    # Scheduler and privacy
    scheduler = check.section(snapshot, "scheduler", "$")
    if not isinstance(scheduler.get("fields_read"), list):
        check.error("$.scheduler.fields_read", "SCHEDULER_FIELDS", "expected an array")
    privacy = check.section(snapshot, "privacy", "$")
    for key in (
        "absolute_paths_included",
        "environment_values_included",
        "hostnames_included",
        "identifiers_redacted_by_default",
    ):
        if not isinstance(privacy.get(key), bool):
            check.error(f"$.privacy.{key}", "PRIVACY", "expected true or false")
    if any(
        privacy.get(key) is True
        for key in ("absolute_paths_included", "environment_values_included", "hostnames_included")
    ):
        check.note("$.privacy", "PRIVACY_EXPANDED", "the snapshot holds values that are redacted by default")

    for key, code in (("warnings", "WARNINGS"), ("provenance", "PROVENANCE")):
        items = snapshot.get(key)
        if not isinstance(items, list) or len(items) > 512:
            check.error(f"$.{key}", code, "expected an array of up to 512 items")

    order = lambda item: (item["path"], item["code"], item["message"])  # noqa: E731
    return {
        "errors": sorted(check.errors, key=order),
        "kind": "snapshot_validation",
        "notes": sorted(check.notes, key=order),
        "schema_version": SCHEMA_VERSION,
        "valid": not check.errors,
    }


def _walk(left: Any, right: Any, path: str) -> Iterator[dict[str, Any]]:
    """Yield differences in a fixed order: object keys sorted, arrays by index."""
    if isinstance(left, dict) and isinstance(right, dict):
        for key in sorted(left.keys() | right.keys()):
            where = f"{path}.{key}"
            if key not in left:
                yield {"after": right[key], "before": None, "change": "added", "path": where}
            elif key not in right:
                yield {"after": None, "before": left[key], "change": "removed", "path": where}
            else:
                yield from _walk(left[key], right[key], where)
    elif isinstance(left, list) and isinstance(right, list):
        for position in range(max(len(left), len(right))):
            where = f"{path}[{position}]"
            if position >= len(left):
                yield {"after": right[position], "before": None, "change": "added", "path": where}
            elif position >= len(right):
                yield {"after": None, "before": left[position], "change": "removed", "path": where}
            else:
                yield from _walk(left[position], right[position], where)
    elif left != right:
        yield {"after": right, "before": left, "change": "changed", "path": path}


def diff_snapshots(
    before: Mapping[str, Any],
    after: Mapping[str, Any],
    *,
    include_volatile: bool = False,
) -> dict[str, Any]:
    """Compare two valid snapshots. At most CHANGE_LIMIT changes are listed."""
    if not (validate_snapshot(before)["valid"] and validate_snapshot(after)["valid"]):
        raise ToolError("diff needs two snapshots that pass validate")
    left, right = dict(before), dict(after)
    if not include_volatile:
        for key in VOLATILE_KEYS:
            left.pop(key, None)
            right.pop(key, None)
    try:
        changes = list(islice(_walk(left, right, "$"), CHANGE_LIMIT))
    except RecursionError as problem:
        raise ToolError("the snapshots are nested too deeply to compare") from problem
    return {
        "change_count": len(changes),
        "changes": changes,
        "ignored_paths": [] if include_volatile else [f"$.{key}" for key in VOLATILE_KEYS],
        "kind": "snapshot_diff",
        "schema_version": SCHEMA_VERSION,
        "truncated": len(changes) >= CHANGE_LIMIT,
    }


def _parser() -> argparse.ArgumentParser:
    cli = argparse.ArgumentParser(description="Validate one resource snapshot or diff two of them.")
    cli.add_argument("--output", metavar="FILE.json", help="write the report to this new file (mode 0600) instead of stdout")
    cli.add_argument("--force", action="store_true", help="allow --output to replace an existing file")
    actions = cli.add_subparsers(dest="command", required=True)
    one = actions.add_parser("validate", help="check one snapshot against schema 1.1")
    one.add_argument("snapshot", help="snapshot JSON file")
    two = actions.add_parser("diff", help="list the paths that differ between two valid snapshots")
    two.add_argument("before", help="older snapshot JSON file")
    two.add_argument("after", help="newer snapshot JSON file")
    two.add_argument("--include-volatile", action="store_true", help="also compare observed_at")
    return cli


def main(argv: Sequence[str] | None = None) -> int:
    cli = _parser()
    options = cli.parse_args(argv)
    if options.force and not options.output:
        cli.error("--force only works together with --output")
    try:
        if options.command == "validate":
            report = validate_snapshot(load_snapshot(options.snapshot))
            publish(report, options.output, force=options.force)
            return 0 if report["valid"] else 1
        report = diff_snapshots(
            load_snapshot(options.before),
            load_snapshot(options.after),
            include_volatile=options.include_volatile,
        )
        publish(report, options.output, force=options.force)
        return 0
    except ToolError as problem:
        return abort(cli, problem)


if __name__ == "__main__":
    raise SystemExit(main())
