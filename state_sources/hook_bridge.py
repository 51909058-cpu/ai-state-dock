"""Generic external-hook bridge using one shared event file."""

from __future__ import annotations

from local_ai import data_dir
from .base import StateSource
from ._agent_events import read_event_state


TEXT = {
    "idle": "外部工具空闲",
    "busy": "外部工具正在工作",
    "waiting": "外部工具等待确认或输入",
    "done": "外部工具本轮已结束",
    "error": "外部工具报告异常",
}


class HookBridgeSource(StateSource):
    name = "hooks"
    poll_interval = 2.0

    def __init__(self) -> None:
        self.event_file = data_dir() / "agent-events" / "hooks.json"

    def poll(self) -> dict | None:
        try:
            state = read_event_state(self.event_file, self.name)
            if state is not None:
                return {"state": state, "text": TEXT[state]}
        except Exception:
            return None
        return None
