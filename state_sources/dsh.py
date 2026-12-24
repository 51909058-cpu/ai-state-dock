"""Read official Harness lifecycle events or the existing HachimoDock bridge."""

import json
import os
import time

from local_ai import data_dir
from .base import StateSource, read_local_json


class DshSource(StateSource):
    name = "dsh"

    def __init__(self) -> None:
        self.url = os.environ.get("DSH_STATUS_URL", "http://127.0.0.1:17892/sessions")
        self.token = os.environ.get("DSH_STATUS_TOKEN")
        self.live_file = data_dir() / "dsh-live.json"

    def poll(self) -> dict | None:
        try:
            with self.live_file.open("rb") as file:
                snapshot = json.loads(file.read(4096))
            observed = snapshot.get("observed_at")
            if (type(observed) is int and 0 <= time.time() * 1000 - observed < 9000
                    and snapshot.get("state") in ("idle", "busy", "waiting", "done", "error")):
                return {"state": snapshot["state"]}
        except (OSError, ValueError, AttributeError, RecursionError):
            pass
        if not self.token:
            return None
        try:
            payload = read_local_json(self.url, self.token)
        except ConnectionRefusedError:
            return None

        sessions = payload.get("sessions")
        if not isinstance(sessions, list):
            raise ValueError("unexpected DSH /sessions response")
        if not sessions:
            return {"state": "idle"}

        # Either kind of active session takes precedence over terminal results.
        latest = None
        busy = False
        for session in sessions:
            if not isinstance(session, dict):
                raise ValueError("invalid DSH session")
            state, activity = session.get("state"), session.get("status")
            if state == "waiting_user":
                return {"state": "waiting"}
            if state in ("working", "tool_running") or activity == "running":
                busy = True
                continue
            if state not in ("done", "error"):
                if state != "stopped" and activity != "idle":
                    continue
                state = "idle"
            modified = session.get("lastModified", 0)
            if type(modified) is not int:
                modified = 0
            if latest is None or modified > latest[0]:
                latest = modified, state

        if busy:
            return {"state": "busy"}
        if latest is not None:
            return {"state": latest[1]}
        return None
