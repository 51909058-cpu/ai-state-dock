"""Claude Code status: local hook events first, then read-only transcript inference."""

from __future__ import annotations

import json
import os
from pathlib import Path
import time

from local_ai import data_dir
from .base import StateSource
from ._agent_events import read_event_state
from ._local_sessions import recent_files, read_tail


CLAUDE_LOOKBACK_SECONDS = 6 * 60 * 60
CLAUDE_ACTIVE_SECONDS = 120
CLAUDE_DONE_SECONDS = 120
CLAUDE_TAIL_BYTES = 128 * 1024
CLAUDE_MAX_RECORDS = 200
CLAUDE_SCAN_MAX_DEPTH = 4
CLAUDE_SCAN_MAX_DIRS = 128
CLAUDE_SCAN_MAX_FILES = 1500
CLAUDE_SCAN_MAX_RESULTS = 8
CLAUDE_SCAN_BUDGET_SECONDS = 0.35

_CLAUDE_DONE_STOPS = frozenset(("end_turn", "stop_sequence", "max_tokens", "refusal"))

TEXT = {
    "idle": "Claude Code 空闲",
    "busy": "Claude Code 正在工作",
    "waiting": "Claude Code 等待你的确认或输入",
    "done": "Claude Code 本轮回复已结束",
    "error": "Claude Code 报告异常",
}


def _is_sidechain(record: dict) -> bool:
    return record.get("isSidechain") is True or str(record.get("isSidechain", "")).lower() == "true"


def infer_state_from_tail(data: bytes, mtime: float, now: float) -> str | None:
    """Infer from the main-chain records in a transcript tail.

    Only record types, block types, stop_reason, and whether a user message is
    non-empty are inspected. Text content (including any thinking blocks) is
    never extracted, logged, or returned.
    """
    age = max(0.0, now - mtime)
    if age > CLAUDE_LOOKBACK_SECONDS:
        return None
    lines = data.splitlines()
    if len(lines) > CLAUDE_MAX_RECORDS:
        lines = lines[-CLAUDE_MAX_RECORDS:]
    for raw in reversed(lines):
        raw = raw.strip()
        if not raw:
            continue
        try:
            record = json.loads(raw)
        except (ValueError, TypeError, RecursionError):
            continue
        if not isinstance(record, dict) or _is_sidechain(record):
            continue
        message = record.get("message")
        if not isinstance(message, dict):
            continue
        kind = record.get("type")
        role = message.get("role")
        if kind not in ("user", "assistant") and role in ("user", "assistant"):
            kind = role
        if kind not in ("user", "assistant"):
            continue

        if kind == "user":
            content = message.get("content")
            if content is None or content == "" or content == []:
                continue
            # A real user prompt or a tool_result record means the turn is active.
            return "busy" if age <= CLAUDE_ACTIVE_SECONDS else "idle"

        content = message.get("content")
        blocks = content if isinstance(content, list) else []
        has_tool_use = any(
            isinstance(block, dict) and block.get("type") == "tool_use" for block in blocks
        )
        stop_reason = message.get("stop_reason")
        if has_tool_use or stop_reason == "tool_use":
            return "busy" if age <= CLAUDE_ACTIVE_SECONDS else "idle"
        if isinstance(stop_reason, str) and stop_reason in _CLAUDE_DONE_STOPS:
            return "done" if age <= CLAUDE_DONE_SECONDS else "idle"
        if stop_reason is None or not isinstance(stop_reason, str):
            # An assistant record without a terminal stop reason is normally a
            # streaming snapshot, so treat it as work in progress.
            return "busy" if age <= CLAUDE_ACTIVE_SECONDS else "idle"
        # Unknown but non-tool stop reasons (for example pause_turn) are not
        # claimed as a finished turn.
        return "busy" if age <= CLAUDE_ACTIVE_SECONDS else "idle"
    return None


class ClaudeCodeSource(StateSource):
    name = "claude"
    poll_interval = 2.0

    def __init__(self) -> None:
        override = os.environ.get("AI_STATE_CLAUDE_HOME") or os.environ.get("CLAUDE_CONFIG_DIR")
        self.root = Path(override).expanduser() if override else Path.home() / ".claude"
        self.event_file = data_dir() / "agent-events" / "claude.json"

    def _infer(self, now: float, after_ms: int = 0) -> str | None:
        candidates = recent_files(
            self.root / "projects",
            suffixes=(".jsonl",),
            lookback_seconds=CLAUDE_LOOKBACK_SECONDS,
            max_depth=CLAUDE_SCAN_MAX_DEPTH,
            max_dirs=CLAUDE_SCAN_MAX_DIRS,
            max_files=CLAUDE_SCAN_MAX_FILES,
            max_entries_per_dir=256,
            max_results=CLAUDE_SCAN_MAX_RESULTS,
            budget_seconds=CLAUDE_SCAN_BUDGET_SECONDS,
            now=now,
        )
        for path, candidate_mtime in candidates:
            if int(candidate_mtime * 1000) <= after_ms:
                continue
            tail = read_tail(path, CLAUDE_TAIL_BYTES)
            if tail is None:
                continue
            data, mtime = tail
            if int(mtime * 1000) <= after_ms:
                continue
            state = infer_state_from_tail(data, mtime, now)
            if state is not None:
                return state
        return None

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
            # A status adapter must never let a filesystem or parser problem
            # escape into the polling loop.
            return None
        return None
