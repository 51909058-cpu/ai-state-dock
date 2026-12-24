"""A deterministic source for testing without an AI service or a board."""

from itertools import cycle

from .base import StateSource


class DemoSource(StateSource):
    name = "demo"
    demo_only = True
    poll_interval = 5.0

    def __init__(self) -> None:
        self.states = cycle((
            ("idle", "", 0),
            ("busy", "正在处理", 0),
            ("waiting", "等待回复", 1),
            ("done", "已完成", 0),
            ("error", "演示错误", 1),
        ))

    def poll(self) -> dict:
        state, text, priority = next(self.states)
        return {"state": state, "text": text, "priority": priority}
