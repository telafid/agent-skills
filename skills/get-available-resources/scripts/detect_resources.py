#!/usr/bin/env python3
"""Print a JSON snapshot of the CPU, memory, disk and GPU limits of this process.

Every probe is read-only and bounded: files are read with a size cap, and the
few external tools (nvidia-smi, amd-smi, rocm-smi, sysctl, system_profiler)
run with a fixed argument list, no shell, a timeout and an output cap. The
script allocates no large buffers, changes no affinity and makes no network
calls. Host names, paths, job IDs and visibility variable values are left out.
A failed probe gives null plus an entry in `warnings` and `provenance`.
"""

from __future__ import annotations

import argparse
import csv
import datetime as dt
import importlib
import io
import json
import math
import os
import platform
import re
import shutil
import subprocess
import sys
import threading
from pathlib import Path, PurePosixPath
from typing import Any, Callable, Iterable, Mapping, Sequence

_HERE = str(Path(__file__).resolve().parent)
if _HERE not in sys.path:  # `python3 -I` leaves the script directory out
    sys.path.insert(0, _HERE)

from _common import BYTE_LIMIT, MIB, SCHEMA_VERSION, ToolError, abort, publish  # noqa: E402

GIB = 1 << 30
TIB = 1 << 40
PROBE_OUTPUT_CAP = 64 * 1024
KERNEL_FILE_CAP = 512 * 1024
CGROUP_DEPTH_CAP = 64
CPU_COUNT_CAP = 1 << 20  # highest CPU id is CPU_COUNT_CAP - 1
DEVICE_CAP = 256
SLURM_COUNT_CAP = 1_000_000

# Fixed probe commands. Each runs without a shell.
NVIDIA_QUERY = (
    "nvidia-smi",
    "--query-gpu=index,name,memory.total,memory.free,driver_version,compute_cap",
    "--format=csv,noheader,nounits",
)
NVIDIA_QUERY_OLD_DRIVER = (  # drivers without compute_cap
    "nvidia-smi",
    "--query-gpu=index,name,memory.total,memory.free,driver_version",
    "--format=csv,noheader,nounits",
)
AMD_SMI_QUERY = ("amd-smi", "static", "--asic", "--vram", "--json")
ROCM_SMI_QUERY = ("rocm-smi", "--showproductname", "--showmeminfo", "vram", "--json")
MAC_DISPLAYS_QUERY = ("system_profiler", "SPDisplaysDataType", "-json")
MAC_SYSCTL_QUERY = (
    "sysctl", "-n", "hw.logicalcpu", "hw.physicalcpu", "hw.memsize", "machdep.cpu.brand_string",
)

# Environment variables that may be read. Only their shape is reported.
VISIBILITY_VARS = (
    "CUDA_VISIBLE_DEVICES",
    "HIP_VISIBLE_DEVICES",
    "NVIDIA_VISIBLE_DEVICES",
    "ROCR_VISIBLE_DEVICES",
)
VISIBILITY_VARS_BY_BACKEND = {
    "cuda": ("CUDA_VISIBLE_DEVICES", "NVIDIA_VISIBLE_DEVICES"),
    "rocm": ("ROCR_VISIBLE_DEVICES", "HIP_VISIBLE_DEVICES", "CUDA_VISIBLE_DEVICES"),
    "metal": (),
}
SLURM_VARS = frozenset({
    "SLURM_JOB_ID", "SLURM_JOBID", "SLURM_NODEID",
    "SLURM_CPUS_ON_NODE", "SLURM_CPUS_PER_TASK", "SLURM_JOB_CPUS_PER_NODE",
    "SLURM_MEM_PER_CPU", "SLURM_MEM_PER_NODE",
    "SLURM_NTASKS", "SLURM_NTASKS_PER_NODE", "SLURM_TASKS_PER_NODE",
    "SLURM_GPUS", "SLURM_GPUS_ON_NODE", "SLURM_GPUS_PER_TASK", "SLURM_JOB_GPUS", "SLURM_STEP_GPUS",
})
BACKENDS = ("cuda", "metal", "rocm")
ARM_MACHINES = ("arm64", "aarch64")


# ---------------------------------------------------------------- bookkeeping

class Log:
    """Warnings and provenance records gathered while probing."""

    def __init__(self) -> None:
        self.warnings: list[dict[str, str]] = []
        self.provenance: list[dict[str, str]] = []

    def warn(self, component: str, code: str, message: str, *, info: bool = False) -> None:
        self.warnings.append({
            "code": code,
            "component": component,
            "message": message,
            "severity": "info" if info else "warning",
        })

    def source(self, component: str, source: str, status: str) -> None:
        self.provenance.append({"component": component, "source": source, "status": status})


# ---------------------------------------------------------------- small parsers

def tidy(value: Any, limit: int = 128) -> str | None:
    """One line of printable text, at most LIMIT characters. None when empty."""
    if not isinstance(value, (str, int, float)):
        return None
    words = " ".join(str(value).split())
    printable = "".join(ch for ch in words if ch.isprintable())
    return printable[:limit] or None


def count(value: Any) -> int | None:
    """Parse a base-10 integer in [0, 2**63]. None for anything else."""
    if value is None or isinstance(value, bool):
        return None
    try:
        number = int(str(value).strip(), 10)
    except ValueError:
        return None
    return number if 0 <= number <= BYTE_LIMIT else None


def key_slug(key: Any) -> str:
    """'VRAM Total Memory (B)' -> 'vram_total_memory_b'."""
    return re.sub(r"[^a-z0-9]+", "_", str(key).lower()).strip("_")


def cpu_list_size(text: Any) -> int | None:
    """Number of CPUs in a list such as '0-3,8,10-11'. Ranges are not expanded."""
    if not isinstance(text, str) or not text.strip() or len(text) > 4096:
        return None
    spans = []
    for piece in text.strip().split(","):
        found = re.fullmatch(r"(\d+)(?:-(\d+))?", piece.strip())
        if found is None:
            return None
        low = int(found[1])
        high = int(found[2]) if found[2] is not None else low
        if high < low or high >= CPU_COUNT_CAP:
            return None
        spans.append((low, high))
    spans.sort()
    total, (low, high) = 0, spans[0]
    for next_low, next_high in spans[1:]:
        if next_low > high + 1:  # gap: close the current run
            total += high - low + 1
            low, high = next_low, next_high
        else:
            high = max(high, next_high)
    total += high - low + 1
    return total if total <= CPU_COUNT_CAP else None


def quota_cores(text: str) -> float | None:
    """cgroup cpu.max 'QUOTA PERIOD' -> cores of CPU time. None for 'max' or junk."""
    parts = text.split()
    if len(parts) != 2 or parts[0] == "max":
        return None
    quota, period = count(parts[0]), count(parts[1])
    if not quota or not period:
        return None
    cores = quota / period
    return round(cores, 6) if math.isfinite(cores) and cores > 0 else None


