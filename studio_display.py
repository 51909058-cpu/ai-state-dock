"""Keep only the current room frame and accept taps and hardware actions on recently shown frames."""

import asyncio
from collections import deque
from dataclasses import dataclass
import hmac
from secrets import randbelow, token_urlsafe
import struct
import time
import zlib


MAX_JPEG = 64 * 1024
FRAME_TTL = 7
ACTIONS = frozenset(("prev", "next", "knock", "pat", "praise", "feed", "rps", "cancel"))
FRAME_HEADER = struct.Struct(">4sIII")


@dataclass
class Frame:
    sequence: int
    packet: bytes
    received: float


class StudioDisplay:
    def __init__(self):
        self.publisher = ""
        self.lease_until = 0.0
        self.key = ""
        self.sequence = randbelow(1 << 31)
        self.input_id = 0
        self.latest = None
        self.recent = deque(maxlen=72)
        self.touches = deque(maxlen=16)
        self.subscribers = set()

    def subscribe(self):
        """Register a display stream; only the newest frame is kept for each."""
        queue = asyncio.Queue(maxsize=1)
        self.subscribers.add(queue)
        frame = self.current()
        if frame is not None:
            queue.put_nowait(frame.packet)
        return queue

    def unsubscribe(self, queue):
        self.subscribers.discard(queue)

    def start(self, key):
        """Claim an idle display. The first frame has the same deadline as subsequent frames."""
        now = time.monotonic()
        if self.publisher and now < self.lease_until:
            return None
        self.stop()
        self.publisher = token_urlsafe(24)
        self.lease_until = now + FRAME_TTL
        self.key = key
        return {"publisher": self.publisher, "key": key}

    def owns(self, value):
        return (bool(self.publisher) and time.monotonic() < self.lease_until
                and hmac.compare_digest(self.publisher, value))

    def paired(self, value):
        return bool(self.key) and hmac.compare_digest(self.key, value)

    def stop(self):
        self.publisher = ""
        self.lease_until = 0.0
        self.latest = None
        self.recent.clear()
        self.touches.clear()
        for queue in self.subscribers:
            if not queue.empty():
                queue.get_nowait()

    def push(self, jpeg):
        self.sequence = (self.sequence + 1) % 0xFFFFFFFF or 1
        now = time.monotonic()
        self.lease_until = now + FRAME_TTL
        header = FRAME_HEADER.pack(b"AD25", self.sequence, len(jpeg), zlib.crc32(jpeg))
        self.latest = Frame(self.sequence, header + jpeg, now)
        self.recent.append((self.sequence, now))
        taps = list(self.touches)
        self.touches.clear()
        for queue in tuple(self.subscribers):
            if queue.full():
                try:
                    queue.get_nowait()
                except asyncio.QueueEmpty:
                    pass
            try:
                queue.put_nowait(self.latest.packet)
            except asyncio.QueueFull:
                pass
        return {"sequence": self.sequence, "touches": taps}

    def current(self):
        if self.latest and time.monotonic() - self.latest.received < FRAME_TTL:
            return self.latest
        return None

    def tap(self, payload):
        now = time.monotonic()
        if self.current() is None or not isinstance(payload, dict):
            return False
        seq = payload.get("sequence")
        if type(seq) is not int or not any(
                n == seq and now - sent < FRAME_TTL for n, sent in self.recent):
            return False
        if payload.keys() == {"sequence", "action"}:
            if type(payload["action"]) is not str or payload["action"] not in ACTIONS:
                return False
        elif payload.keys() == {"sequence", "x", "y"}:
            x, y = payload["x"], payload["y"]
            if type(x) is not int or type(y) is not int or not (0 <= x < 800 and 0 <= y < 480):
                return False
        else:
            return False
        # A frame can stay on the device for several distinct, identical presses.
        # Only the two delivery paths for a single input should share an ID.
        self.input_id += 1
        event = dict(payload, event_id=self.input_id)
        self.touches.append(event)
        return event
