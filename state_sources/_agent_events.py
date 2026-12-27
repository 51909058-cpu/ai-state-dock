"""Shared reader for the small hook-event files written by report_agent.py."""

from __future__ import annotations

from collections.abc import Callable
import json
from pathlib import Path
import time


EVENT_MAX_BYTES = 4096
EVENT_FUTURE_TOLERANCE_MS = 5 * 60 * 1000

# state: (time it stays in that state, time until the stale file stops being useful)
# After the first window idle is only a fallback when no newer evidence exists.
# After the second the event expires completely. Explicit idle lasts one day.
EVENT_LIFETIMES_MS = {
    "busy": (30_000, 10 * 60 * 1000),
    "waiting": (30 * 60 * 1000, 60 * 60 * 1000),
    "done": (90_000, 10 * 60 * 1000),
    "error": (90_000, 10 * 60 * 1000),
    "idle": (24 * 60 * 60 * 1000, 24 * 60 * 60 * 1000),
}


def read_event_state(path: Path, expected_source: str, *, now_ms: int | None = None,
                     newer_state: Callable[[int], str | None] | None = None) -> str | None:
    """Return the live state for an event file, or None if it is unusable.

    The event text is intentionally not read back: adapters use their own
    generic phrases, so no caller-supplied free text can reach the UI.
    """
    try:
        with path.open("rb") as file:
            raw = file.read(EVENT_MAX_BYTES + 1)
        if len(raw) > EVENT_MAX_BYTES:
            return None
        payload = json.loads(raw.decode("utf-8-sig"))
        if not isinstance(payload, dict):
            return None
        # Older writers may omit source; the filename is then authoritative.
        if payload.get("source", expected_source) != expected_source:
            return None
        state = payload.get("state")
        if state not in EVENT_LIFETIMES_MS:
            return None
        observed = payload.get("observed_at")
        if type(observed) is not int or observed <= 0:
            return None
        now = int(time.time() * 1000) if now_ms is None else now_ms
        if observed > now + EVENT_FUTURE_TOLERANCE_MS:
            return None
        age = max(0, now - observed)
        active_until, idle_until = EVENT_LIFETIMES_MS[state]
        if age <= active_until:
            return state
    except (OSError, ValueError, TypeError, RecursionError, UnicodeError):
        return None
    if age > idle_until:
        return None
    if newer_state is not None:
        return newer_state(observed) or "idle"
    return "idle"
