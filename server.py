"""Collect AI status and serve it over HTTP and WebSocket on one port."""

import argparse
import asyncio
from contextlib import suppress
from dataclasses import dataclass
from http import HTTPStatus
from importlib import import_module
from inspect import isabstract, isclass
from ipaddress import ip_address
import json
import logging
from logging.handlers import RotatingFileHandler
import math
import os
from pathlib import Path
from pkgutil import iter_modules
import re
from secrets import token_bytes, token_hex
import time

from websockets.datastructures import Headers
from websockets.frames import Frame, Opcode
from websockets.protocol import State
from websockets.server import ServerProtocol

from codex_app_server import CodexAppServer
from local_ai import data_dir, discover_clients
import state_sources
from state_sources import StateSource
from studio_display import MAX_JPEG, StudioDisplay
from usage import AccountUsage
from start_service import HEALTH_PATH, service_identity, studio_page


STATES = frozenset(("idle", "busy", "waiting", "done", "error"))
FIELDS = frozenset(("source", "state", "text", "priority", "ts"))
MAX_HEADER = 16 * 1024
MAX_BODY = 64 * 1024
MAX_SAFE_INTEGER = (1 << 53) - 1
IO_TIMEOUT = 5.0
PING_INTERVAL = 10.0
DASHBOARD_HEARTBEAT = 5.0
STATE_CHECK_INTERVAL = 0.5
DEFAULT_STATE_TTL = 60.0
CLIENT_QUEUE = 128
BOARD_SOURCE_LIMIT = 3
UI_PAGE = Path(__file__).with_name("ui.html")
STUDIO_PAGE = studio_page(UI_PAGE.parent)
MASCOT_DIR = Path(__file__).with_name("mascots")
MASCOT_NAMES = frozenset(("deepseek", "dsh", "gpt", "claude", "gemini", "grok", "kimi", "qwen", "zhipu"))
MASCOT_FILES = {
    f"/mascots/{name}-{action}.webp": (f"{name}-{action}.webp", "image/webp")
    for name in MASCOT_NAMES for action in ("idle", "waiting", "failed")
}
MASCOT_FILES.update({f"/mascots/{name}": (name, "text/plain; charset=utf-8")
                     for name in ("NOTICE.md", "LICENSE")})
HEADER_NAME = re.compile(rb"[!#$%&'*+.^_`|~0-9A-Za-z-]+")
HEADER_VALUE = re.compile(rb"[\t\x20-\x7e\x80-\xff]*")
LOGGER = logging.getLogger("ai-state-dock")


def json_bytes(value) -> bytes:
    return json.dumps(value, ensure_ascii=False, separators=(",", ":")).encode("utf-8")


def validate_source(name) -> str:
    if (not isinstance(name, str) or not 1 <= len(name) <= 64
            or not name.isprintable() or name != name.strip()):
        raise ValueError("source must be 1–64 printable characters without surrounding spaces")
    return name


def normalize_state(payload, adapter_name: str | None = None) -> dict:
    if not isinstance(payload, dict):
        raise ValueError("state payload must be a JSON object")
    if payload.keys() - FIELDS:
        raise ValueError("unexpected state fields")
    source = validate_source(payload.get("source", adapter_name))
    if adapter_name is not None and source != adapter_name:
        raise ValueError("adapter source must match its name")
    state = payload.get("state")
    if not isinstance(state, str) or state not in STATES:
        raise ValueError("state must be idle, busy, waiting, done, or error")
    text = payload.get("text", "")
    if not isinstance(text, str) or len(text) > 512:
        raise ValueError("text must be a string of at most 512 characters")
    try:
        text.encode("utf-8")
    except UnicodeEncodeError:
        raise ValueError("text must contain valid Unicode") from None
    priority = payload.get("priority", 0)
    if type(priority) is not int or abs(priority) > MAX_SAFE_INTEGER:
        raise ValueError("priority must be a JSON-safe integer")
    ts = payload.get("ts")
    if "ts" not in payload:
        ts = time.time_ns() // 1_000_000
    if type(ts) is not int or not 0 <= ts <= MAX_SAFE_INTEGER:
        raise ValueError("ts must be a nonnegative Unix timestamp in milliseconds")
    return {"source": source, "state": state, "text": text, "priority": priority, "ts": ts}


def state_content(message: dict) -> tuple:
    return message["state"], message["text"], message["priority"]


def load_board_sources(path: Path, defaults: tuple[str, ...]) -> tuple[str, ...]:
    try:
        saved = json.loads(path.read_bytes())
        if not isinstance(saved, list) or len(saved) > BOARD_SOURCE_LIMIT:
            raise ValueError("invalid board source list")
        sources = tuple(validate_source(name) for name in saved)
        if len(set(sources)) != len(sources):
            raise ValueError("duplicate board sources")
        return sources
    except FileNotFoundError:
        return defaults
    except (OSError, ValueError, RecursionError):
        LOGGER.warning("Could not load board source settings from %s", path)
        return defaults


def load_mascot_choices(path: Path) -> dict[str, str]:
    try:
        choices = json.loads(path.read_bytes())
        if not isinstance(choices, dict):
            raise ValueError("invalid mascot choices")
        return {validate_source(source): model for source, model in choices.items()
                if isinstance(model, str) and model in MASCOT_NAMES}
    except FileNotFoundError:
        return {}
    except (OSError, ValueError, RecursionError):
        LOGGER.warning("Could not load mascot choices from %s", path)
        return {}


def save_json_settings(path: Path, value) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_name(f".{path.name}.{token_bytes(4).hex()}")
    try:
        temporary.write_bytes(json_bytes(value) + b"\n")
        temporary.replace(path)
    finally:
        temporary.unlink(missing_ok=True)


@dataclass(frozen=True)
class Freshness:
    expires_at: float
    reported_over_http: bool