def mib_text_to_bytes(text: str) -> int | None:
    try:
        mib = float(text)
    except ValueError:
        return None
    if not math.isfinite(mib) or mib < 0 or mib > BYTE_LIMIT / MIB:
        return None
    size = round(mib * MIB)
    return size if size <= BYTE_LIMIT else None


# ---------------------------------------------------------------- I/O primitives

def read_capped(path: Path, limit: int = KERNEL_FILE_CAP) -> str:
    """Read a small text file. Raises ValueError when it is larger than LIMIT."""
    with open(path, "rb") as handle:
        data = handle.read(limit + 1)
    if len(data) > limit:
        raise ValueError("file larger than the read cap")
    return data.decode("utf-8", errors="replace")


def peek(path: Path, reader: Callable[[Path], str] = read_capped) -> str | None:
    try:
        return reader(path)
    except (OSError, ValueError, UnicodeError):
        return None


def run_probe(argv: tuple[str, ...], *, timeout: float = 4.0, cap: int = PROBE_OUTPUT_CAP) -> dict[str, Any]:
    """Run one fixed command without a shell and capture at most CAP bytes per stream.

    status: ok, error (nonzero exit), timeout, truncated (output over CAP, the
    process is killed), not_found or start_error.
    """
    if not (isinstance(argv, tuple) and argv and all(isinstance(a, str) and a for a in argv)):
        raise ValueError("probe commands must be fixed tuples of nonempty strings")
    try:
        child = subprocess.Popen(
            list(argv), shell=False,
            stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
        )
    except FileNotFoundError:
        return {"status": "not_found", "stdout": "", "stderr": ""}
    except OSError:
        return {"status": "start_error", "stdout": "", "stderr": ""}

    captured = {"stdout": bytearray(), "stderr": bytearray()}
    overflow = threading.Event()

    def collect(name: str) -> None:
        pipe = getattr(child, name)
        sink = captured[name]
        try:
            for block in iter(lambda: pipe.read(4096), b""):
                room = cap - len(sink)
                sink += block[:max(room, 0)]
                if len(block) > room:
                    overflow.set()
                    try:
                        child.kill()
                    except OSError:
                        pass
        finally:
            try:
                pipe.close()
            except OSError:
                pass

    readers = [threading.Thread(target=collect, args=(n,), daemon=True) for n in captured]
    for reader in readers:
        reader.start()
    expired = False
    try:
        code = child.wait(timeout=timeout)
    except subprocess.TimeoutExpired:
        expired = True
        try:
            child.kill()
        except OSError:
            pass
        code = child.wait()
    for reader in readers:
        reader.join(timeout=1.0)

    if expired:
        status = "timeout"
    elif overflow.is_set():
        status = "truncated"
    else:
        status = "ok" if code == 0 else "error"
    return {
        "returncode": code,
        "status": status,
        "stderr": captured["stderr"].decode("utf-8", errors="replace"),
        "stdout": captured["stdout"].decode("utf-8", errors="replace"),
    }


def import_psutil(log: Log) -> Any | None:
    try:
        module = importlib.import_module("psutil")
    except (ImportError, OSError):
        log.warn("inventory", "PSUTIL_UNAVAILABLE",
                 "psutil is not installed. Standard library sources were used.", info=True)
        log.source("inventory.psutil", "optional_import", "unavailable")
        return None
    log.source("inventory.psutil", "optional_import", "ok")
    return module


def psutil_errors(module: Any) -> tuple[type[BaseException], ...]:
    return (AttributeError, OSError, RuntimeError, ValueError, getattr(module, "Error", OSError))


def mac_sysctl(run: Callable[..., dict[str, Any]], log: Log) -> dict[str, Any]:
    reply = run(MAC_SYSCTL_QUERY, timeout=2.0)
    if reply["status"] != "ok":
        log.warn("platform", "APPLE_SYSCTL_UNAVAILABLE",
                 "sysctl could not be read. Other sources were used.", info=True)
        log.source("platform.apple_sysctl", "sysctl", reply["status"])
        return {}
    lines = reply["stdout"].splitlines()
    if len(lines) < 4:
        log.warn("platform", "APPLE_SYSCTL_PARSE_FAILED", "sysctl output did not have the expected four lines.")
        log.source("platform.apple_sysctl", "sysctl", "parse_error")
        return {}
    log.source("platform.apple_sysctl", "sysctl", "ok")
    return {"logical": count(lines[0]), "physical": count(lines[1]),
            "memory": count(lines[2]), "brand": tidy(lines[3])}


# ---------------------------------------------------------------- CPU

def _plausible_cpus(value: Any) -> bool:
    return isinstance(value, int) and not isinstance(value, bool) and 1 <= value <= CPU_COUNT_CAP


def cores_from_cpuinfo(reader: Callable[[Path], str]) -> int | None:
    """Count distinct (physical id, core id) pairs in /proc/cpuinfo."""
    text = peek(Path("/proc/cpuinfo"), reader)
    if not text:
        return None
    cores = set()
    for stanza in text.split("\n\n"):
        fields = {}
        for line in stanza.splitlines():
            name, colon, value = line.partition(":")
            if colon:
                fields[name.strip().lower()] = value.strip()
        if "physical id" in fields and "core id" in fields:
            cores.add((fields["physical id"], fields["core id"]))
    return len(cores) if _plausible_cpus(len(cores)) else None


def host_cpus(system: str, ps: Any | None, mac: Mapping[str, Any],
              reader: Callable[[Path], str], log: Log) -> dict[str, int | None]:
    # Logical CPUs: the first source that answers wins.
    def from_psutil():
        try:
            return ps.cpu_count(logical=True)
        except psutil_errors(ps):
            return None

    def from_sysconf():
        try:
            online = os.sysconf("SC_NPROCESSORS_ONLN")
        except (AttributeError, OSError, ValueError):
            return None
        return online if online > 0 else None

    def from_cpu_count():
        log.warn("cpu", "PYTHON_CPU_COUNT_FALLBACK",
                 "os.cpu_count() was used for the host count. A Python CPU count override can change it.",
                 info=True)
        return os.cpu_count()

    attempts: list[tuple[str, Callable[[], Any]]] = []
    if ps is not None:
        attempts.append(("psutil.cpu_count", from_psutil))
    if system == "Darwin":
        attempts.append(("sysctl", lambda: mac.get("logical")))
    attempts += [("os.sysconf", from_sysconf), ("os.cpu_count", from_cpu_count)]
    logical, origin = None, "os.cpu_count"
    for origin, attempt in attempts:
        logical = attempt()
        if logical is not None:
            break
    if _plausible_cpus(logical):
        log.source("cpu.host.logical", origin, "ok")
    else:
        logical = None
        log.warn("cpu", "HOST_LOGICAL_CPU_UNKNOWN", "The host logical CPU count is unknown.")
        log.source("cpu.host.logical", origin, "unavailable")

    # Physical cores: never derived from the logical count.
    physical = None
    if ps is not None:
        try:
            candidate = ps.cpu_count(logical=False)
        except psutil_errors(ps):
            candidate = None
        if _plausible_cpus(candidate):
            physical = candidate
            log.source("cpu.host.physical", "psutil.cpu_count", "ok")
    if physical is None and system == "Darwin" and _plausible_cpus(mac.get("physical")):
        physical = mac["physical"]
        log.source("cpu.host.physical", "sysctl", "ok")
    if physical is None and system == "Linux":
        physical = cores_from_cpuinfo(reader)
        if physical is not None:
            log.source("cpu.host.physical", "proc_cpuinfo", "ok")
    if physical is None:
        log.warn("cpu", "HOST_PHYSICAL_CPU_UNKNOWN",
                 "The physical core count is unknown. It was not guessed from logical CPUs.", info=True)
        log.source("cpu.host.physical", "platform_fallbacks", "unavailable")
    return {"logical": logical, "physical": physical}


