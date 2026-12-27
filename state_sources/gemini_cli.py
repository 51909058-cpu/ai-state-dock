"""Gemini CLI status: local hook events first, then a bounded mtime probe."""

from __future__ import annotations

import os
from pathlib import Path
import time

from local_ai import data_dir
from .base import StateSource
from ._agent_events import read_event_state
from ._local_sessions import FUTURE_MTIME_TOLERANCE_SECONDS


GEMINI_ACTIVE_SECONDS = 25.0
GEMINI_RECENT_SECONDS = 6 * 60 * 60.0
GEMINI_MAX_PROJECTS = 128
GEMINI_MAX_PROJECT_ENTRIES = 256
GEMINI_MAX_CHAT_FILES = 512
GEMINI_MAX_CHAT_ENTRIES = 128
GEMINI_SCAN_BUDGET_SECONDS = 0.30

TEXT = {
    "idle": "Gemini CLI 空闲",
    "busy": "Gemini CLI 正在工作",
    "waiting": "Gemini CLI 等待确认或输入",
    "done": "Gemini CLI 本轮已结束",
    "error": "Gemini CLI 报告异常",
}


def latest_chat_mtime(root: Path, now: float) -> float | None:
    """Probe ~/.gemini/tmp/*/chats/*.json for the newest write time.

    Only directory metadata is read; chat contents are never opened.
    """
    tmp = root / "tmp"
    cutoff = now - GEMINI_RECENT_SECONDS
    latest_allowed = now + FUTURE_MTIME_TOLERANCE_SECONDS
    deadline = time.monotonic() + GEMINI_SCAN_BUDGET_SECONDS
    projects: list[tuple[float, str]] = []
    try:
        with os.scandir(tmp) as iterator:
            for index, entry in enumerate(iterator):
                if index >= GEMINI_MAX_PROJECT_ENTRIES or time.monotonic() > deadline:
                    break
                try:
                    if not entry.is_dir(follow_symlinks=False):
                        continue
                    mtime = entry.stat(follow_symlinks=False).st_mtime
                except OSError:
                    continue
                projects.append((mtime, entry.path))
    except OSError:
        return None

    best: float | None = None
    files_seen = 0
    projects.sort(key=lambda item: item[0], reverse=True)
    for _project_mtime, project_path in projects[:GEMINI_MAX_PROJECTS]:
        if time.monotonic() > deadline or files_seen >= GEMINI_MAX_CHAT_FILES:
            break
        chats = Path(project_path) / "chats"
        try:
            with os.scandir(chats) as iterator:
                for index, entry in enumerate(iterator):
                    if index >= GEMINI_MAX_CHAT_ENTRIES or time.monotonic() > deadline:
                        break
                    try:
                        if not entry.is_file(follow_symlinks=False):
                            continue
                        if not entry.name.lower().endswith(".json"):
                            continue
                        files_seen += 1
                        mtime = entry.stat(follow_symlinks=False).st_mtime
                    except OSError:
                        continue
                    if cutoff <= mtime <= latest_allowed and (best is None or mtime > best):
                        best = mtime
        except OSError:
            continue
    return best


class GeminiCliSource(StateSource):
    name = "gemini"
    poll_interval = 2.0

    def __init__(self) -> None:
        override = os.environ.get("AI_STATE_GEMINI_HOME")
        self.root = Path(override).expanduser() if override else Path.home() / ".gemini"
        self.event_file = data_dir() / "agent-events" / "gemini.json"

    def _infer(self, now: float, after_ms: int = 0) -> str | None:
        mtime = latest_chat_mtime(self.root, now)
        if mtime is None or int(mtime * 1000) <= after_ms:
            return None
        age = max(0.0, now - mtime)
        if age <= GEMINI_ACTIVE_SECONDS:
            return "busy"
        # A recently written session file is only evidence that a session
        # existed; it is not reliable enough to claim the last turn succeeded.
        return "idle"

    def poll(self) -> dict | None:
        try:
            now = time.time()
            state = read_event_state(self.event_file, self.name, now_ms=int(now * 1000),
                                     newer_state=lambda after: self._infer(now, after))
            if state is None:
                state = self._infer(now)
            if state is not None:
                return {"state": state, "text": TEXT[state]}
        except Exception:
            return None
        return None