class StateBus:
    """Only the event loop reads and modifies the table and client queues."""

    def __init__(self, board_sources: tuple[str, ...], state_ttl: float,
                 mascot_choices: dict[str, str] | None = None) -> None:
        self.states: dict[str, dict] = {}
        self.freshness: dict[str, Freshness] = {}
        self.observed: dict[str, int] = {}
        self.history: dict[str, list[dict]] = {}
        self.state_ttl = state_ttl
        self.adapters: set[str] = set()
        self.board_sources = board_sources
        self.mascot_choices = mascot_choices or {}
        self.boards: dict[asyncio.StreamWriter, asyncio.Queue[bytes]] = {}
        self.dashboards: dict[asyncio.StreamWriter, asyncio.Queue[bytes]] = {}

    @property
    def client_count(self) -> int:
        return len(self.boards) + len(self.dashboards)

    def publish(self, message: dict, *, ttl: float | None = None, reported_over_http: bool = False) -> dict:
        name = message["source"]
        if ttl is None:
            self.freshness.pop(name, None)
        else:
            self.freshness[name] = Freshness(time.monotonic() + ttl, reported_over_http)
            self.observed[name] = time.time_ns() // 1_000_000
        current = self.states.get(name)
        if current is not None and state_content(current) == state_content(message):
            return current
        self.states[name] = message
        if current is None or current["state"] != message["state"]:
            history = self.history.setdefault(name, [])
            history.insert(0, {"state": message["state"], "ts": message["ts"]})
            del history[6:]
        self.broadcast(message)
        return message

    def set_unavailable(self, name: str, reason: str) -> None:
        state = "expired" if name in self.observed else "unknown"
        message = normalize_state({"state": "idle", "text": reason}, name)
        self.publish({**message, "state": state})

    def presence(self) -> dict:
        return {name: {"seen_at": self.observed.get(name), "events": self.history.get(name, [])}
                for name in self.states}

    @staticmethod
    def board_message(message: dict) -> dict:
        # Older boards know only the original five states. Keep them from
        # displaying the last active state after an upstream source expires.
        if message["state"] in ("unknown", "expired"):
            return {**message, "state": "idle"}
        return message

    def expire_states(self) -> None:
        now = time.monotonic()
        for name, freshness in tuple(self.freshness.items()):
            if now >= freshness.expires_at:
                self.set_unavailable(name, "上报已超时" if freshness.reported_over_http else "状态更新已超时")

    def board_state(self, name: str) -> dict:
        state = self.states.get(name)
        if state is None:
            return normalize_state({"state": "idle", "text": "等待上报"}, name)
        return self.board_message(state)

    def broadcast(self, message: dict) -> None:
        LOGGER.info("source=%r state=%s clients=%d", message["source"], message["state"], self.client_count)
        self.send_to(self.dashboards, message)
        if message["source"] in self.board_sources:
            self.send_to(self.boards, self.board_message(message))

    def send_to(self, clients: dict[asyncio.StreamWriter, asyncio.Queue[bytes]], payload: dict) -> None:
        if not clients:
            return
        wire = json_bytes(payload)
        for writer, queue in tuple(clients.items()):
            try:
                queue.put_nowait(wire)
            except asyncio.QueueFull:
                self.disconnect(writer, "client queue full")
                writer.transport.abort()

    def board_status(self) -> dict:
        return {"sources": self.board_sources, "limit": BOARD_SOURCE_LIMIT}

    def select_board_sources(self, sources: tuple[str, ...]) -> None:
        previous = self.board_sources
        if previous == sources:
            return
        self.board_sources = sources
        for name in previous:
            if name not in sources and name in self.states:
                self.send_to(self.boards, normalize_state({"state": "idle"}, name))
        for name in sources:
            if name not in previous:
                self.send_to(self.boards, self.board_state(name))
        self.send_to(self.dashboards, {"board": self.board_status()})

    def sources(self) -> list[dict]:
        return [
            {"name": name, "kind": "adapter" if name in self.adapters else "http", "latest": state}
            for name, state in sorted(self.states.items())
        ]

    def subscribe(self, writer: asyncio.StreamWriter, dashboard: bool) -> tuple[tuple[dict, ...], asyncio.Queue[bytes]]:
        # No await between taking the snapshot and subscribing to updates.
        queue = asyncio.Queue(maxsize=CLIENT_QUEUE)
        if dashboard:
            snapshot = ({"board": self.board_status(), "state_ttl": self.state_ttl,
                         "mascot_choices": self.mascot_choices, "presence": self.presence()}, *self.states.values())
            self.dashboards[writer] = queue
        else:
            snapshot = tuple(self.board_state(name) for name in self.board_sources)
            self.boards[writer] = queue
        LOGGER.info("WebSocket connected peer=%s clients=%d", writer.get_extra_info("peername"), self.client_count)
        return snapshot, queue

    def disconnect(self, writer: asyncio.StreamWriter, reason: str) -> None:
        if self.boards.pop(writer, None) is not None or self.dashboards.pop(writer, None) is not None:
            LOGGER.info("WebSocket disconnected peer=%s clients=%d (%s)",
                        writer.get_extra_info("peername"), self.client_count, reason)


def discover_sources() -> list[StateSource]:
    sources = {}
    for module_info in sorted(iter_modules(state_sources.__path__), key=lambda item: item.name):
        module_name = f"{state_sources.__name__}.{module_info.name}"
        try:
            module = import_module(module_name)
        except Exception:
            LOGGER.exception("Could not load adapter module %s", module_name)
            continue
        for candidate in vars(module).values():
            if (not isclass(candidate) or candidate.__module__ != module_name
                    or not issubclass(candidate, StateSource) or isabstract(candidate)):
                continue
            try:
                source = candidate()
                name = validate_source(source.name)
                if name in sources:
                    raise ValueError(f"duplicate adapter name {name!r}")
                if source.poll_interval is not None and not 0 < source.poll_interval < math.inf:
                    raise ValueError("poll_interval must be positive and finite")
                sources[name] = source
            except Exception:
                LOGGER.exception("Could not initialize adapter %s.%s", module_name, candidate.__name__)
    return list(sources.values())