def process_cpus(ps: Any | None, log: Log) -> dict[str, int | None]:
    affinity, origin = None, None
    if hasattr(os, "sched_getaffinity"):
        try:
            allowed = os.sched_getaffinity(0)
        except (OSError, TypeError, ValueError):
            allowed = None
        if allowed and len(allowed) <= CPU_COUNT_CAP:
            affinity, origin = len(allowed), "os.sched_getaffinity"
    if affinity is None and ps is not None:
        try:
            allowed = ps.Process().cpu_affinity()
        except psutil_errors(ps):
            allowed = None
        if allowed and len(allowed) <= CPU_COUNT_CAP:
            affinity, origin = len(allowed), "psutil.Process.cpu_affinity"
    if affinity is None:
        log.source("cpu.process.affinity_logical", "affinity_apis", "unavailable")
    else:
        log.source("cpu.process.affinity_logical", origin, "ok")

    usable = None
    if callable(getattr(os, "process_cpu_count", None)):  # Python 3.13+
        try:
            candidate = os.process_cpu_count()
        except (OSError, ValueError):
            candidate = None
        if _plausible_cpus(candidate):
            usable = candidate
            log.source("cpu.process.python_available_logical", "os.process_cpu_count", "ok")
    if affinity is None and usable is None:
        log.warn("cpu", "PROCESS_CPU_SCOPE_UNKNOWN", "No API that knows the process CPU set was available.",
                 info=True)
    return {"affinity_logical": affinity, "python_available_logical": usable}


# ---------------------------------------------------------------- cgroup v2

def _no_cgroup(scope: str, detected: bool = False) -> dict[str, Any]:
    return {
        "detected": detected,
        "cpu_quota_cores": None,
        "cpuset_logical": None,
        "memory_available_bytes": None,
        "memory_current_bytes": None,
        "memory_high_bytes": None,
        "memory_max_bytes": None,
        "scope": scope,
    }


def own_cgroup(membership: str) -> tuple[str, ...] | None:
    """Path components of the unified-hierarchy entry ('0::/a/b') in /proc/self/cgroup."""
    for line in membership.splitlines():
        hierarchy, _, rest = line.partition(":")
        controllers, sep, location = rest.partition(":")
        if hierarchy != "0" or controllers != "" or not sep:
            continue
        posix = PurePosixPath(location)
        if not posix.is_absolute():
            return None
        names = tuple(p for p in posix.parts if p not in ("/", ""))
        return None if any(p in (".", "..") for p in names) else names
    return None


def _unescape_mount_field(text: str) -> str:
    return re.sub(r"\\([0-7]{3})", lambda m: chr(int(m[1], 8)), text)


def locate_cgroup(mountinfo: str, names: tuple[str, ...]) -> tuple[Path, tuple[str, ...]] | None:
    """Find the cgroup2 mount that contains NAMES. Return (mountpoint, path below it).

    In a container the mount root can be a subtree, so the leading names that
    the mount root already covers are removed. When several mounts match, the
    one with the shortest root wins because it shows the most ancestors.
    """
    best = None
    for line in mountinfo.splitlines():
        fields = line.split()
        if "-" not in fields:
            continue
        dash = fields.index("-")
        if dash < 6 or dash + 1 >= len(fields) or fields[dash + 1] != "cgroup2":
            continue
        root = PurePosixPath(_unescape_mount_field(fields[3]))
        point = PurePosixPath(_unescape_mount_field(fields[4]))
        if not (root.is_absolute() and point.is_absolute()) or ".." in root.parts or ".." in point.parts:
            continue
        covered = root.parts[1:]
        if names[:len(covered)] != covered:
            continue
        if best is None or len(covered) < best[0]:
            best = (len(covered), Path(str(point)), names[len(covered):])
    return None if best is None else (best[1], best[2])


def _limit_value(text: str | None) -> int | None:
    """Value of memory.max or memory.high. None for 'max', missing or junk."""
    if text is None or text.strip() == "max":
        return None
    return count(text)


