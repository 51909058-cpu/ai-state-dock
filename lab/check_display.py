"""Simulate P4 HTTP requests in memory, with no sockets, accounts or serial devices."""
import asyncio
import json
from pathlib import Path
import sys
from unittest.mock import AsyncMock, Mock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from server import Headers, HttpError, handle_display, relay_display_input
from studio_display import FRAME_TTL, StudioDisplay


async def check(clock):
    display, bus, key_file = StudioDisplay(), Mock(), Mock()
    key_file.read_text.return_value = json.dumps("0" * 24)
    jpeg = b"\xff\xd8" + bytes(28) + b"\xff\xd9"

    async def request(route, publisher="", payload=None, method="POST", expected=200):
        reader = asyncio.StreamReader()
        writer = Mock(drain=AsyncMock())
        writer.get_extra_info.return_value = ("127.0.0.1", 8765)
        headers = Headers({"Host": "127.0.0.1:8765", "X-Dock-Publisher": publisher})
        if payload is not None:
            image = isinstance(payload, bytes)
            body = payload if image else json.dumps(payload).encode()
            headers["Content-Type"] = "image/jpeg" if image else "application/json"
            headers["Content-Length"] = str(len(body))
            reader.feed_data(body)
        reader.feed_eof()
        try:
            await handle_display(display, bus, key_file, reader, writer, method,
                                 "/studio/display/" + route, headers, b"")
        except HttpError as exc:
            assert exc.status == expected, exc.status
            return
        head, raw = writer.write.call_args.args[0].split(b"\r\n\r\n", 1)
        assert int(head.split()[1]) == expected
        return json.loads(raw) if raw else None

    clock.monotonic.return_value = 0
    owner = (await request("session"))["publisher"]
    await request("session", expected=409)  # even before the first frame
    clock.monotonic.return_value = FRAME_TTL - 1
    seq = (await request("frame", owner, jpeg))["sequence"]
    clock.monotonic.return_value = FRAME_TTL + 1
    same = {"sequence": seq, "action": "next"}
    await request("touch", payload=same, expected=204)
    await request("session", expected=409)  # active publisher renewed the lease
    assert display.current().sequence == seq
    assert relay_display_input(display, bus, same)  # Wi-Fi takes the same path
    assert not relay_display_input(display, bus, dict(same, event_id=1))
    assert "event_id" not in same
    delivered = [call.args[1]["display_input"] for call in bus.send_to.call_args_list]
    frame = await request("frame", owner, jpeg)
    assert frame["touches"] == delivered and len(delivered) == 2
    assert delivered[0]["event_id"] != delivered[1]["event_id"]

    stream = display.subscribe()
    assert not stream.empty()
    assert relay_display_input(display, bus, same)
    clock.monotonic.return_value += FRAME_TTL
    await request("frame", owner, jpeg, expected=409)
    successor = (await request("session"))["publisher"]
    assert owner != successor and stream.empty() and not display.current()
    await request("session", owner, method="DELETE", expected=409)
    await request("frame", owner, jpeg, expected=409)
    assert not (await request("frame", successor, jpeg))["touches"]
    await request("touch", payload=same, expected=409)
    await request("session", successor, method="DELETE", expected=204)
    abandoned = (await request("session"))["publisher"]
    clock.monotonic.return_value += FRAME_TTL
    assert (await request("session"))["publisher"] != abandoned
    print("PASS exclusive lease, renewal, timeout, release, stale rejection, dual delivery IDs")


if __name__ == "__main__":
    with patch("studio_display.time") as clock:
        asyncio.run(check(clock))