async def poll_source(bus: StateBus, source: StateSource, default_interval: float) -> None:
    loop = asyncio.get_running_loop()
    interval = source.poll_interval or default_interval
    ttl = max(6.0, interval * 3)
    last_sample = None
    last_error = None
    while True:
        started = loop.time()
        previous = bus.states[source.name]
        previous_freshness = bus.freshness.get(source.name)
        try:
            payload = await asyncio.to_thread(source.poll)
            if payload is not None:
                message = normalize_state(payload, source.name)
                content = state_content(message)
                # An unchanged sample leaves an HTTP update intact. A POST received
                # during a poll also takes precedence over that in-flight sample.
                may_refresh = (previous_freshness is None or not previous_freshness.reported_over_http
                               or content != last_sample)
                if (may_refresh and bus.states[source.name] is previous
                        and bus.freshness.get(source.name) is previous_freshness):
                    bus.publish(message, ttl=ttl)
                last_sample = content
            if last_error is not None:
                LOGGER.info("Adapter recovered source=%r clients=%d", source.name, bus.client_count)
            last_error = None
        except Exception as exc:
            error = (type(exc), str(exc))
            if error != last_error:
                LOGGER.warning("Adapter poll failed source=%r clients=%d: %s: %s",
                               source.name, bus.client_count, type(exc).__name__, exc)
            last_error = error
            if (bus.states[source.name] is previous and bus.freshness.get(source.name) is previous_freshness
                    and (previous_freshness is None or not previous_freshness.reported_over_http)):
                bus.set_unavailable(source.name, "状态来源暂不可用")
        await asyncio.sleep(max(0, started + interval - loop.time()))


async def monitor_freshness(bus: StateBus) -> None:
    next_heartbeat = time.monotonic()
    while True:
        bus.expire_states()
        now = time.monotonic()
        if now >= next_heartbeat:
            bus.send_to(bus.dashboards, {"heartbeat": True, "presence": bus.presence()})
            next_heartbeat = now + DASHBOARD_HEARTBEAT
        await asyncio.sleep(STATE_CHECK_INTERVAL)


def start_source(bus: StateBus, source: StateSource, interval: float,
                 pollers: set[asyncio.Task]) -> asyncio.Task:
    bus.adapters.add(source.name)
    bus.set_unavailable(source.name, "等待上报")
    task = asyncio.create_task(poll_source(bus, source, interval))
    pollers.add(task)
    task.add_done_callback(pollers.discard)
    return task


class DemoMode:
    def __init__(self, bus: StateBus, sources: list[StateSource], interval: float,
                 pollers: set[asyncio.Task]) -> None:
        self.bus = bus
        self.factories = {source.name: type(source) for source in sources if source.demo_only}
        self.interval = interval
        self.pollers = pollers
        self.running: dict[str, asyncio.Task] = {}

    def status(self) -> dict:
        return {
            "enabled": bool(self.running),
            "sources": list(self.factories),
            "states": [self.bus.states[name] for name in self.running],
        }

    def set_enabled(self, enabled: bool) -> None:
        if enabled and not self.running:
            sources = [factory() for factory in self.factories.values()]
            for source in sources:
                self.running[source.name] = start_source(self.bus, source, self.interval, self.pollers)
        elif not enabled and self.running:
            self.bus.select_board_sources(tuple(name for name in self.bus.board_sources if name not in self.running))
            for name, task in self.running.items():
                task.cancel()
                self.bus.adapters.discard(name)
                self.bus.states.pop(name, None)
                self.bus.freshness.pop(name, None)
                self.bus.observed.pop(name, None)
                self.bus.history.pop(name, None)
                self.bus.broadcast(normalize_state({"state": "idle"}, name))
            self.running.clear()


class HttpError(Exception):
    def __init__(self, status: HTTPStatus, message: str, *, allow: str = "") -> None:
        super().__init__(message)
        self.status = status
        self.allow = allow


def read_request_head(raw: bytes) -> tuple[str, str, Headers]:
    request_line, *lines = raw[:-4].split(b"\r\n")
    try:
        method, target, version = request_line.split(b" ")
        if (not HEADER_NAME.fullmatch(method) or not target.startswith(b"/")
                or any(not 33 <= char <= 126 for char in target)
                or version not in (b"HTTP/1.0", b"HTTP/1.1")):
            raise ValueError
        headers = Headers()
        for line in lines:
            name, colon, value = line.partition(b":")
            if not colon or not HEADER_NAME.fullmatch(name) or not HEADER_VALUE.fullmatch(value):
                raise ValueError
            headers[name.decode("ascii")] = value.strip(b" \t").decode("latin-1")
        hosts = headers.get_all("Host")
        if version == b"HTTP/1.1" and (len(hosts) != 1 or not hosts[0]):
            raise ValueError
    except ValueError:
        raise HttpError(HTTPStatus.BAD_REQUEST, "invalid HTTP request") from None
    return method.decode("ascii"), target.decode("ascii").partition("?")[0], headers


async def send_response(writer: asyncio.StreamWriter, status: HTTPStatus, data: bytes, *,
                        content_type: str, allow: str = "", cache_control: str = "no-store") -> None:
    headers = [
        f"HTTP/1.1 {status.value} {status.phrase}",
        f"Content-Type: {content_type}",
        f"Content-Length: {len(data)}",
        f"Cache-Control: {cache_control}",
        "Connection: close",
    ]
    if allow:
        headers.append(f"Allow: {allow}")
    writer.write(("\r\n".join(headers) + "\r\n\r\n").encode("ascii") + data)
    await asyncio.wait_for(writer.drain(), IO_TIMEOUT)


async def send_json(writer: asyncio.StreamWriter, status: HTTPStatus, value, allow: str = "") -> None:
    await send_response(writer, status, json_bytes(value),
                        content_type="application/json; charset=utf-8", allow=allow)


async def read_json_body(reader: asyncio.StreamReader, writer: asyncio.StreamWriter, headers: Headers):
    types = headers.get_all("Content-Type")
    if len(types) != 1 or types[0].partition(";")[0].strip().lower() != "application/json":
        raise HttpError(HTTPStatus.UNSUPPORTED_MEDIA_TYPE, "Content-Type must be application/json")
    if "Transfer-Encoding" in headers:
        raise HttpError(HTTPStatus.NOT_IMPLEMENTED, "use Content-Length for JSON bodies")
    lengths = headers.get_all("Content-Length")
    if not lengths:
        raise HttpError(HTTPStatus.LENGTH_REQUIRED, "Content-Length is required")
    if len(lengths) != 1 or not re.fullmatch(r"[0-9]{1,10}", lengths[0]):
        raise HttpError(HTTPStatus.BAD_REQUEST, "invalid Content-Length")
    size = int(lengths[0])
    if size > MAX_BODY:
        raise HttpError(HTTPStatus.REQUEST_ENTITY_TOO_LARGE, "JSON body exceeds 64 KiB")
    expect = headers.get_all("Expect")
    if expect:
        if len(expect) != 1 or expect[0].lower() != "100-continue":
            raise HttpError(HTTPStatus.EXPECTATION_FAILED, "unsupported Expect header")
        writer.write(b"HTTP/1.1 100 Continue\r\n\r\n")
        await asyncio.wait_for(writer.drain(), IO_TIMEOUT)
    try:
        raw = await asyncio.wait_for(reader.readexactly(size), IO_TIMEOUT)
        return json.loads(raw.decode("utf-8"))
    except asyncio.TimeoutError:
        raise HttpError(HTTPStatus.REQUEST_TIMEOUT, "JSON body timed out") from None
    except (ValueError, RecursionError, asyncio.IncompleteReadError):
        raise HttpError(HTTPStatus.BAD_REQUEST, "invalid UTF-8 JSON body") from None