def read_cgroup(reader: Callable[[Path], str], log: Log) -> dict[str, Any]:
    """Tightest cgroup v2 limits on this process and all its ancestors. Paths are not reported."""
    base = Path("/sys/fs/cgroup")
    names = own_cgroup(peek(Path("/proc/self/cgroup"), reader) or "")
    mountinfo = peek(Path("/proc/self/mountinfo"), reader)
    if names is not None and mountinfo is not None:
        found = locate_cgroup(mountinfo, names)
        base, names = found if found is not None else (base, None)

    if peek(base / "cgroup.controllers", reader) is None:
        log.source("cgroup_v2", "cgroup.controllers", "unavailable")
        log.warn("cgroup", "CGROUP_V2_UNAVAILABLE",
                 "No cgroup v2 hierarchy was readable. cgroup v1 and other hidden limits are not measured.")
        return _no_cgroup("unknown")
    if names is None:
        log.warn("cgroup", "CGROUP_MEMBERSHIP_UNKNOWN",
                 "cgroup v2 is present but the cgroup of this process could not be determined.")
        return _no_cgroup("unknown", detected=True)
    leaf = base.joinpath(*names)
    if peek(leaf / "cgroup.controllers", reader) is None:
        log.warn("cgroup", "CGROUP_CURRENT_UNAVAILABLE",
                 "The cgroup of this process was not readable. Root limits were not used in its place.")
        return _no_cgroup("unknown", detected=True)

    # Walk from the leaf up to the mount root. Any ancestor can set a tighter limit.
    lineage = [leaf]
    while lineage[-1] != base:
        above = lineage[-1].parent
        if above == lineage[-1] or (above != base and base not in above.parents):
            break
        if len(lineage) == CGROUP_DEPTH_CAP:
            log.warn("cgroup", "CGROUP_DEPTH_BOUNDED", "The cgroup ancestor walk stopped at its depth limit.")
            break
        lineage.append(above)

    quotas, hard, soft, headroom = [], [], [], []
    leaf_usage = None
    for depth, folder in enumerate(lineage):
        cpu_max = peek(folder / "cpu.max", reader)
        if cpu_max is not None:
            cores = quota_cores(cpu_max)
            if cores is not None:
                quotas.append(cores)
            elif not re.fullmatch(r"max\s+[1-9][0-9]*", cpu_max.strip()):
                log.warn("cgroup", "CGROUP_CPU_MAX_INVALID", "A cpu.max file had an unreadable value.")

        max_text = peek(folder / "memory.max", reader)
        high_text = peek(folder / "memory.high", reader)
        usage = count(peek(folder / "memory.current", reader))
        if depth == 0:
            leaf_usage = usage
        ceiling, throttle = _limit_value(max_text), _limit_value(high_text)
        if ceiling is not None:
            hard.append(ceiling)
            if usage is not None:
                headroom.append(max(0, ceiling - usage))
            else:
                log.warn("cgroup", "CGROUP_MEMORY_USAGE_UNKNOWN",
                         "A memory limit has unknown usage, so the remaining memory is only an upper bound.")
        if throttle is not None:
            soft.append(throttle)
        for text, value in ((max_text, ceiling), (high_text, throttle)):
            if value is None and text is not None and text.strip() != "max":
                log.warn("cgroup", "CGROUP_MEMORY_LIMIT_INVALID", "A memory.max or memory.high file had an unreadable value.")

    cpuset_text = peek(leaf / "cpuset.cpus.effective", reader)
    cpuset = cpu_list_size(cpuset_text) if cpuset_text else None
    if cpuset_text and cpuset is None:
        log.warn("cgroup", "CGROUP_CPUSET_PARSE_FAILED", "cpuset.cpus.effective had an unreadable value.")

    log.source("cgroup_v2", "procfs_and_cgroupfs", "ok")
    smallest = lambda values: min(values) if values else None  # noqa: E731
    return {
        "detected": True,
        "cpu_quota_cores": smallest(quotas),
        "cpuset_logical": cpuset,
        "memory_available_bytes": smallest(headroom),
        "memory_current_bytes": leaf_usage,
        "memory_high_bytes": smallest(soft),
        "memory_max_bytes": smallest(hard),
        "scope": "non_root" if names else "root",
    }


# ---------------------------------------------------------------- Slurm

def slurm_count(text: str | None) -> int | None:
    """'4' -> 4, and 'gpu:a100:2' -> 2 (the number after the last colon)."""
    if text is None or not 0 < len(text) <= 128:
        return None
    found = re.fullmatch(r"\d+|(?:[A-Za-z0-9_.+-]+:)+(\d+)", text.strip())
    if found is None:
        return None
    number = int(found[1] if found[1] is not None else found[0])
    return number if number <= SLURM_COUNT_CAP else None


def slurm_memory(text: str | None) -> int | None:
    """'4000' (MiB), '8G', '512K' -> bytes. Zero means unset and gives None."""
    if text is None or not 0 < len(text) <= 128:
        return None
    found = re.fullmatch(r"\s*(\d+)\s*([KkMmGgTt]?)\s*", text)
    if found is None or int(found[1]) == 0:
        return None
    unit = {"": MIB, "K": 1024, "M": MIB, "G": GIB, "T": TIB}[found[2].upper()]
    size = int(found[1]) * unit
    return size if size <= BYTE_LIMIT else None


def slurm_per_node(text: str | None, node: int | None) -> int | None:
    """Read a compressed list such as '4(x2),8' for one node.

    With node=None the value is returned only when every node has the same count.
    """
    if not text or len(text) > 4096:
        return None
    runs = []
    for piece in text.split(","):
        found = re.fullmatch(r"\s*(\d+)(?:\(x(\d+)\))?\s*", piece)
        if found is None:
            return None
        amount = int(found[1])
        repeat = int(found[2]) if found[2] is not None else 1
        if amount > SLURM_COUNT_CAP or not 1 <= repeat <= SLURM_COUNT_CAP:
            return None
        runs.append((amount, repeat))
    if node is None:
        distinct = {amount for amount, _ in runs}
        return distinct.pop() if len(distinct) == 1 else None
    for amount, repeat in runs:
        if node < repeat:
            return amount
        node -= repeat
    return None


def read_slurm(env: Mapping[str, str], log: Log) -> dict[str, Any]:
    """Read allowlisted Slurm variables. Job IDs and node names are never copied."""
    seen = {k: v for k, v in env.items() if k in SLURM_VARS and isinstance(v, str)}
    if not seen:
        log.source("scheduler", "named_slurm_environment", "absent")
        return {
            "allocation": dict.fromkeys((
                "cpu_per_process", "cpus_on_node", "gpus_per_process", "gpus_on_node",
                "memory_effective_bytes", "memory_scope", "tasks",
            )),
            "detected": False,
            "enforcement": "not_applicable",
            "fields_read": [],
            "kind": None,
        }

    per_task = slurm_count(seen.get("SLURM_CPUS_PER_TASK"))
    on_node = slurm_count(seen.get("SLURM_CPUS_ON_NODE"))
    if "SLURM_TASKS_PER_NODE" in seen:
        node = slurm_count(seen.get("SLURM_NODEID"))
        tasks_here = slurm_per_node(seen["SLURM_TASKS_PER_NODE"], node)
    else:
        tasks_here = slurm_count(seen.get("SLURM_NTASKS_PER_NODE"))
    # Node CPUs belong to this process only when it is the single task on the node.
    cpus = per_task
    if cpus is None and on_node is not None and tasks_here == 1:
        cpus = on_node

    per_cpu_mem = slurm_memory(seen.get("SLURM_MEM_PER_CPU"))
    per_node_mem = slurm_memory(seen.get("SLURM_MEM_PER_NODE"))
    memory, memory_scope = None, None
    if per_cpu_mem is not None and cpus is not None:
        memory, memory_scope = min(BYTE_LIMIT, per_cpu_mem * cpus), "per_task_from_per_cpu"
    elif per_node_mem is not None:
        memory, memory_scope = per_node_mem, "shared_per_node"
        if tasks_here is None or tasks_here > 1:
            log.warn("scheduler", "SLURM_MEMORY_SHARED",
                     "Slurm node memory is shared by the tasks on the node. It is only an upper bound here.",
                     info=True)

    log.warn("scheduler", "SLURM_ENFORCEMENT_UNKNOWN",
             "Slurm variables describe the request. They do not show that affinity or cgroups enforce it.",
             info=True)
    if per_task is None and on_node is not None and tasks_here != 1:
        log.warn("scheduler", "SLURM_CPU_SCOPE_SHARED",
                 "The node CPU count was not used as a limit for this process.", info=True)
    log.source("scheduler", "named_slurm_environment", "ok")
    return {
        "allocation": {
            "cpu_per_process": cpus,
            "cpus_on_node": on_node,
            "first_job_cpus_per_node": slurm_per_node(seen.get("SLURM_JOB_CPUS_PER_NODE"), 0),
            "gpus_per_process": slurm_count(seen.get("SLURM_GPUS_PER_TASK")),
            "gpus_on_node": slurm_count(seen.get("SLURM_GPUS_ON_NODE")),
            "gpus_requested": slurm_count(seen.get("SLURM_GPUS")),
            "memory_effective_bytes": memory,
            "memory_scope": memory_scope,
            "tasks": slurm_count(seen.get("SLURM_NTASKS")),
            "tasks_per_node": tasks_here,
        },
        "detected": True,
        "enforcement": "unknown",
        "fields_read": sorted(seen),
        "kind": "slurm",
    }


