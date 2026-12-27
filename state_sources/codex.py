"""Follow the turn lifecycle of one local Codex conversation."""

import json
import os
from pathlib import Path
import time
from uuid import UUID

from usage import codex_snapshot
from .base import StateSource


TURN_STATES = {
    "task_started": ("busy", "正在处理这轮对话"),
    "task_complete": ("done", "本轮回复已结束"),
    "turn_aborted": ("idle", "本轮已中止"),
}
EVENT_MARKERS = (*tuple(f'"{kind}"'.encode("ascii") for kind in TURN_STATES), b'"token_count"')
ACTIVITY_TIMEOUT = 120


class CodexSource(StateSource):
    name = "codex"

    def __init__(self) -> None:
        self.live = None
        codex_home = os.environ.get("CODEX_HOME") or Path.home() / ".codex"
        self.sessions = Path(codex_home).expanduser() / "sessions"
        thread = os.environ.get("AI_STATE_CODEX_THREAD_ID") or os.environ.get("CODEX_THREAD_ID")
        self.thread = str(UUID(thread)) if thread else None
        self.log_path: Path | None = None
        self.reset()

    def poll(self) -> dict | None:
        # State and quota are independent. An active status alone must not
        # starve the incremental token_count fallback when limits are absent.
        official = self.live.thread_state if self.live else None
        if official is None:
            return self.poll_log()
        if self.live.usage_snapshot is None:
            try:
                self.poll_log()
            except OSError:
                pass  # Unreadable fallback data cannot invalidate a live status.
        return official

    def poll_log(self) -> dict | None:
        if self.thread is None:
            return None
        if self.log_path is None:
            self.log_path = next(self.sessions.rglob(f"rollout-*-{self.thread}.jsonl"), None)
            if self.log_path is None:
                return None

        try:
            with self.log_path.open("rb") as log:
                info = os.fstat(log.fileno())
                if info.st_size < self.offset:
                    self.reset()
                log.seek(self.offset)
                while line := log.readline():
                    if not line.endswith(b"\n"):
                        break  # A poll can land while Codex is appending a record.
                    self.offset = log.tell()
                    if b'"event_msg"' not in line or not any(marker in line for marker in EVENT_MARKERS):
                        continue
                    self.read_event(line)
                if time.time() - info.st_mtime >= ACTIVITY_TIMEOUT:
                    # Silence is not an idle observation. Let the server expire
                    # the last turn while keeping quota telemetry independent.
                    self.latest = None
        except FileNotFoundError:
            self.log_path = None
            self.reset()
        return self.latest

    def reset(self) -> None:
        self.offset = 0
        self.active_turn = None
        self.latest = None
        self.usage_snapshot = None

    def read_event(self, line: bytes) -> None:
        try:
            record = json.loads(line)
        except (ValueError, RecursionError):
            return
        if not isinstance(record, dict) or record.get("type") != "event_msg":
            return
        event = record.get("payload")
        if not isinstance(event, dict):
            return
        kind, turn = event.get("type"), event.get("turn_id")
        if kind == "token_count":
            snapshot = codex_snapshot(record)
            if snapshot is not None:
                self.usage_snapshot = snapshot
            return
        root = event.get("root_turn_id")
        if not isinstance(kind, str) or kind not in TURN_STATES or not isinstance(turn, str):
            return
        if root is not None and root != turn:
            return
        if kind == "task_started":
            self.active_turn = turn
        elif turn == self.active_turn:
            self.active_turn = None
        else:
            return
        state, text = TURN_STATES[kind]
        self.latest = {"state": state, "text": text}