async def handle_http(bus: StateBus, demo: DemoMode, board_config: Path, reader: asyncio.StreamReader,
                      writer: asyncio.StreamWriter, method: str, path: str, headers: Headers):
    if path not in ("/state", "/sources", "/demo", "/board"):
        raise HttpError(HTTPStatus.NOT_FOUND, "unknown endpoint")
    if method == "GET":
        if path == "/demo":
            return demo.status()
        if path == "/board":
            return bus.board_status()
        return bus.states if path == "/state" else bus.sources()
    if method != "POST" or path == "/sources":
        allow = "GET" if path == "/sources" else "GET, POST"
        raise HttpError(HTTPStatus.METHOD_NOT_ALLOWED, "method not allowed", allow=allow)

    payload = await read_json_body(reader, writer, headers)
    if path == "/board":
        if not isinstance(payload, dict) or payload.keys() != {"source", "selected"} or type(payload["selected"]) is not bool:
            raise HttpError(HTTPStatus.BAD_REQUEST, "expected source and selected boolean")
        try:
            name = validate_source(payload["source"])
        except ValueError as exc:
            raise HttpError(HTTPStatus.BAD_REQUEST, str(exc)) from None
        selected = name in bus.board_sources
        if selected == payload["selected"]:
            return bus.board_status()
        if payload["selected"]:
            if name not in bus.states:
                raise HttpError(HTTPStatus.NOT_FOUND, "source has no current state")
            if len(bus.board_sources) >= BOARD_SOURCE_LIMIT:
                raise HttpError(HTTPStatus.CONFLICT, "board source limit reached")
            sources = (*bus.board_sources, name)
        else:
            sources = tuple(item for item in bus.board_sources if item != name)
        try:
            save_json_settings(board_config, tuple(item for item in sources if item not in demo.factories))
        except OSError:
            LOGGER.exception("Could not save board source settings to %s", board_config)
            raise HttpError(HTTPStatus.INTERNAL_SERVER_ERROR, "could not save board source settings") from None
        bus.select_board_sources(sources)
        return bus.board_status()
    if path == "/demo":
        if not isinstance(payload, dict) or payload.keys() != {"enabled"} or type(payload["enabled"]) is not bool:
            raise HttpError(HTTPStatus.BAD_REQUEST, "expected an enabled boolean")
        if payload["enabled"] and not demo.factories:
            raise HttpError(HTTPStatus.SERVICE_UNAVAILABLE, "no demo adapter loaded")
        demo.set_enabled(payload["enabled"])
        return demo.status()
    try:
        message = normalize_state(payload)
    except ValueError as exc:
        raise HttpError(HTTPStatus.BAD_REQUEST, str(exc)) from None
    if message["source"] in demo.factories:
        raise HttpError(HTTPStatus.CONFLICT, "source is reserved for the demo")
    return bus.publish(message, ttl=bus.state_ttl, reported_over_http=True)


def require_local_request(writer: asyncio.StreamWriter, headers: Headers) -> None:
    peer = writer.get_extra_info("peername")
    port = writer.get_extra_info("sockname")[1]
    hosts = headers.get_all("Host")
    origins = headers.get_all("Origin")
    authorities = {f"127.0.0.1:{port}", f"localhost:{port}", f"[::1]:{port}"}
    if (not peer or not ip_address(peer[0]).is_loopback or len(hosts) != 1
            or hosts[0] not in authorities or (origins and origins != [f"http://{hosts[0]}"])):
        raise HttpError(HTTPStatus.FORBIDDEN, "account data is available on the local dashboard only")


def relay_display_input(display, bus, payload):
    """Share the queued input's event ID with the immediate dashboard update."""
    event = display.tap(payload)
    if not event:
        return False
    bus.send_to(bus.dashboards, {"display_input": event})
    return True