# ---------------------------------------------------------------- effective limits

def tightest(candidates: Iterable[tuple[str, Any]]) -> tuple[float | None, list[str]]:
    """Smallest positive number among (source, value) pairs, and the sources that give it."""
    usable = [(name, float(v)) for name, v in candidates
              if isinstance(v, (int, float)) and not isinstance(v, bool) and v > 0]
    if not usable:
        return None, []
    low = min(v for _, v in usable)
    return low, sorted(name for name, v in usable if abs(v - low) < 1e-9)


def effective_cpu(host: Mapping[str, Any], process: Mapping[str, Any],
                  cgroup: Mapping[str, Any], slurm: Mapping[str, Any]) -> dict[str, Any]:
    capacity, sources = tightest([
        ("host_logical", host.get("logical")),
        ("process_affinity", process.get("affinity_logical")),
        ("python_process_count", process.get("python_available_logical")),
        ("cgroup_cpuset", cgroup.get("cpuset_logical")),
        ("cgroup_quota", cgroup.get("cpu_quota_cores")),
        ("scheduler_per_process", slurm.get("allocation", {}).get("cpu_per_process")),
    ])
    if capacity is None:
        return {"capacity_cores": None, "limiting_sources": [], "worker_ceiling": 1}
    return {
        "capacity_cores": round(capacity, 6),
        "limiting_sources": sources,
        "worker_ceiling": max(1, min(1024, math.floor(capacity))),
    }


# ---------------------------------------------------------------- memory

def meminfo(text: str) -> dict[str, int | None]:
    sizes = {}
    for line in text.splitlines():
        found = re.fullmatch(r"([A-Za-z_()]+):\s+(\d+)\s+kB", line.strip())
        if found:
            sizes[found[1]] = int(found[2]) * 1024
    return {"total": sizes.get("MemTotal"), "available": sizes.get("MemAvailable"),
            "swap_total": sizes.get("SwapTotal"), "swap_free": sizes.get("SwapFree")}


def read_memory(system: str, machine: str, ps: Any | None, mac: Mapping[str, Any],
                cgroup: Mapping[str, Any], slurm: Mapping[str, Any],
                reader: Callable[[Path], str], log: Log) -> dict[str, Any]:
    total = available = swap_total = swap_free = None
    if ps is not None:
        try:
            ram = ps.virtual_memory()
            total, available = count(ram.total), count(ram.available)
            log.source("memory.host", "psutil.virtual_memory", "ok")
        except psutil_errors(ps):
            pass
        try:
            swap = ps.swap_memory()
            swap_total, swap_free = count(swap.total), count(swap.free)
            log.source("memory.swap", "psutil.swap_memory", "ok")
        except psutil_errors(ps):
            pass

    if system == "Linux" and (total is None or available is None):
        text = peek(Path("/proc/meminfo"), reader)
        if text:
            kernel = meminfo(text)
            total = total or kernel["total"]
            available = kernel["available"] if available is None else available
            swap_total = kernel["swap_total"] if swap_total is None else swap_total
            swap_free = kernel["swap_free"] if swap_free is None else swap_free
            log.source("memory.host", "proc_meminfo", "ok")
    if total is None and system == "Darwin":
        size = mac.get("memory")
        if isinstance(size, int) and size > 0:
            total = size
            log.source("memory.host.total", "sysctl", "ok")
    if total is None:
        try:
            size = os.sysconf("SC_PHYS_PAGES") * os.sysconf("SC_PAGE_SIZE")
        except (AttributeError, OSError, TypeError, ValueError):
            size = 0
        if 0 < size <= BYTE_LIMIT:
            total = size
            log.source("memory.host.total", "os.sysconf", "ok")
    if total is None:
        log.warn("memory", "HOST_MEMORY_TOTAL_UNKNOWN", "The host memory total is unknown.")
    if available is None:
        log.warn("memory", "HOST_MEMORY_AVAILABLE_UNKNOWN",
                 "Host available memory is unknown. It is not measured by allocating memory.", info=True)

    slurm_bytes = slurm.get("allocation", {}).get("memory_effective_bytes")

    def lowest(pairs):
        known = [(name, v) for name, v in pairs if isinstance(v, int) and v >= 0]
        return min((v for _, v in known), default=None), known

    limit, limit_pairs = lowest([
        ("host_total", total),
        ("cgroup_memory_max", cgroup.get("memory_max_bytes")),
        ("scheduler_memory", slurm_bytes),
    ])
    free, free_pairs = lowest([
        ("host_available", available),
        ("cgroup_memory_remaining", cgroup.get("memory_available_bytes")),
        ("scheduler_memory_upper_bound", slurm_bytes),
    ])
    if limit is not None and free is not None:
        free = min(free, limit)
    shared_pool = system == "Darwin" and (
        machine.lower() in ARM_MACHINES or str(mac.get("brand", "")).startswith("Apple ")
    )
    return {
        "cgroup_v2": {
            "available_bytes": cgroup.get("memory_available_bytes"),
            "current_bytes": cgroup.get("memory_current_bytes"),
            "high_bytes": cgroup.get("memory_high_bytes"),
            "max_bytes": cgroup.get("memory_max_bytes"),
        },
        "effective": {
            "available_bytes": free,
            "available_limiting_sources": sorted(n for n, v in free_pairs if free is not None and v == free),
            "hard_limit_bytes": limit,
            "hard_limit_sources": sorted(n for n, v in limit_pairs if limit is not None and v == limit),
            "pressure_threshold_bytes": cgroup.get("memory_high_bytes"),
        },
        "host": {"available_bytes": available, "total_bytes": total},
        "model": "unified_cpu_gpu" if shared_pool else "system_ram",
        "swap": {"free_bytes": swap_free, "total_bytes": swap_total},
    }


