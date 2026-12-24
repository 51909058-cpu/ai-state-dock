"""Read Coopanion's desktop pet status API without sending any commands."""

import os

from .base import StateSource, read_local_json


class CoopanionSource(StateSource):
    name = "coopanion"

    def __init__(self) -> None:
        self.url = os.environ.get("COOPANION_STATUS_URL", "http://127.0.0.1:7797/api/state")

    def poll(self) -> dict | None:
        try:
            snapshot = read_local_json(self.url)
        except ConnectionRefusedError:
            return None

        # The pet API exposes its activity bubble. Tool timers also appear as activity.
        if not {"status", "statusBubble", "saidBubbles"} <= snapshot.keys():
            raise ValueError("unexpected Coopanion /api/state response")
        status = snapshot["status"]
        if status is None:
            return {"state": "idle"}
        if not isinstance(status, dict) or not isinstance(status.get("kind"), str):
            raise ValueError("invalid Coopanion status")
        return {"state": "busy"}