async def handle_display(display, bus, key_path, reader, writer, method, path, headers, head):
    def header(name):
        values = headers.get_all(name)
        if len(values) != 1 or not values[0].isascii():
            return ""
        return values[0]

    route = path.removeprefix("/studio/display/")
    if route == "stream" and method == "GET" and "Upgrade" in headers:
        if not display.paired(header("X-Dock-Display-Key")):
            raise HttpError(HTTPStatus.FORBIDDEN, "display key required")
        await serve_display_websocket(display, bus, reader, writer, head)
        return
    if route == "session":
        require_local_request(writer, headers)
        if method == "POST":
            try:
                key = json.loads(key_path.read_text(encoding="utf-8"))
            except (OSError, ValueError):
                key = None
            if not isinstance(key, str) or not re.fullmatch(r"[0-9a-f]{24}", key):
                key = token_hex(12)
                save_json_settings(key_path, key)
            session = display.start(key)
            if session is None:
                raise HttpError(HTTPStatus.CONFLICT, "another workroom owns the display")
            await send_json(writer, HTTPStatus.OK, session)
            return
        if method == "DELETE":
            if not display.owns(header("X-Dock-Publisher")):
                raise HttpError(HTTPStatus.CONFLICT, "display publisher changed")
            display.stop()
            await send_response(writer, HTTPStatus.NO_CONTENT, b"", content_type="application/octet-stream")
            return
        raise HttpError(HTTPStatus.METHOD_NOT_ALLOWED, "display session method not allowed")

    if route == "frame" and method == "POST":
        require_local_request(writer, headers)
        if not display.owns(header("X-Dock-Publisher")):
            raise HttpError(HTTPStatus.CONFLICT, "another workroom owns the display")
        size = header("Content-Length")
        if (header("Content-Type") != "image/jpeg" or "Transfer-Encoding" in headers
                or not re.fullmatch(r"[0-9]{1,5}", size) or not 32 <= int(size) <= MAX_JPEG):
            raise HttpError(HTTPStatus.BAD_REQUEST, "expected a JPEG frame of at most 64 KiB")
        frame = await asyncio.wait_for(reader.readexactly(int(size)), IO_TIMEOUT)
        if not (frame.startswith(b"\xff\xd8") and frame.endswith(b"\xff\xd9")):
            raise HttpError(HTTPStatus.BAD_REQUEST, "invalid JPEG frame")
        if not display.owns(header("X-Dock-Publisher")):
            raise HttpError(HTTPStatus.CONFLICT, "display publisher changed")
        await send_json(writer, HTTPStatus.OK, display.push(frame))
        return

    if not display.paired(header("X-Dock-Display-Key")):
        require_local_request(writer, headers)
    if route == "frame" and method == "GET":
        frame = display.current()
        unchanged = frame and str(frame.sequence) == header("X-Dock-After")
        status = HTTPStatus.OK if frame and not unchanged else HTTPStatus.NO_CONTENT
        await send_response(writer, status, frame.packet if status == HTTPStatus.OK else b"",
                            content_type="application/octet-stream")
    elif route == "touch" and method == "POST":
        payload = await read_json_body(reader, writer, headers)
        if not relay_display_input(display, bus, payload):
            raise HttpError(HTTPStatus.CONFLICT, "touch refers to an unavailable frame")
        await send_response(writer, HTTPStatus.NO_CONTENT, b"", content_type="application/octet-stream")
    else:
        raise HttpError(HTTPStatus.NOT_FOUND, "unknown display endpoint")


async def handle_mascots(bus: StateBus, config: Path, reader: asyncio.StreamReader,
                         writer: asyncio.StreamWriter, method: str, path: str, headers: Headers) -> None:
    if path == "/mascots/choices":
        if method != "POST":
            raise HttpError(HTTPStatus.METHOD_NOT_ALLOWED, "method not allowed", allow="POST")
        payload = await read_json_body(reader, writer, headers)
        try:
            if not isinstance(payload, dict) or payload.keys() != {"source", "model"}:
                raise ValueError("invalid mascot choice")
            source = validate_source(payload["source"])
            model = payload["model"]
            if model is not None and (not isinstance(model, str) or model not in MASCOT_NAMES):
                raise ValueError("unknown mascot")
        except ValueError as exc:
            raise HttpError(HTTPStatus.BAD_REQUEST, str(exc)) from None
        choices = bus.mascot_choices.copy()
        if model is None:
            choices.pop(source, None)
        else:
            choices[source] = model
        if choices != bus.mascot_choices:
            try:
                save_json_settings(config, choices)
            except OSError:
                LOGGER.exception("Could not save mascot choices to %s", config)
                raise HttpError(HTTPStatus.INTERNAL_SERVER_ERROR, "could not save mascot choice") from None
            bus.mascot_choices = choices
            bus.send_to(bus.dashboards, {"mascot_choices": choices})
        await send_json(writer, HTTPStatus.OK, {"source": source, "model": model})
        return

    asset = MASCOT_FILES.get(path)
    if asset is None:
        raise HttpError(HTTPStatus.NOT_FOUND, "unknown mascot file")
    if method != "GET":
        raise HttpError(HTTPStatus.METHOD_NOT_ALLOWED, "method not allowed", allow="GET")
    name, content_type = asset
    try:
        data = await asyncio.to_thread((MASCOT_DIR / name).read_bytes)
    except FileNotFoundError:
        raise HttpError(HTTPStatus.NOT_FOUND, "mascot file is missing") from None
    await send_response(writer, HTTPStatus.OK, data, content_type=content_type,
                        cache_control="public, max-age=86400")


async def handle_usage(usage: AccountUsage, reader: asyncio.StreamReader, writer: asyncio.StreamWriter,
                       method: str, headers: Headers) -> dict:
    require_local_request(writer, headers)
    if method == "POST":
        payload = await read_json_body(reader, writer, headers)
        key = payload.get("deepseek_key") if isinstance(payload, dict) else None
        if not isinstance(key, str) or (key and not re.fullmatch(r"[!-~]{1,256}", key)):
            raise HttpError(HTTPStatus.BAD_REQUEST, "invalid API key format")
        try:
            usage.set_deepseek_key(key)
        except OSError:
            raise HttpError(HTTPStatus.INTERNAL_SERVER_ERROR, "could not save account authorization") from None
    elif method != "GET":
        raise HttpError(HTTPStatus.METHOD_NOT_ALLOWED, "method not allowed", allow="GET, POST")
    return usage.snapshot()


async def serve_websocket(bus: StateBus, reader: asyncio.StreamReader, writer: asyncio.StreamWriter,
                          head: bytes, dashboard: bool) -> None:
    # The Sans-I/O protocol handles the upgrade, framing and control messages.
    protocol = ServerProtocol(max_size=MAX_BODY, logger=LOGGER.getChild("websocket"))
    protocol.receive_data(head)
    events = protocol.events_received()
    if not events:
        raise HttpError(HTTPStatus.BAD_REQUEST, "invalid WebSocket handshake")
    protocol.send_response(protocol.accept(events[0]))

    async def flush() -> None:
        for chunk in protocol.data_to_send():
            if chunk:
                writer.write(chunk)
            else:
                writer.close()
        if not writer.is_closing():
            await asyncio.wait_for(writer.drain(), IO_TIMEOUT)

    if protocol.state is not State.OPEN:
        await flush()
        return
    snapshot, queue = bus.subscribe(writer, dashboard)
    pong = asyncio.Event()
    ping_data = b""

    async def receive() -> str:
        while protocol.state is State.OPEN:
            data = await reader.read(8192)
            if not data:
                break
            protocol.receive_data(data)
            for event in protocol.events_received():
                if isinstance(event, Frame) and event.opcode is Opcode.PONG and event.data == ping_data:
                    pong.set()
            await flush()
        return "peer closed"

    async def send() -> str:
        for state in snapshot:
            if protocol.state is not State.OPEN:
                return "peer closed"
            protocol.send_text(json_bytes(state))
            await flush()
        while protocol.state is State.OPEN:
            message = await queue.get()
            if protocol.state is not State.OPEN:
                break
            protocol.send_text(message)
            await flush()
        return "peer closed"

    async def heartbeat() -> str:
        nonlocal ping_data
        loop = asyncio.get_running_loop()
        next_ping = loop.time() + PING_INTERVAL
        while protocol.state is State.OPEN:
            await asyncio.sleep(max(0, next_ping - loop.time()))
            if protocol.state is not State.OPEN:
                break
            next_ping = loop.time() + PING_INTERVAL
            ping_data = token_bytes(4)
            pong.clear()
            protocol.send_ping(ping_data)
            await flush()
            try:
                await asyncio.wait_for(pong.wait(), PING_INTERVAL)
            except asyncio.TimeoutError:
                if protocol.state is State.OPEN:
                    protocol.send_close(1001, "heartbeat timeout")
                    await flush()
                    return "heartbeat timeout"
                break
        return "peer closed"

    tasks = []
    reason = "server shutdown"
    try:
        await flush()
        tasks = [asyncio.create_task(worker()) for worker in (receive, send, heartbeat)]
        done, _ = await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
        reason = next(iter(done)).result()
    except (ConnectionError, asyncio.TimeoutError):
        reason = "connection lost or write timed out"
    finally:
        bus.disconnect(writer, reason)
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)