# ---------------------------------------------------------------- disk

def read_disk(log: Log) -> dict[str, Any]:
    """Space on the filesystem of the working directory. The path is not reported."""
    report = {
        "capacity_bytes": None,
        "free_bytes": None,
        "scope": "working_filesystem_path_redacted",
        "user_available_bytes": None,
        "writable": None,
        "writability_check": "not_performed",
    }
    try:
        here = Path.cwd()
        usage = shutil.disk_usage(here)
        capacity, free = count(usage.total), count(usage.free)
        if capacity is None or free is None or free > capacity:
            raise ValueError("disk_usage returned inconsistent numbers")
    except (OSError, ValueError):
        log.warn("disk", "DISK_CAPACITY_UNKNOWN", "The working filesystem size could not be read.")
        log.source("disk", "shutil.disk_usage", "unavailable")
        return report
    log.source("disk", "shutil.disk_usage", "ok")

    # statvfs separates blocks free for root (f_bfree) from blocks free for users (f_bavail).
    for_users = free
    if hasattr(os, "statvfs"):
        try:
            info = os.statvfs(here)
            blocks_free = count(info.f_bfree * info.f_frsize)
            blocks_user = count(info.f_bavail * info.f_frsize)
        except (AttributeError, OSError, TypeError, ValueError):
            blocks_free = blocks_user = None
        if blocks_free is not None and blocks_free <= capacity:
            free = blocks_free
        if blocks_user is not None:
            for_users = blocks_user
            log.source("disk.user_available", "os.statvfs", "ok")
    writable = os.access(here, os.W_OK)  # permission check only, nothing is written
    if not writable:
        log.warn("disk", "WORKING_DIRECTORY_NOT_WRITABLE", "The working directory is not writable by this user.")
    report.update({
        "capacity_bytes": capacity,
        "free_bytes": free,
        "user_available_bytes": max(0, min(free, for_users)),
        "writable": bool(writable),
        "writability_check": "os_access_only_no_write_probe",
    })
    return report


# ---------------------------------------------------------------- accelerators

def _gpu(backend: str, vendor: str, index: int, name: str, memory: dict[str, Any], **extra: Any) -> dict[str, Any]:
    entry = {
        "backend_candidate": backend,
        "compute_capability": None,
        "device_class": "gpu",
        "device_permission": "not_tested",
        "driver_version": None,
        "local_index": index,
        "management_query": "visible",
        "memory": memory,
        "name": name,
        "runtime_compatibility": "not_tested",
        "vendor": vendor,
    }
    entry.update(extra)
    return entry


def nvidia_devices(text: str) -> list[dict[str, Any]]:
    """Parse nvidia-smi CSV rows: index, name, total MiB, free MiB, driver[, compute cap]."""
    found = []
    try:
        for row in csv.reader(io.StringIO(text)):
            if len(row) not in (5, 6):
                continue
            index = count(row[0])
            if index is None or index > 4096:
                continue
            found.append(_gpu(
                "cuda", "nvidia", index, tidy(row[1]) or "NVIDIA GPU",
                {
                    "dedicated_free_bytes": mib_text_to_bytes(row[3].strip()),
                    "dedicated_total_bytes": mib_text_to_bytes(row[2].strip()),
                    "model": "dedicated",
                },
                compute_capability=tidy(row[5], 16) if len(row) == 6 else None,
                driver_version=tidy(row[4], 64),
            ))
    except csv.Error:
        return []
    return sorted(found, key=lambda d: d["local_index"])


def _first_named(tree: Any, wanted: set[str]) -> Any:
    """First scalar stored under a key in WANTED (compared as slugs).

    The keys of an object are checked before its children are searched.
    """
    if isinstance(tree, dict):
        for key, value in tree.items():
            if key_slug(key) in wanted and isinstance(value, (str, int, float)):
                return value
        branches = tree.values()
    elif isinstance(tree, list):
        branches = tree
    else:
        return None
    for branch in branches:
        hit = _first_named(branch, wanted)
        if hit is not None:
            return hit
    return None


def _amd_cards(doc: Any) -> list[tuple[int, dict[str, Any]]]:
    """Find per-GPU objects in amd-smi or rocm-smi JSON, keyed by GPU index."""
    cards: list[tuple[int, dict[str, Any]]] = []
    if isinstance(doc, list):
        # amd-smi: a list of objects that carry a "gpu" index or an "asic" block.
        for position, item in enumerate(doc):
            if not isinstance(item, dict):
                continue
            lowered = {str(k).lower(): v for k, v in reversed(list(item.items()))}
            if "gpu" in lowered or "asic" in lowered:
                index = count(lowered.get("gpu", position))
                cards.append((position if index is None else index, item))
    elif isinstance(doc, dict):
        for key, value in doc.items():  # wrappers such as {"gpu_data": [...]}
            if key_slug(key) in ("gpu_data", "gpu_devices", "gpus"):
                cards += _amd_cards(value)
        for key, value in doc.items():  # rocm-smi: {"card0": {...}}
            named = re.fullmatch(r"(?:card|gpu)\s*(\d+)", str(key), re.IGNORECASE)
            if named and isinstance(value, dict):
                cards.append((int(named[1]), value))
        gpu_keys = [k for k in doc if str(k).lower() == "gpu"]
        if not cards and gpu_keys:  # the document is one GPU object
            marker = doc[gpu_keys[0]]
            if not isinstance(marker, (dict, list)):
                cards.append((count(marker) or 0, doc))
    unique: dict[int, dict[str, Any]] = {}
    for index, card in cards:
        unique.setdefault(index, card)
    return sorted(unique.items())


_UNIT_SIZES = (
    (("gib", "gb"), GIB),
    (("mib", "mb"), MIB),
)


def _vram_bytes(block: Mapping[str, Any], inside_vram: bool = False) -> int | None:
    """Total VRAM from either {"SIZE": {"value": 16, "unit": "GB"}} or "VRAM Total Memory (B)": "123"."""
    for key, value in block.items():
        slug = key_slug(key)
        if ("vram" in slug or inside_vram) and ("total" in slug or "size" in slug):
            if isinstance(value, dict):
                lowered = {str(k).lower(): v for k, v in value.items()}
                amount_text, unit = lowered.get("value"), str(lowered.get("unit", "")).lower()
            else:
                amount_text, unit = value, f"{slug} {str(value).lower()}"
            number = re.fullmatch(r"\s*(\d+(?:\.\d+)?)\s*(?:[A-Za-z]+)?\s*", str(amount_text))
            if number is None:
                continue
            amount = float(number[1])
            scale = next((size for marks, size in _UNIT_SIZES if any(m in unit for m in marks)), None)
            if scale is None and ("byte" in unit or unit == "b" or slug.endswith("_b")):
                scale = 1
            if scale is None or not math.isfinite(amount) or amount > BYTE_LIMIT / scale:
                continue
            size = round(amount * scale)
            if 0 <= size <= BYTE_LIMIT:
                return size
        if isinstance(value, dict):
            nested = _vram_bytes(value, inside_vram or slug == "vram")
            if nested is not None:
                return nested
    return None


