"""Receive a K1 recording from the ESP32-P4 test firmware and save it as WAV."""

import argparse
import base64
import re
from datetime import datetime
from pathlib import Path
import wave

import serial

PACKET = re.compile(rb"\bdock_mic: (PCM_BEGIN|PCM_CHUNK|PCM_END|PCM_ABORT)(?: ([^\r\n\x1b]*))?")
STATUS = re.compile(rb"\bdock_mic: (MIC_[A-Z_]+[^\r\n\x1b]*)")
MAX_FRAMES = 8 * 16000


def receive(port, output):
    expected = 0
    data = bytearray()
    for line in iter(port.readline, None):
        match = PACKET.search(line)
        if not match:
            status = STATUS.search(line)
            if status:
                print(status[1].decode("ascii", "replace"), flush=True)
            continue
        command, payload = match[1], (match[2] or b"").split()
        try:
            if command == b"PCM_BEGIN":
                rate, frames = map(int, payload)
                if rate != 16000 or not 1 <= frames <= MAX_FRAMES:
                    raise ValueError("unexpected recording format")
                expected = frames * 2
                data.clear()
                print(f"Receiving {frames / rate:.2f} seconds of audio...", flush=True)
            elif command == b"PCM_CHUNK" and expected:
                offset, encoded = payload
                chunk = base64.b64decode(encoded, validate=True)
                if int(offset) != len(data) or not chunk or len(data) + len(chunk) > expected:
                    raise ValueError("recording chunk missing or out of order")
                data.extend(chunk)
            elif command == b"PCM_END" and expected:
                if len(data) != expected:
                    raise ValueError("recording incomplete")
                (peak,) = payload
                output.mkdir(parents=True, exist_ok=True)
                path = output / f"board-mic-{datetime.now():%Y%m%d-%H%M%S-%f}.wav"
                with wave.open(str(path), "wb") as file:
                    file.setparams((1, 2, 16000, 0, "NONE", "not compressed"))
                    file.writeframes(data)
                print(f"Saved {path.resolve()} (peak {int(peak)}/32768)", flush=True)
                expected = 0
            elif command == b"PCM_ABORT":
                raise ValueError("board aborted audio transfer")
        except ValueError as error:
            expected = 0
            data.clear()
            print(f"Recording discarded: {error}", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", default="COM3")
    parser.add_argument("--output", type=Path,
                        default=Path(__file__).resolve().parents[2] / "output" / "recordings")
    args = parser.parse_args()
    port = serial.Serial()
    port.port = args.port
    port.baudrate = 115200
    port.timeout = 0.5
    port.dtr = False
    port.rts = False
    port.open()
    print(f"Listening on {args.port}. Hold K1, speak, then release.", flush=True)
    try:
        with port:
            receive(port, args.output)
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
