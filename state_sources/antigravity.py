"""Read Antigravity's local conversation status without modifying its database."""

import ctypes
import json
import os
from pathlib import Path
import sqlite3

from .base import StateSource


_BUSY_STATUSES = frozenset((
    "CASCADE_RUN_STATUS_BUSY",
    "CASCADE_RUN_STATUS_RUNNING",
    "CASCADE_RUN_STATUS_CANCELING",
))


def _process_alive(pid) -> bool:
    if type(pid) is not int or pid <= 0:
        return False
    if os.name == "nt":
        from ctypes import wintypes

        kernel = ctypes.WinDLL("kernel32", use_last_error=True)
        kernel.OpenProcess.argtypes = [wintypes.DWORD, wintypes.BOOL, wintypes.DWORD]
        kernel.OpenProcess.restype = wintypes.HANDLE
        kernel.GetExitCodeProcess.argtypes = [wintypes.HANDLE, ctypes.POINTER(wintypes.DWORD)]
        kernel.GetExitCodeProcess.restype = wintypes.BOOL
        kernel.CloseHandle.argtypes = [wintypes.HANDLE]
        handle = kernel.OpenProcess(0x1000, False, pid)  # PROCESS_QUERY_LIMITED_INFORMATION
        if not handle:
            return False
        try:
            code = wintypes.DWORD()
            if not kernel.GetExitCodeProcess(handle, ctypes.byref(code)):
                return False
            return code.value == 259  # STILL_ACTIVE
        finally:
            kernel.CloseHandle(handle)
    try:
        os.kill(pid, 0)
    except OSError:
        return False
    return True


class AntigravitySource(StateSource):
    name = "antigravity"
    poll_interval = 2.0

    def __init__(self) -> None:
        root = Path(os.environ.get("ANTIGRAVITY_HOME", Path.home() / ".gemini" / "antigravity"))
        self.database = Path(os.environ.get(
            "ANTIGRAVITY_STATE_DB", root / "conversation_summaries.db"))
        self.daemon = root / "daemon"

    def _server_alive(self) -> bool:
        """A leftover SQLite file is not an active source when the app is closed."""
        try:
            files = sorted(self.daemon.glob("hub_*.json"), key=lambda path: path.stat().st_mtime,
                           reverse=True)
        except OSError:
            return False
        for path in files:
            try:
                snapshot = json.loads(path.read_text(encoding="utf-8"))
            except (OSError, ValueError):
                continue
            if _process_alive(snapshot.get("pid")):
                return True
        return False

    def poll(self) -> dict | None:
        if not self.database.is_file() or not self._server_alive():
            return None
        # mode=ro guarantees this is only a passive read. Busy is also exposed
        # by not_fully_idle in newer Antigravity builds.
        uri = self.database.as_uri() + "?mode=ro"
        try:
            connection = sqlite3.connect(uri, uri=True, timeout=0.5)
            try:
                rows = connection.execute(
                    "SELECT status, not_fully_idle, killed FROM conversation_summaries"
                ).fetchall()
            finally:
                connection.close()
        except sqlite3.Error:
            return None
        if not rows:
            return {"state": "idle"}
        busy = any(
            (str(status).upper() in _BUSY_STATUSES or bool(not_idle)) and not killed
            for status, not_idle, killed in rows
        )
        return {"state": "busy" if busy else "idle"}
