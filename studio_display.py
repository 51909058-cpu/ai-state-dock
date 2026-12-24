"""Keep only the current room frame and accept taps on recently shown frames."""

from collections import deque
from dataclasses import dataclass
import hmac
from secrets import randbelow, token_urlsafe
import struct
import time
import zlib


MAX_JPEG = 64 * 1024
FRAME_TTL = 7
FRAME_HEADER = struct.Struct(">4sIII")


@dataclass
class Frame:
    sequence: int
    packet: bytes
    received: float


class StudioDisplay:
    def __init__(self):
        self.publisher = ""
        self.key = ""
        self.sequence = randbelow(1 << 31)
        self.latest = None
        self.recent = deque(maxlen=72)
        self.touches = deque(maxlen=16)

    def start(self, key):
        self.publisher = token_urlsafe(24)
        self.key = key
        self.latest = None
        self.recent.clear()
        self.touches.clear()
        return {"publisher": self.publisher, "key": key}

    def owns(self, value):
        return bool(self.publisher) and hmac.compare_digest(self.publisher, value)

    def paired(self, value):
        return bool(self.key) and hmac.compare_digest(self.key, value)

    def stop(self):
        self.publisher = ""
        self.latest = None
        self.recent.clear()
        self.touches.clear()

    def push(self, jpeg):
        self.sequence = (self.sequence + 1) % 0xFFFFFFFF or 1
        now = time.monotonic()
        header = FRAME_HEADER.pack(b"AD25", self.sequence, len(jpeg), zlib.crc32(jpeg))
        self.latest = Frame(self.sequence, header + jpeg, now)
        self.recent.append((self.sequence, now))
        taps = list(self.touches)
        self.touches.clear()
        return {"sequence": self.sequence, "touches": taps}

    def current(self):
        if self.latest and time.monotonic() - self.latest.received < FRAME_TTL:
            return self.latest
        return None

    def tap(self, payload):
        now = time.monotonic()
        if (self.current() is None or not isinstance(payload, dict)
                or payload.keys() != {"sequence", "x", "y"}
                or any(type(value) is not int for value in payload.values())):
            return False
        if not (0 <= payload["x"] < 800 and 0 <= payload["y"] < 480
                and any(seq == payload["sequence"] and now - sent < FRAME_TTL for seq, sent in self.recent)):
            return False
        self.touches.append(payload)
        return True
