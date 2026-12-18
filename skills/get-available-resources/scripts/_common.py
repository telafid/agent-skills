#!/usr/bin/env python3
"""Helpers shared by the resource scripts: JSON output, safe file I/O, number checks.

This module is imported by the command scripts. It is not a command itself.
Only the Python standard library is used.
"""

from __future__ import annotations

import argparse
import json
import math
import os
import stat
import sys
from pathlib import Path
from typing import Any

SCHEMA_VERSION = "1.1"
SNAPSHOT_SIZE_LIMIT = 1 << 20  # 1 MiB
WORKER_LIMIT = 1024
TASK_LIMIT = 1_000_000_000
BYTE_LIMIT = 1 << 63
MIB = 1 << 20


class ToolError(ValueError):
    """An expected failure. The CLI prints its text and exits with status 2."""


def render(document: Any) -> str:
    """Return stable JSON text: sorted keys, two-space indent, no NaN."""
    try:
        body = json.dumps(
            document, sort_keys=True, indent=2, ensure_ascii=False, allow_nan=False
        )
    except (TypeError, ValueError, RecursionError) as problem:
        raise ToolError("the result cannot be encoded as JSON") from problem
    return body + "\n"


def _target_file(name: str) -> Path:
    """Accept only a bare `*.json` file name and place it in the working directory."""
    if not name or len(name) > 255:
        raise ToolError("--output needs a short file name ending in .json")
    as_path = Path(name)
    if as_path.is_absolute() or as_path.drive or len(as_path.parts) != 1:
        raise ToolError("--output takes a file name in the working directory, not a path")
    if as_path.name in (".", "..") or as_path.suffix.lower() != ".json":
        raise ToolError("--output file name must end in .json")
    return Path.cwd() / as_path.name


def publish(document: Any, output: str | None = None, *, force: bool = False) -> None:
    """Print DOCUMENT as JSON, or write it to a new private file (mode 0600).

    An existing file is replaced only with force=True. Symbolic links and
    files with more than one hard link are refused.
    """
    text = render(document)
    if output is None:
        sys.stdout.write(text)
        return

    target = _target_file(output)
    mode = os.O_WRONLY | os.O_CREAT
    mode |= 0 if force else os.O_EXCL
    mode |= getattr(os, "O_NONBLOCK", 0) | getattr(os, "O_NOFOLLOW", 0)
    handle = -1
    try:
        if target.is_symlink():
            raise ToolError("--output must not be a symbolic link")
        handle = os.open(target, mode, 0o600)
        details = os.fstat(handle)
        if not stat.S_ISREG(details.st_mode) or details.st_nlink != 1:
            raise ToolError("--output must be a plain file with a single link")
        if force:
            os.ftruncate(handle, 0)
        if hasattr(os, "fchmod"):
            os.fchmod(handle, 0o600)
        with os.fdopen(handle, "w", encoding="utf-8") as sink:
            handle = -1  # the file object owns the descriptor now
            sink.write(text)
            sink.flush()
            os.fsync(sink.fileno())
    except FileExistsError as problem:
        raise ToolError(f"{target.name} exists already. Pass --force to replace it") from problem
    except OSError as problem:
        raise ToolError(f"writing the output file failed ({type(problem).__name__})") from problem
    finally:
        if handle >= 0:
            os.close(handle)


def load_snapshot(name: str) -> dict[str, Any]:
    """Read a JSON object from a plain file of at most 1 MiB. Links are refused."""
    source = Path(name)
    try:
        if source.is_symlink():
            raise ToolError("the snapshot must not be a symbolic link")
        mode = os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0) | getattr(os, "O_NONBLOCK", 0)
        with os.fdopen(os.open(source, mode), "rb") as stream:
            if not stat.S_ISREG(os.fstat(stream.fileno()).st_mode):
                raise ToolError("the snapshot must be a plain file")
            if os.fstat(stream.fileno()).st_size > SNAPSHOT_SIZE_LIMIT:
                raise ToolError(f"the snapshot is larger than {SNAPSHOT_SIZE_LIMIT} bytes")
            raw = stream.read(SNAPSHOT_SIZE_LIMIT + 1)
    except ToolError:
        raise
    except OSError as problem:
        raise ToolError(f"reading the snapshot failed ({type(problem).__name__})") from problem
    if len(raw) > SNAPSHOT_SIZE_LIMIT:
        raise ToolError(f"the snapshot is larger than {SNAPSHOT_SIZE_LIMIT} bytes")
    try:
        document = json.loads(raw)
    except (ValueError, UnicodeDecodeError, RecursionError) as problem:
        raise ToolError("the snapshot is not UTF-8 JSON") from problem
    if not isinstance(document, dict):
        raise ToolError("the snapshot must be a JSON object")
    return document


def finite(value: Any, *, low: float = 0.0, high: float = float(BYTE_LIMIT)) -> float | None:
    """Return VALUE as a float when it is a real number in [low, high], else None.

    Booleans are not numbers here.
    """
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    try:
        number = float(value)
    except OverflowError:
        return None
    if math.isfinite(number) and low <= number <= high:
        return number
    return None


def int_option(low: int, high: int):
    """Build an argparse type that accepts base-10 integers in [low, high]."""

    def convert(text: str) -> int:
        try:
            number = int(text, 10)
        except ValueError as problem:
            raise argparse.ArgumentTypeError("expected an integer") from problem
        if number < low or number > high:
            raise argparse.ArgumentTypeError(f"expected a value from {low} to {high}")
        return number

    return convert


def abort(parser: argparse.ArgumentParser, problem: Exception) -> int:
    """Print one error line to stderr and exit with status 2, without a traceback."""
    parser.exit(2, f"{parser.prog}: error: {problem}\n")
    return 2
