"""Bounded local session-file discovery for read-only status inference."""

from __future__ import annotations

import os
from pathlib import Path
import time


FUTURE_MTIME_TOLERANCE_SECONDS = 300.0


def recent_files(
    root: Path,
    *,
    suffixes: tuple[str, ...],
    lookback_seconds: float,
    max_depth: int,
    max_dirs: int,
    max_files: int,
    max_entries_per_dir: int,
    max_results: int,
    budget_seconds: float,
    now: float | None = None,
) -> list[tuple[Path, float]]:
    """Return the newest matching regular files with bounded directory work.

    Symlinks are not followed, only a limited number of directory entries are
    inspected, and the scan stops when its wall-clock budget is exhausted.
    """
    now = time.time() if now is None else now
    cutoff = now - lookback_seconds
    latest_allowed = now + FUTURE_MTIME_TOLERANCE_SECONDS
    deadline = time.monotonic() + max(0.0, budget_seconds)
    try:
        if not root.is_dir():
            return []
    except OSError:
        return []

    found: list[tuple[float, str, Path]] = []
    stack: list[tuple[Path, int]] = [(root, 0)]
    dirs_seen = 0
    files_seen = 0
    while stack and dirs_seen < max_dirs and files_seen < max_files:
        if time.monotonic() > deadline:
            break
        directory, depth = stack.pop()
        dirs_seen += 1
        entries = []
        try:
            with os.scandir(directory) as iterator:
                for index, entry in enumerate(iterator):
                    if index >= max_entries_per_dir:
                        break
                    entries.append(entry)
        except OSError:
            continue

        subdirs: list[tuple[float, str]] = []
        for entry in entries:
            if files_seen >= max_files or time.monotonic() > deadline:
                break
            try:
                if entry.is_dir(follow_symlinks=False):
                    if depth >= max_depth:
                        continue
                    try:
                        mtime = entry.stat(follow_symlinks=False).st_mtime
                    except OSError:
                        mtime = 0.0
                    subdirs.append((mtime, entry.path))
                elif entry.is_file(follow_symlinks=False) and entry.name.lower().endswith(suffixes):
                    files_seen += 1
                    mtime = entry.stat(follow_symlinks=False).st_mtime
                    if cutoff <= mtime <= latest_allowed:
                        found.append((mtime, entry.path, Path(entry.path)))
            except OSError:
                continue

        # Visit recently touched subtrees first. The stack is LIFO, so reverse
        # the descending list before pushing it.
        subdirs.sort(key=lambda item: item[0], reverse=True)
        for _mtime, path in reversed(subdirs[:max_dirs]):
            stack.append((Path(path), depth + 1))

    found.sort(key=lambda item: (item[0], item[1]), reverse=True)
    return [(path, mtime) for mtime, _name, path in found[:max_results]]


def read_tail(path: Path, limit: int) -> tuple[bytes, float] | None:
    """Read at most ``limit`` bytes from the end of a file, or return None."""
    try:
        with path.open("rb") as file:
            info = os.fstat(file.fileno())
            file.seek(max(0, info.st_size - limit))
            data = file.read(limit)
            return data, float(info.st_mtime)
    except (OSError, ValueError):
        return None
