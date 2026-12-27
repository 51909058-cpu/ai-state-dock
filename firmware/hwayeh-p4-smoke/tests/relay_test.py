"""Offline USB and Wi-Fi input contract. No serial port or HTTP connection."""
from contextlib import nullcontext
from pathlib import Path
import json
import sys
from unittest.mock import patch

firmware = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(firmware), str(firmware.parents[1])]
import usb_bridge
from studio_display import StudioDisplay


class Port:
    def __init__(self, packet):
        self.data = packet
        self.in_waiting = len(packet)

    def read(self, size):
        return self.data[:size]


display = StudioDisplay()
display.start("test")
seq = display.push(b"mock")["sequence"]
actions = ["prev", "next", "pat", "praise", "feed", "rps", "cancel", "knock"]
sent = []


def post(request, timeout):
    assert request.full_url.endswith("/touch")
    body = json.loads(request.data)
    assert display.tap(body)
    sent.append(body)
    return nullcontext()


with patch.object(usb_bridge, "urlopen", post):
    pending = b""
    data = f"ignore\nTAP {seq} 799 479\r\nACT {seq} unknown\n"
    data += "".join(f"ACT {seq} {a}\n" for a in actions)
    for byte in data.encode():
        pending = usb_bridge.receive_touches(Port(bytes([byte])), pending, "http://localhost")
assert len(sent) == 9 and [item["action"] for item in sent[1:]] == actions
events = display.push(b"mock")["touches"]
assert len({event["event_id"] for event in events}) == len(sent)
assert [{k: v for k, v in event.items() if k != "event_id"} for event in events] == sent
assert not display.push(b"mock")["touches"]
for invalid in [None, [], {"action": "sleep"}, {"action": "next", "x": 11}, {"action": {}},
                {"action": "next", "sequence": False}, {"x": 800, "y": 300}, {"x": True, "y": 30}]:
    assert not display.tap(dict({"sequence": seq}, **invalid) if isinstance(invalid, dict) else invalid)
with patch("studio_display.time.monotonic", return_value=display.latest.received+8):
    assert not display.tap(sent[1])
assert display.start("new") is None
display.stop()
assert display.start("new")
assert not display.tap(sent[0])
print("PASS fragmented USB, touch + eight actions, FIFO, one-shot, stale/invalid rejection")
