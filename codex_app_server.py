"""Read a Codex App Server over its documented JSON-RPC transport."""

import asyncio
from contextlib import asynccontextmanager, suppress
from ipaddress import ip_address
import json
import os
import subprocess
import time
from urllib.parse import urlsplit

from websockets.asyncio.client import connect
from websockets.exceptions import WebSocketException

from local_ai import codex_executable
from usage import normalize_codex_limits


READ_INTERVAL = 60
MAX_MESSAGE = 1024 * 1024
STATE_MAP = {
    "idle": {"state": "idle"},
    "systemError": {"state": "error"},
}


class CodexAppServer:
    def __init__(self, thread: str | None) -> None:
        self.thread = thread
        self.endpoint = os.environ.get("AI_STATE_CODEX_APP_SERVER")
        self.usage_snapshot = None
        self.thread_state = None

    @asynccontextmanager
    async def transport(self):
        if self.endpoint:
            url = urlsplit(self.endpoint)
            host = url.hostname
            if (url.scheme != "ws" or not host or url.username is not None
                    or not (host == "localhost" or ip_address(host).is_loopback)):
                raise ValueError("Codex App Server must be on loopback")
            token = os.environ.get("AI_STATE_CODEX_APP_SERVER_TOKEN")
            headers = {"Authorization": f"Bearer {token}"} if token else None
            async with connect(self.endpoint, additional_headers=headers, proxy=None,
                               open_timeout=4, close_timeout=1, max_size=MAX_MESSAGE) as ws:
                yield ws.send, ws.recv
            return

        executable = codex_executable()
        if not executable:
            raise FileNotFoundError("Codex CLI unavailable")
        env = {key: value for key, value in os.environ.items()
               if key not in {"AI_STATE_DEEPSEEK_API_KEY", "DSH_STATUS_TOKEN"}}
        process = await asyncio.create_subprocess_exec(
            executable, "app-server", "--listen", "stdio://", env=env, limit=MAX_MESSAGE,
            stdin=asyncio.subprocess.PIPE, stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.DEVNULL,
            creationflags=subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0,
        )

        async def send(data: str) -> None:
            process.stdin.write(data.encode("utf-8") + b"\n")
            await process.stdin.drain()

        async def receive() -> bytes:
            line = await process.stdout.readline()
            if not line:
                raise EOFError
            return line

        try:
            yield send, receive
        finally:
            process.stdin.close()
            if process.returncode is None:
                with suppress(ProcessLookupError):
                    process.terminate()
            await process.wait()

    def receive_limits(self, payload: dict) -> None:
        by_id = payload.get("rateLimitsByLimitId")
        limits = by_id.get("codex") if isinstance(by_id, dict) else None
        snapshot = normalize_codex_limits(limits or payload.get("rateLimits"),
                                          int(time.time()), "app_server")
        if snapshot is not None:
            self.usage_snapshot = snapshot

    def receive_state(self, status) -> None:
        if not isinstance(status, dict):
            return
        state = status.get("type")
        if state == "active":
            flags = status.get("activeFlags") or []
            waiting = "waitingOnApproval" in flags or "waitingOnUserInput" in flags
            self.thread_state = {"state": "waiting" if waiting else "busy"}
        else:
            self.thread_state = STATE_MAP.get(state)

    async def listen(self) -> None:
        async with self.transport() as (send, receive):
            async def request(method: str, request_id=None, params=None) -> None:
                message = {"method": method}
                if request_id is not None:
                    message["id"] = request_id
                if params is not None:
                    message["params"] = params
                await asyncio.wait_for(send(json.dumps(message)), 5)

            await request("initialize", 1, {"clientInfo": {"name": "ai-state-dock", "version": "1.0.0"}})
            response = json.loads(await asyncio.wait_for(receive(), 8))
            if response.get("id") != 1 or "result" not in response:
                raise ValueError("Codex initialize failed")
            await request("initialized")
            # Both stdio and WebSocket support thread/read. A late initial
            # response must never overwrite a more recent push notification.
            initial_pending = bool(self.thread)
            if initial_pending:
                await request("thread/read", 2, {"threadId": self.thread, "includeTurns": False})

            loop = asyncio.get_running_loop()
            next_read = loop.time()
            quota_id = 2
            due = None
            while True:
                now = loop.time()
                if due is not None and now >= due:
                    raise TimeoutError("Codex quota read timed out")
                if now >= next_read:
                    quota_id += 1
                    await request("account/rateLimits/read", quota_id)
                    next_read = now + READ_INTERVAL
                    due = now + 12
                deadline = min(next_read, due) if due is not None else next_read
                try:
                    raw = await asyncio.wait_for(receive(), max(0, deadline - loop.time()))
                except asyncio.TimeoutError:
                    continue
                event = json.loads(raw)
                if not isinstance(event, dict):
                    continue
                result = event.get("result")
                if event.get("id") == quota_id:
                    due = None
                    if isinstance(result, dict):
                        self.receive_limits(result)
                    if self.usage_snapshot and time.time() - self.usage_snapshot["observed_at"] > 2 * READ_INTERVAL:
                        self.usage_snapshot = None
                if initial_pending and event.get("id") == 2:
                    initial_pending = False
                    thread = result.get("thread") if isinstance(result, dict) else None
                    if isinstance(thread, dict) and thread.get("id", self.thread) == self.thread:
                        self.receive_state(thread.get("status"))
                method, params = event.get("method"), event.get("params")
                if not isinstance(params, dict):
                    continue
                if method == "account/rateLimits/updated":
                    self.receive_limits(params)
                if (method == "thread/status/changed" and self.thread
                        and params.get("threadId") == self.thread):
                    initial_pending = False
                    self.receive_state(params.get("status"))

    async def run(self) -> None:
        while True:
            try:
                await self.listen()
            except (OSError, EOFError, ValueError, WebSocketException, AttributeError, TypeError):
                pass
            finally:
                self.thread_state = None
                self.usage_snapshot = None
            await asyncio.sleep(15)