AMD_NAME_KEYS = {"asic_market_name", "card_model", "card_series", "market_name", "product_name"}


def amd_devices(text: str) -> list[dict[str, Any]]:
    try:
        cards = _amd_cards(json.loads(text))
    except (json.JSONDecodeError, RecursionError):
        return []
    found = []
    for index, card in cards:
        try:
            label = _first_named(card, AMD_NAME_KEYS)
            vram = _vram_bytes(card)
        except RecursionError:
            continue
        found.append(_gpu(
            "rocm", "amd", index, (tidy(label) if label is not None else None) or "AMD GPU",
            {
                "dedicated_free_bytes": None,
                "dedicated_total_bytes": None,
                "reported_total_bytes": vram,
                "model": "device_reported_pool",
            },
        ))
    return sorted(found, key=lambda d: d["local_index"])


def apple_devices(text: str, machine: str) -> list[dict[str, Any]]:
    try:
        doc = json.loads(text)
    except (json.JSONDecodeError, RecursionError):
        return []
    displays = doc.get("SPDisplaysDataType") if isinstance(doc, dict) else None
    if not isinstance(displays, list):
        return []
    found = []
    for index, item in enumerate(displays):
        if not isinstance(item, dict):
            continue
        name = tidy(item.get("sppci_model") or item.get("_name"))
        haystack = f"{item.get('spdisplays_vendor', '')} {name or ''}".lower()
        vendor = next((v for v in ("apple", "amd", "nvidia", "intel") if v in haystack), "unknown")
        integrated = vendor == "apple" and (machine.lower() in ARM_MACHINES or (name or "").startswith("Apple M"))
        cores = item.get("sppci_cores") or item.get("spdisplays_gpu_cores") or item.get("_spdisplays_gpu_cores")
        found.append(_gpu(
            "metal", vendor, index, name or "Apple display accelerator",
            {"dedicated_free_bytes": None, "dedicated_total_bytes": None,
             "model": "unified" if integrated else "unknown"},
            device_class="integrated_gpu" if integrated else "gpu",
            gpu_cores=count(cores),
        ))
    return found


def apple_silicon_placeholder() -> dict[str, Any]:
    return _gpu(
        "metal", "apple", 0, "Apple silicon integrated GPU",
        {"dedicated_free_bytes": None, "dedicated_total_bytes": None, "model": "unified"},
        device_class="integrated_gpu",
        gpu_cores=None,
        management_query="inferred_from_apple_silicon_platform",
    )


def visibility(env: Mapping[str, str]) -> dict[str, Any]:
    """Shape of each *_VISIBLE_DEVICES variable: unset, none, all or restricted with a count."""
    summary = {}
    for var in VISIBILITY_VARS:
        state, entries = "unset", None
        if var in env:
            raw = env[var] if isinstance(env[var], str) else ""
            text = raw.strip()
            if len(raw) > 4096:
                state = "invalid_or_oversized"
            elif text.lower() in ("", "-1", "none", "void"):
                state, entries = "none", 0
            elif text.lower() == "all":
                state = "all"
            else:
                ids = {part.strip() for part in text.split(",")} - {""}
                state, entries = ("restricted" if ids else "none"), min(len(ids), 4096)
        summary[var] = {"entry_count": entries, "set": var in env, "state": state, "value_redacted": True}
    return summary


def upper_bounds(devices: Sequence[Mapping[str, Any]], seen_vars: Mapping[str, Mapping[str, Any]],
                 slurm: Mapping[str, Any]) -> dict[str, int | None]:
    """Most devices per backend this process could use: listed devices capped by Slurm and *_VISIBLE_DEVICES."""
    allocation = slurm.get("allocation", {})
    slurm_gpus = allocation.get("gpus_per_process")
    if slurm_gpus is None:
        slurm_gpus = allocation.get("gpus_on_node")
    bounds: dict[str, int | None] = {}
    for backend, variables in VISIBILITY_VARS_BY_BACKEND.items():
        listed = sum(1 for d in devices if d.get("backend_candidate") == backend)
        if not listed:
            bounds[backend] = None
            continue
        caps = [listed]
        if isinstance(slurm_gpus, int):
            caps.append(slurm_gpus)
        for var in variables:
            shape = seen_vars.get(var, {})
            if shape.get("state") == "none":
                caps.append(0)
            elif shape.get("state") == "restricted" and isinstance(shape.get("entry_count"), int):
                caps.append(shape["entry_count"])
        bounds[backend] = min(caps)
    return bounds


def _probe_failed(log: Log, reply: Mapping[str, Any], *, component: str, tool: str, code: str) -> None:
    status = str(reply.get("status", "error"))
    log.source(component, tool, status)
    if status == "not_found":
        return  # tool not installed: nothing to report
    log.warn(component, code, f"The read-only {tool} query failed with status {status}.",
             info=status in ("error", "start_error"))