async def serve_display_websocket(display, bus: StateBus, reader: asyncio.StreamReader,
                                  writer: asyncio.StreamWriter, head: bytes) -> None:
    """One authenticated P4 link: binary frames down, input events up."""
    protocol = ServerProtocol(max_size=MAX_BODY, logger=LOGGER.getChild("display-websocket"))
    protocol.receive_data(head)
    events = protocol.events_received()
    if not events:
        raise HttpError(HTTPStatus.BAD_REQUEST, "invalid WebSocket handshake")
    protocol.send_response(protocol.accept(events[0]))

    async def flush() -> None:
        for chunk in protocol.data_to_send():
            if chunk:
                writer.write(chunk)
            else:
                writer.close()
        if not writer.is_closing():
            await asyncio.wait_for(writer.drain(), IO_TIMEOUT)

    if protocol.state is not State.OPEN:
        await flush()
        return
    frames = display.subscribe()
    pong = asyncio.Event()
    ping_data = b""

    async def receive() -> str:
        while protocol.state is State.OPEN:
            data = await reader.read(8192)
            if not data:
                break
            protocol.receive_data(data)
            for event in protocol.events_received():
                if not isinstance(event, Frame):
                    continue
                if event.opcode is Opcode.PONG and event.data == ping_data:
                    pong.set()
                elif event.opcode is Opcode.TEXT:
                    try:
                        text = event.data.decode("utf-8") if isinstance(event.data, bytes) else event.data
                        payload = json.loads(text)
                    except (ValueError, UnicodeDecodeError, AttributeError):
                        continue
                    relay_display_input(display, bus, payload)
            await flush()
        return "peer closed"

    async def send() -> str:
        while protocol.state is State.OPEN:
            packet = await frames.get()
            if protocol.state is not State.OPEN:
                break
            protocol.send_binary(packet)
            await flush()
        return "peer closed"

    async def heartbeat() -> str:
        nonlocal ping_data
        loop = asyncio.get_running_loop()
        next_ping = loop.time() + PING_INTERVAL
        while protocol.state is State.OPEN:
            await asyncio.sleep(max(0, next_ping - loop.time()))
            if protocol.state is not State.OPEN:
                break
            next_ping = loop.time() + PING_INTERVAL
            ping_data = token_bytes(4)
            pong.clear()
            protocol.send_ping(ping_data)
            await flush()
            try:
                await asyncio.wait_for(pong.wait(), PING_INTERVAL)
            except asyncio.TimeoutError:
                if protocol.state is State.OPEN:
                    protocol.send_close(1001, "heartbeat timeout")
                    await flush()
                    return "heartbeat timeout"
                break
        return "peer closed"

    tasks = []
    try:
        await flush()
        tasks = [asyncio.create_task(worker()) for worker in (receive, send, heartbeat)]
        done, _ = await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
        LOGGER.info("Display WebSocket closed: %s", next(iter(done)).result())
    except (ConnectionError, asyncio.TimeoutError):
        LOGGER.info("Display WebSocket connection lost or write timed out")
    finally:
        display.unsubscribe(frames)
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)


def validate_preview(value: dict) -> dict:
    fields = ("layout", "sky", "ids", "states", "demo", "skins")
    required = set(fields)
    if not isinstance(value, dict) or not required <= value.keys() <= required | {"tv", "pace", "outfits", "slotOutfits"}:
        raise ValueError("invalid preview fields")
    if value["layout"] not in ("courtyard", "bay", "reading", "attic", "gemini",
                               "glm", "qwen", "grok", "doubao", "minimax", "kimi") or value["sky"] not in (
            "auto", "morning", "sunset", "night", "rain") or type(value["demo"]) is not bool:
        raise ValueError("invalid preview layout")
    art = ("gpt", "claude", "deepseek", "dsh", "gemini", "glm", "qwen", "kimi", "grok", "doubao", "minimax")
    ids, states, skins = value["ids"], value["states"], value["skins"]
    if not isinstance(ids, list) or len(ids) > 4 or any(item not in (*art, "@coopanion") for item in ids):
        raise ValueError("invalid preview roster")
    if len(set(ids)) != len(ids) or not isinstance(states, list) or len(states) != len(ids):
        raise ValueError("invalid preview states")
    if any(state not in ("idle", "waiting", "coding", "compact", "parallel", "done", "error", "unknown", "expired", "rest")
           for state in states):
        raise ValueError("invalid preview state")
    if not isinstance(skins, dict) or any(key != "coopanion" or skin not in art for key, skin in skins.items()):
        raise ValueError("invalid preview avatar")
    tv = value.get("tv", "auto")
    if tv not in ("auto", "on", "game", "off"):
        raise ValueError("invalid preview television mode")
    pace = value.get("pace", "medium")
    if pace not in ("low", "medium", "high", "test"):
        raise ValueError("invalid preview activity pace")
    outfits = value.get("outfits", {})
    choices = {"deepseek": ("amber", "dsh"), "gemini": ("starlight",)}
    if not isinstance(outfits, dict) or any(code not in choices.get(actor, ()) for actor, code in outfits.items()):
        raise ValueError("invalid preview outfit")
    result = {**{field: value[field] for field in fields}, "tv": tv, "pace": pace, "outfits": outfits}
    if "slotOutfits" in value:
        slots = value["slotOutfits"]
        if not isinstance(slots, dict) or any(
            key not in ids or code not in ("", *choices.get(skins.get("coopanion", "deepseek") if key == "@coopanion" else key, ()))
            for key, code in slots.items()
        ):
            raise ValueError("invalid station outfit")
        result["slotOutfits"] = slots
    return result


