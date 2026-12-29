"""Offline Codex adapter and Windows host contract checks. No service is started."""
import asyncio
from contextlib import asynccontextmanager
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
from uuid import UUID
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from codex_app_server import CodexAppServer
from state_sources.codex import CodexSource

THREAD = str(UUID(int=1))


async def check_status(endpoint):
    app = CodexAppServer(THREAD)
    app.endpoint = endpoint
    sent = []
    stream = iter([
        {"id": 1, "result": {}},
        {"method": "thread/status/changed", "params": {
            "threadId": THREAD, "status": {"type": "active", "activeFlags": ["waitingOnApproval"]}}},
        {"id": 2, "result": {"thread": {"id": THREAD, "status": {"type": "idle"}}}},
        {"method": "thread/status/changed", "params": {
            "threadId": "other", "status": {"type": "systemError"}}},
    ])

    @asynccontextmanager
    async def transport():
        async def send(msg):
            sent.append(json.loads(msg))

        async def receive():
            event = next(stream, None)
            if event is None:
                raise EOFError
            return json.dumps(event)
        yield send, receive

    app.transport = transport
    try:
        await app.listen()
    except EOFError:
        pass
    assert sent[2]["method"] == "thread/read"
    assert sent[2]["params"] == {"threadId": THREAD, "includeTurns": False}
    assert app.thread_state == {"state": "waiting"}
    return app


def sample(directory):
    asyncio.run(check_status("ws://localhost"))
    app = asyncio.run(check_status(None))
    with patch.dict(os.environ, {"CODEX_HOME": str(directory), "AI_STATE_CODEX_THREAD_ID": THREAD}):
        source = CodexSource()
    source.live = app
    source.sessions.mkdir()
    record = {"type": "event_msg", "timestamp": "2026-01-01T00:00:00.123456Z",
              "payload": {"type": "token_count", "rate_limits": {
                  "primary": {"window_minutes": 300, "used_percent": 100},
                  "secondary": {"window_minutes": 10080, "used_percent": 22.5},
                  "credits": {"balance": "123.45"}}}}
    log = source.sessions / f"rollout-test-{THREAD}.jsonl"
    log.write_text(json.dumps(record) + "\n", encoding="utf-8")
    assert source.poll() == {"state": "waiting"}
    assert source.usage_snapshot["windows"][0]["remaining"] == 0
    print("PASS stdio and WebSocket status, late reply, independent quota fallback")
    return source.usage_snapshot


def check_host(directory, snapshot, sdk):
    # Compile the real projection with a console entry point. Never create a Form.
    for lib in ("Microsoft.Web.WebView2.Core.dll", "Microsoft.Web.WebView2.WinForms.dll"):
        shutil.copyfile(sdk / lib, directory / lib)
    probe = directory / "Probe.cs"
    probe.write_text("""
using System;
class Probe {
    public static void Main() {
        CheckWaitingWindow.Verify();
        string input;
        while ((input = Console.ReadLine()) != null)
            Console.WriteLine(LiveCompanion.Project(input) ?? "null");
    }
}
""", encoding="utf-8")
    exe = directory / "Probe.exe"
    compiler = Path(os.environ["WINDIR"]) / "Microsoft.NET/Framework64/v4.0.30319/csc.exe"
    subprocess.run([compiler, "/nologo", "/codepage:65001", "/platform:x64", "/main:Probe",
                    "/out:" + str(exe), "/reference:System.Net.Http.dll",
                    "/reference:System.Web.Extensions.dll", "/reference:System.Management.dll",
                    *["/reference:" + str(p) for p in directory.glob("*.dll")],
                    ROOT / "desktop/CodexWindows.cs", ROOT / "desktop/WaitingWindow.cs",
                    ROOT / "output/companion-studio/tests/CheckWaitingWindow.cs",
                    ROOT / "output/companion-studio/room/RunningClients.cs",
                    ROOT / "output/companion-studio/room/LiveCompanion.cs", probe], check=True)
    stamps = [snapshot["observed_at"], "2026-01-01T08:00:00.123+08:00",
              1767225600, 1767225600123, "bad", None, "2026-01-01T00:00:00"]
    data = "".join(json.dumps({"codex": dict(snapshot, observed_at=t)}) + "\n" for t in stamps)
    result = subprocess.run([exe], input=data, text=True, capture_output=True, check=True)
    rows = [json.loads(line) for line in result.stdout.splitlines()]
    print("PASS Windows waiting message, source validation, MSIX images and window selection")
    assert rows[4:] == [None, None, None]
    for row, stamp in zip(rows[:4], [1767225600123, 1767225600123, *stamps[2:4]]):
        assert row == {"type": "codex-limits", "codex": {"observed_at": stamp, "windows": [
            {"minutes": 300, "remaining": 0, "resets_at": None},
            {"minutes": 10080, "remaining": 1, "resets_at": None}]}}
    print("PASS Windows projection, UTC, offset, seconds, milliseconds, rejection, privacy")


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as temp:
        directory = Path(temp)
        snapshot = sample(directory)
        if os.name == "nt":
            sdk = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "output/windows"
            check_host(directory, snapshot, sdk)
