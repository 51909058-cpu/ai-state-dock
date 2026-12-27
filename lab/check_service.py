"""Exercise startup and the HTTP health route without real clients or sockets."""
import asyncio
from contextlib import ExitStack
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import server
import start_service as launcher


async def check_handler(identity, folder):
    handlers = []

    async def capture(handler, host, port, **_):
        handlers.append(handler)
        return SimpleNamespace(sockets=[], close=Mock(), wait_closed=AsyncMock())

    async def request(remote):
        writer = Mock(drain=AsyncMock(), wait_closed=AsyncMock())
        writer.get_extra_info.side_effect = {
            "peername": (remote, 49999), "sockname": ("127.0.0.1", 8765),
        }.get
        reader = asyncio.StreamReader()
        reader.feed_data(b"GET /studio/health HTTP/1.1\r\nHost: 127.0.0.1:8765\r\n\r\n")
        await handlers[0](reader, writer)
        data = b"".join(c.args[0] for c in writer.write.call_args_list)
        return data.split(b"\r\n\r\n", 1)

    with ExitStack() as stack:
        for name, value in (
            ("discover_sources", lambda: []),
            ("discover_clients", lambda _: []),
            ("data_dir", lambda: folder),
            ("CodexAppServer", Mock(return_value=Mock(run=AsyncMock()))),
            ("AccountUsage", Mock(return_value=Mock(run=AsyncMock()))),
            ("service_identity", lambda _: identity),
        ):
            stack.enter_context(patch.object(server, name, value))
        stack.enter_context(patch.object(asyncio, "start_server", capture))
        args = SimpleNamespace(studio_preview=False, demo=False, host="127.0.0.1",
                               port=8765, state_ttl=60, poll=2)
        task = asyncio.create_task(server.run(args))
        try:
            while not handlers:
                if task.done():
                    await task
                await asyncio.sleep(0.01)
            head, body = await request("127.0.0.1")
            assert b" 200 " in head and json.loads(body) == identity
            head, _ = await request("192.0.2.1")
            assert b" 403 " in head
        finally:
            task.cancel()
            await asyncio.gather(task, return_exceptions=True)


def check():
    with TemporaryDirectory() as temp:
        folder = Path(temp)
        assert not launcher.service_identity(folder)["studio"]
        page = folder / "AI-2.5D-工作间.html"
        page.write_bytes(b"one")
        previous = launcher.service_identity(folder)
        page.write_bytes(b"two")
        current = launcher.service_identity(folder)
        assert previous["build"] != current["build"]
        assert set(current) == {"product", "build", "api", "studio"}
        asyncio.run(asyncio.wait_for(check_handler(current, folder), 10))

    with patch.object(launcher, "HTTPConnection") as connect:
        response = connect.return_value.getresponse.return_value.__enter__.return_value
        response.status = 200
        for value, expect in ((current, "ready"), (previous, "outdated"),
                              ({**current, "api": 0}, "outdated"),
                              ({"product": "another"}, "occupied"),
                              ("not JSON", "occupied"), ([], "occupied")):
            response.read.return_value = value.encode() if isinstance(value, str) else json.dumps(value).encode()
            assert launcher.probe_service(8765, current) == expect
        response.status = 404
        assert launcher.probe_service(8765, current) == "occupied"
        connect.return_value.request.side_effect = ConnectionRefusedError
        assert launcher.probe_service(8765, current) == "free"

    with (patch.object(sys, "argv", ["start_service.py"]),
          patch.object(launcher, "service_identity", return_value=current),
          patch.object(launcher, "probe_service") as probe,
          patch.object(launcher, "fail") as fail,
          patch.object(launcher.webbrowser, "open") as browser,
          patch.object(launcher.subprocess, "Popen") as popen):
        for state in ("outdated", "occupied"):
            probe.return_value = state
            assert launcher.main() == 1
        browser.assert_not_called()
        popen.assert_not_called()
        assert fail.call_count == 2
        probe.return_value = "ready"
        assert launcher.main() == 0
        browser.assert_called_once_with("http://127.0.0.1:8765/studio")
        popen.assert_not_called()
        with TemporaryDirectory() as temp, patch.object(launcher, "data_dir", return_value=Path(temp)):
            probe.side_effect = ["free", "ready"]
            assert launcher.main() == 0
            popen.assert_called_once()
            assert "127.0.0.1" in popen.call_args.args[0]
    print("PASS localhost health, compatible reuse, mismatched page/API, busy and free ports")


if __name__ == "__main__":
    check()