def validate_preview_action(action: dict) -> dict:
    kinds = ("coding", "compact", "parallel", "rest", "pcgame", "coop", "board", "watch",
             "console", "chat", "discuss", "tea", "rice", "music", "pet", "story", "stop")
    if (not isinstance(action, dict) or action.keys() != {"id", "kind"}
            or not isinstance(action["id"], str) or not re.fullmatch(r"[a-f0-9-]{36}", action["id"])
            or action["kind"] not in kinds):
        raise ValueError("invalid preview action")
    return action


async def run(args: argparse.Namespace) -> None:
    identity = None if args.studio_preview else service_identity(UI_PAGE.parent)
    sources = [] if args.studio_preview else discover_sources()
    codex = next((source for source in sources if source.name == "codex"
                  and hasattr(source, "usage_snapshot")), None)
    live_codex = CodexAppServer(codex.thread if codex else None)
    if codex:
        codex.live = live_codex
    usage = None if args.studio_preview else AccountUsage(codex, live_codex)
    board_config = data_dir() / "board-sources.json"
    mascot_config = board_config.with_name("mascot-choices.json")
    display_key_path = board_config.with_name("preview-display-key.json" if args.studio_preview else "display-key.json")
    preview_path = board_config.with_name("studio-preview.json")
    preview = None
    bay_override = None  # Preview only. Never persist over normal room preferences.
    preview_action = None
    action_until = 0.0
    if args.studio_preview:
        try:
            preview = validate_preview(json.loads(preview_path.read_text(encoding="utf-8")))
        except (OSError, ValueError, TypeError):
            pass
    display = StudioDisplay()
    defaults = tuple(source.name for source in sources if not source.demo_only)[:BOARD_SOURCE_LIMIT]
    demo_names = {source.name for source in sources if source.demo_only}
    board_sources = tuple(name for name in load_board_sources(board_config, defaults) if name not in demo_names)
    bus = StateBus(board_sources, args.state_ttl, load_mascot_choices(mascot_config))
    connections = set()
    pollers = set()
    demo = DemoMode(bus, sources, args.poll, pollers)
    supported = {source.name for source in sources if not source.demo_only}
    clients = [] if args.studio_preview else await asyncio.to_thread(discover_clients, supported)

    async def refresh_clients() -> None:
        nonlocal clients
        while True:
            await asyncio.sleep(30)
            clients = await asyncio.to_thread(discover_clients, supported)

    async def handle_connection(reader: asyncio.StreamReader, writer: asyncio.StreamWriter) -> None:
        nonlocal preview, preview_action, action_until, bay_override
        task = asyncio.current_task()
        connections.add(task)
        try:
            try:
                head = await asyncio.wait_for(reader.readuntil(b"\r\n\r\n"), IO_TIMEOUT)
                if len(head) > MAX_HEADER:
                    raise asyncio.LimitOverrunError("header exceeds 16 KiB", len(head))
                method, path, headers = read_request_head(head)
                if args.studio_preview and path == "/studio/preview/bay":
                    require_local_request(writer, headers)
                    if method != "POST":
                        raise HttpError(HTTPStatus.METHOD_NOT_ALLOWED, "method not allowed", allow="POST")
                    body = await read_json_body(reader, writer, headers)
                    if body == {"enabled": False}:
                        bay_override = None
                    elif (isinstance(body, dict) and body.keys() == {"state", "sky"}
                          and body["state"] in ("idle", "waiting", "coding", "compact", "parallel", "done",
                                                "error", "unknown", "expired", "rest")
                          and body["sky"] in ("auto", "morning", "sunset", "night", "rain")):
                        bay_override = body
                    else:
                        raise HttpError(HTTPStatus.BAD_REQUEST, "invalid bay preview")
                    await send_json(writer, HTTPStatus.OK, {"bay": bay_override})
                elif args.studio_preview and path in ("/studio/preview/settings", "/studio/preview/settings-v2"):
                    require_local_request(writer, headers)
                    legacy = path == "/studio/preview/settings"
                    if method == "POST":
                        try:
                            supplied = await read_json_body(reader, writer, headers)
                            action = supplied.pop("action", None) if isinstance(supplied, dict) and not legacy else None
                            updated = validate_preview(supplied)
                            if action is not None:
                                action = validate_preview_action(action)
                                if updated["pace"] != "test":
                                    raise ValueError("preview actions require test pace")
                        except (ValueError, TypeError) as exc:
                            raise HttpError(HTTPStatus.BAD_REQUEST, "invalid workroom test settings") from exc
                        if legacy and preview is not None and "pace" not in supplied:
                            updated["pace"] = preview["pace"]
                        if preview is not None and "outfits" not in supplied:
                            updated["outfits"] = preview["outfits"]
                        if updated != preview:
                            if action is None and preview and (updated["ids"], updated["pace"]) != (preview["ids"], preview["pace"]):
                                preview_action, action_until = None, 0.0
                            save_json_settings(preview_path, updated)
                            preview = updated
                        if action is not None and action != preview_action:
                            preview_action, action_until = action, time.monotonic() + 8
                    elif method != "GET":
                        raise HttpError(HTTPStatus.METHOD_NOT_ALLOWED, "method not allowed", allow="GET, POST")
                    settings = {key: item for key, item in preview.items() if key not in ("pace", "outfits", "slotOutfits")} if legacy and preview else preview
                    response = {"preview": settings, "displaying": display.current() is not None}
                    if not legacy:
                        response["bay"] = bay_override
                    if not legacy and settings and settings["pace"] == "test" and time.monotonic() < action_until:
                        response["action"] = preview_action
                    await send_json(writer, HTTPStatus.OK, response)
                elif args.studio_preview and path == "/studio/preview" and method == "GET":
                    require_local_request(writer, headers)
                    page = await asyncio.to_thread(STUDIO_PAGE.read_bytes)
                    await send_response(writer, HTTPStatus.OK, page, content_type="text/html; charset=utf-8")
                elif args.studio_preview and not path.startswith("/studio/display/"):
                    raise HttpError(HTTPStatus.NOT_FOUND, "only simulated workroom routes are available")
                elif method == "GET" and path in ("/", "/ws", "/ui/ws") and "Upgrade" in headers:
                    await serve_websocket(bus, reader, writer, head, dashboard=path == "/ui/ws")
                elif method == "GET" and path == HEALTH_PATH:
                    require_local_request(writer, headers)
                    await send_json(writer, HTTPStatus.OK, identity)
                elif method == "GET" and path in ("/", "/studio"):
                    page_path = STUDIO_PAGE if path == "/studio" else UI_PAGE
                    try:
                        page = await asyncio.to_thread(page_path.read_bytes)
                    except FileNotFoundError:
                        detail = "studio page is missing" if path == "/studio" else "dashboard page is missing"
                        raise HttpError(HTTPStatus.NOT_FOUND, detail) from None
                    await send_response(writer, HTTPStatus.OK, page, content_type="text/html; charset=utf-8")
                elif path == "/usage":
                    payload = await handle_usage(usage, reader, writer, method, headers)
                    payload["clients"] = clients
                    await send_json(writer, HTTPStatus.OK, payload)
                elif path.startswith("/mascots/"):
                    await handle_mascots(bus, mascot_config, reader, writer, method, path, headers)
                elif path == "/local-ai":
                    require_local_request(writer, headers)
                    if method != "GET":
                        raise HttpError(HTTPStatus.METHOD_NOT_ALLOWED, "method not allowed", allow="GET")
                    bus.expire_states()
                    states = {}
                    for client in clients:
                        name = client["source"]
                        if name in bus.states:
                            message = bus.states[name]
                            states[name] = {"state": message["state"], "changed_at": message["ts"]}
                        else:
                            states[name] = {"state": "unknown"}
                    payload = {"clients": clients, "states": states, "usage": usage.snapshot()}
                    await send_json(writer, HTTPStatus.OK, payload)
                elif path == "/studio/conversation":
                    require_local_request(writer, headers)
                    if method != "GET":
                        raise HttpError(HTTPStatus.METHOD_NOT_ALLOWED, "method not allowed", allow="GET")
                    await send_json(writer, HTTPStatus.OK, {"codex_thread": codex.thread if codex else None})
                elif path.startswith("/studio/display/"):
                    await handle_display(display, bus, display_key_path, reader, writer, method, path, headers, head)
                else:
                    payload = await handle_http(bus, demo, board_config, reader, writer, method, path, headers)
                    await send_json(writer, HTTPStatus.OK, payload)
            except asyncio.LimitOverrunError:
                await send_json(writer, HTTPStatus.REQUEST_HEADER_FIELDS_TOO_LARGE,
                                {"error": "HTTP headers exceed 16 KiB"})
            except HttpError as exc:
                await send_json(writer, exc.status, {"error": str(exc)}, exc.allow)
        except (OSError, asyncio.IncompleteReadError):
            pass
        finally:
            writer.close()
            try:
                await asyncio.wait_for(writer.wait_closed(), IO_TIMEOUT)
            except asyncio.TimeoutError:
                writer.transport.abort()
            except OSError:
                pass
            finally:
                connections.discard(task)

    listener = await asyncio.start_server(handle_connection, args.host, args.port, limit=MAX_HEADER)
    for source in sources:
        if not source.demo_only:
            start_source(bus, source, args.poll, pollers)
    demo.set_enabled(args.demo)
    monitor = asyncio.create_task(monitor_freshness(bus))
    account_tasks = [] if args.studio_preview else [
        asyncio.create_task(job()) for job in (usage.run, live_codex.run, refresh_clients)]
    addresses = ", ".join(str(sock.getsockname()) for sock in listener.sockets)
    LOGGER.info("Listening on %s (dashboard /, board WebSocket /ws, poll=%gs)",
                addresses, args.poll)
    try:
        await asyncio.Future()
    finally:
        listener.close()
        tasks = [monitor, *pollers, *connections, *account_tasks]
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)
        await listener.wait_closed()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--host", default="127.0.0.1", help="listen address (default: loopback, use 0.0.0.0 for a trusted board LAN)")
    parser.add_argument("--port", type=int, default=8765, help="HTTP and WebSocket port (default: 8765)")
    parser.add_argument("--poll", type=float, default=2.0, help="adapter poll interval in seconds (default: 2)")
    parser.add_argument("--state-ttl", type=float, default=DEFAULT_STATE_TTL,
                        help="HTTP state lifetime in seconds (default: 60)")
    parser.add_argument("--demo", action="store_true", help="enable the demo source, rotating every 5 seconds")
    parser.add_argument("--studio-preview", action="store_true", help="serve only simulated studio and display routes")
    parser.add_argument("--log-file", type=Path, help="write a rotating log file for unattended runs")
    parser.add_argument("--codex-thread", help="bind the Codex source to a specific local conversation")
    args = parser.parse_args()
    if not 1 <= args.port <= 65535:
        parser.error("--port must be between 1 and 65535")
    if not 0 < args.poll < math.inf:
        parser.error("--poll must be positive and finite")
    if not 0 < args.state_ttl < math.inf:
        parser.error("--state-ttl must be positive and finite")

    if args.codex_thread:
        os.environ["AI_STATE_CODEX_THREAD_ID"] = args.codex_thread
    handlers = None
    if args.log_file:
        args.log_file.parent.mkdir(parents=True, exist_ok=True)
        handlers = [RotatingFileHandler(args.log_file, maxBytes=1_000_000, backupCount=2, encoding="utf-8")]
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s",
                        datefmt="%Y-%m-%d %H:%M:%S", handlers=handlers)
    LOGGER.getChild("websocket").setLevel(logging.WARNING)
    try:
        with suppress(KeyboardInterrupt):
            asyncio.run(run(args))
    except OSError as exc:
        LOGGER.error("Could not listen on %s:%d: %s", args.host, args.port, exc)
        raise SystemExit(1) from None


if __name__ == "__main__":
    main()
