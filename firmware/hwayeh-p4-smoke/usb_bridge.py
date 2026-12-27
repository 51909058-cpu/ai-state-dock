"""Forward AI State Dock's existing board API to the USB-connected ESP32-P4."""

import argparse
import asyncio
import json
import logging
import re
import struct
import time
from urllib.error import HTTPError, URLError
from urllib.request import Request
from urllib.request import urlopen
from urllib.parse import urlsplit

import serial
from websockets.asyncio.client import connect

POLL_SECONDS = 2
LOGGER = logging.getLogger("dock-usb")
OFFLINE = b'{"online":false}\n'
DISPLAY_BAUD = 921600
DISPLAY_HEADER = struct.Struct(">4sIII")
DISPLAY_MAX_PACKET = DISPLAY_HEADER.size + 64 * 1024
ACTION_LINE = re.compile(rb"ACT (\d{1,10}) (prev|next|knock|pat|praise|feed|rps|cancel)")
TOUCH_LINE = re.compile(rb"TAP (\d{1,10}) (\d{1,3}) (\d{1,3})")


def read_roster(url):
    with urlopen(url, timeout=3) as response:
        roster = json.load(response)
    names = roster.get("sources") if isinstance(roster, dict) else None
    if (not isinstance(names, list) or len(names) > 3
            or not all(isinstance(name, str) and name for name in names)
            or len(set(names)) != len(names)):
        raise ValueError("invalid board roster")
    return tuple(names)


def write_line(port, payload):
    if port.write(payload) != len(payload):
        raise serial.SerialTimeoutException("partial USB write")


async def forward(port, http_url, ws_url):
    roster_url = http_url + "/board"
    while True:
        try:
            names = await asyncio.to_thread(read_roster, roster_url)
            async with connect(ws_url, open_timeout=3, close_timeout=1, max_size=4095) as socket:
                LOGGER.info("Connected to %s (%d selected)", ws_url, len(names))
                roster = json.dumps({"sources": names, "limit": 3}, ensure_ascii=False).encode("utf-8") + b"\n"
                latest = {}
                loop = asyncio.get_running_loop()
                next_poll = loop.time()
                while True:
                    remaining = next_poll - loop.time()
                    if remaining <= 0:
                        if await asyncio.to_thread(read_roster, roster_url) != names:
                            break
                        # Replay after each roster so a board reset repopulates all slots.
                        await asyncio.to_thread(write_line, port, roster + b"".join(latest.values()))
                        next_poll = loop.time() + POLL_SECONDS
                        continue
                    try:
                        payload = await asyncio.wait_for(socket.recv(), timeout=remaining)
                    except TimeoutError:
                        continue
                    if not isinstance(payload, str):
                        continue
                    message = json.loads(payload)
                    if isinstance(message, dict) and message.get("source") in names:
                        name = message["source"]
                        line = payload.encode("utf-8") + b"\n"
                        latest[name] = line
                        await asyncio.to_thread(write_line, port, line)
        except serial.SerialException:
            raise
        except Exception as error:
            LOGGER.warning("Windows link unavailable (%s)", error)
        finally:
            await asyncio.to_thread(write_line, port, OFFLINE)
        await asyncio.sleep(1)


async def run(port_name, http_url, ws_url):
    while True:
        port = serial.Serial()
        port.port = port_name
        port.baudrate = 115200
        port.write_timeout = 3
        port.dtr = False
        port.rts = False
        try:
            port.open()
            LOGGER.info("Connected to %s", port_name)
            await forward(port, http_url, ws_url)
        except serial.SerialException as error:
            LOGGER.warning("USB link unavailable (%s)", error)
            await asyncio.sleep(2)
        finally:
            port.close()


def receive_touches(port, pending, base):
    pending += port.read(min(port.in_waiting, 4096))
    lines = pending.split(b"\n")
    for line in lines[:-1]:
        line = line.rstrip(b"\r")
        match = TOUCH_LINE.fullmatch(line)
        action = ACTION_LINE.fullmatch(line)
        if match or action:
            if action:
                event = {"sequence": int(action[1]), "action": action[2].decode("ascii")}
            else:
                sequence, x, y = map(int, match.groups())
                event = {"sequence": sequence, "x": x, "y": y}
            body = json.dumps(event).encode("ascii")
            request = Request(base + "/touch", data=body, headers={"Content-Type": "application/json"})
            try:
                with urlopen(request, timeout=1):
                    pass
            except HTTPError as error:
                if error.code != 409:
                    raise
    return lines[-1][-120:]


def display_over_usb(port, base):
    last = 0
    pending = b""
    while True:
        request = Request(base + "/frame", headers={"X-Dock-After": str(last)})
        with urlopen(request, timeout=2) as response:
            packet = response.read(DISPLAY_MAX_PACKET + 1)
        if DISPLAY_HEADER.size < len(packet) <= DISPLAY_MAX_PACKET:
            magic, sequence, length, _ = DISPLAY_HEADER.unpack_from(packet)
            if magic == b"AD25" and length == len(packet) - DISPLAY_HEADER.size and sequence != last:
                write_line(port, packet)
                port.flush()
                last = sequence
        pending = receive_touches(port, pending, base)
        time.sleep(.06)


def run_studio(port_name, base):
    base += "/studio/display"
    while True:
        port = serial.Serial()
        port.port = port_name
        port.baudrate = DISPLAY_BAUD
        port.timeout = 0
        port.write_timeout = 2
        port.dtr = False
        port.rts = False
        try:
            port.open()
            LOGGER.info("Workroom display on %s at %d baud", port_name, DISPLAY_BAUD)
            display_over_usb(port, base)
        except (serial.SerialException, URLError, TimeoutError) as error:
            LOGGER.warning("Display link unavailable (%s)", error)
            time.sleep(1)
        finally:
            port.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", required=True)
    parser.add_argument("--server", default="http://127.0.0.1:8765")
    parser.add_argument("--studio", action="store_true", help="mirror the Windows workroom and relay screen taps")
    args = parser.parse_args()
    base = urlsplit(args.server)
    if base.scheme != "http" or not base.hostname or base.path not in ("", "/") or base.query or base.fragment:
        parser.error("--server must be an HTTP base URL such as http://127.0.0.1:8765")
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    try:
        if args.studio:
            run_studio(args.port, f"http://{base.netloc}")
        else:
            asyncio.run(run(args.port, f"http://{base.netloc}", f"ws://{base.netloc}/ws"))
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