def read_accelerators(system: str, machine: str, env: Mapping[str, str], slurm: Mapping[str, Any],
                      run: Callable[..., dict[str, Any]], log: Log) -> dict[str, Any]:
    devices: list[dict[str, Any]] = []

    # NVIDIA. Older drivers reject compute_cap, so retry without it after an error exit.
    reply = run(NVIDIA_QUERY, timeout=4.0)
    if reply["status"] == "error":
        retry = run(NVIDIA_QUERY_OLD_DRIVER, timeout=4.0)
        if retry["status"] == "ok":
            reply = retry
    if reply["status"] == "ok":
        found = nvidia_devices(reply.get("stdout", ""))
        log.source("accelerators.nvidia", "nvidia-smi", "ok")
        if reply.get("stdout", "").strip() and not found:
            log.warn("accelerators", "NVIDIA_OUTPUT_PARSE_FAILED", "nvidia-smi output did not match the expected CSV.")
        devices += found
    else:
        _probe_failed(log, reply, component="accelerators.nvidia", tool="nvidia-smi", code="NVIDIA_QUERY_FAILED")

    # AMD. amd-smi first, then the older rocm-smi.
    tool, reply = "amd-smi", run(AMD_SMI_QUERY, timeout=4.0)
    found = amd_devices(reply.get("stdout", "")) if reply["status"] == "ok" else []
    if not found and reply["status"] in ("not_found", "error", "start_error"):
        tool, reply = "rocm-smi", run(ROCM_SMI_QUERY, timeout=4.0)
        found = amd_devices(reply.get("stdout", "")) if reply["status"] == "ok" else []
    if reply["status"] == "ok":
        log.source("accelerators.amd", tool, "ok")
        if reply.get("stdout", "").strip() and not found:
            log.warn("accelerators", "AMD_OUTPUT_PARSE_FAILED", f"{tool} output did not match the expected JSON.")
    else:
        _probe_failed(log, reply, component="accelerators.amd", tool=tool, code="AMD_QUERY_FAILED")
    devices += found

    # Apple. On Apple silicon an integrated GPU is assumed when the query lists none.
    if system == "Darwin":
        reply = run(MAC_DISPLAYS_QUERY, timeout=5.0)
        found = apple_devices(reply.get("stdout", ""), machine) if reply["status"] == "ok" else []
        if reply["status"] == "ok":
            log.source("accelerators.apple", "system_profiler", "ok")
        else:
            _probe_failed(log, reply, component="accelerators.apple", tool="system_profiler",
                          code="APPLE_ACCELERATOR_QUERY_FAILED")
        if not found and machine.lower() in ARM_MACHINES:
            found = [apple_silicon_placeholder()]
        devices += found

    devices.sort(key=lambda d: (str(d.get("backend_candidate")), int(d.get("local_index", 0)), str(d.get("name"))))
    if len(devices) > DEVICE_CAP:
        del devices[DEVICE_CAP:]
        log.warn("accelerators", "ACCELERATOR_DEVICE_LIST_BOUNDED", f"Only the first {DEVICE_CAP} devices are listed.")
    if devices:
        log.warn("accelerators", "ACCELERATOR_RUNTIME_NOT_TESTED",
                 "A listed device is a candidate. Permission and framework support were not tested.", info=True)
    seen_vars = visibility(env)
    return {
        "candidate_counts": {b: sum(1 for d in devices if d.get("backend_candidate") == b) for b in BACKENDS},
        "candidate_upper_bounds": upper_bounds(devices, seen_vars, slurm),
        "devices": devices,
        "runtime_usable_devices": None,
        "visibility_environment": seen_vars,
    }


def no_accelerators(env: Mapping[str, str], log: Log) -> dict[str, Any]:
    log.source("accelerators", "user_option", "skipped")
    return {
        "candidate_counts": dict.fromkeys(BACKENDS, 0),
        "candidate_upper_bounds": dict.fromkeys(BACKENDS),
        "devices": [],
        "runtime_usable_devices": None,
        "visibility_environment": visibility(env),
    }


# ---------------------------------------------------------------- container

def container_hints(cgroup: Mapping[str, Any]) -> dict[str, Any]:
    clues = []
    for marker, clue in ((Path("/.dockerenv"), "docker_marker"), (Path("/run/.containerenv"), "containerenv_marker")):
        try:
            if marker.exists():
                clues.append(clue)
        except OSError:
            pass
    limited = any(cgroup.get(k) is not None for k in ("cpu_quota_cores", "cpuset_logical", "memory_max_bytes"))
    if cgroup.get("detected") and limited:
        clues.append("cgroup_limit")  # evidence only, not proof of a container
    runtime = None
    if "docker_marker" in clues:
        runtime = "docker_or_compatible"
    elif "containerenv_marker" in clues:
        runtime = "oci_compatible"
    return {"detected": runtime is not None, "evidence": sorted(clues), "runtime": runtime}


# ---------------------------------------------------------------- assembly

def utc_now() -> str:
    return dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def collect_snapshot(
    *,
    skip_accelerators: bool = False,
    environ: Mapping[str, str] | None = None,
    reader: Callable[[Path], str] = read_capped,
    run: Callable[..., dict[str, Any]] = run_probe,
) -> dict[str, Any]:
    """Build the snapshot dict. A failed probe adds a warning and does not raise."""
    log = Log()
    env = os.environ if environ is None else environ
    system = tidy(platform.system(), 64) or "Unknown"
    machine = tidy(platform.machine(), 64) or "unknown"

    ps = import_psutil(log)
    mac = mac_sysctl(run, log) if system == "Darwin" else {}
    host = host_cpus(system, ps, mac, reader, log)
    process = process_cpus(ps, log)
    cgroup = read_cgroup(reader, log) if system == "Linux" else _no_cgroup("not_applicable")
    slurm = read_slurm(env, log)
    memory = read_memory(system, machine, ps, mac, cgroup, slurm, reader, log)
    accelerators = (no_accelerators(env, log) if skip_accelerators
                    else read_accelerators(system, machine, env, slurm, run, log))
    disk = read_disk(log)

    warnings = sorted(log.warnings, key=lambda w: (w["component"], w["code"], w["message"]))
    provenance = sorted(log.provenance, key=lambda p: (p["component"], p["source"], p["status"]))
    if any(w["severity"] == "warning" for w in warnings):
        completeness = "partial"
    elif warnings:
        completeness = "complete_with_informational_notes"
    else:
        completeness = "complete"

    return {
        "accelerators": accelerators,
        "cgroup_v2": {"detected": cgroup["detected"], "scope": cgroup["scope"]},
        "completeness": completeness,
        "container": container_hints(cgroup),
        "cpu": {
            "cgroup_v2": {"cpuset_logical": cgroup["cpuset_logical"], "quota_cores": cgroup["cpu_quota_cores"]},
            "effective": effective_cpu(host, process, cgroup, slurm),
            "host": host,
            "process": process,
        },
        "disk": disk,
        "memory": memory,
        "observed_at": utc_now(),
        "platform": {
            "machine": machine,
            "python_version": tidy(platform.python_version(), 64) or "unknown",
            "system": system,
        },
        "privacy": {
            "absolute_paths_included": False,
            "environment_values_included": False,
            "hostnames_included": False,
            "identifiers_redacted_by_default": True,
        },
        "provenance": provenance,
        "scheduler": slurm,
        "schema_version": SCHEMA_VERSION,
        "snapshot_kind": "effective_resource_snapshot",
        "warnings": warnings,
    }


def main(argv: Sequence[str] | None = None) -> int:
    cli = argparse.ArgumentParser(description="Print the effective CPU, memory, disk and GPU limits of this process as JSON.")
    cli.add_argument("--output", metavar="FILE.json", help="write to this new file in the working directory (mode 0600) instead of stdout")
    cli.add_argument("--force", action="store_true", help="allow --output to replace an existing file")
    cli.add_argument("--skip-accelerators", action="store_true", help="do not run the GPU management tools")
    options = cli.parse_args(argv)
    if options.force and not options.output:
        cli.error("--force only works together with --output")
    try:
        publish(collect_snapshot(skip_accelerators=options.skip_accelerators), options.output, force=options.force)
    except ToolError as problem:
        return abort(cli, problem)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
