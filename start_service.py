"""One-click local status service launcher for the portable Windows package.

Starts server.py on loopback if nothing is listening yet, waits until it answers,
then opens the live studio page. Existing local settings and bound account
credentials in %LOCALAPPDATA%\\ai-state-dock are reused.
"""
from pathlib import Path
import argparse
from http.client import HTTPConnection
import os
import subprocess
import sys
import time
import webbrowser


ROOT = Path(__file__).resolve().parent


def service_ready(port: int) -> bool:
    connection = HTTPConnection("127.0.0.1", port, timeout=1.5)
    try:
        connection.request("GET", "/")
        with connection.getresponse() as response:
            response.read(256)
            return response.status == 200
    except OSError:
        return False
    finally:
        connection.close()


def data_dir() -> Path:
    return Path(os.environ.get("LOCALAPPDATA") or Path.home() / ".config") / "ai-state-dock"


def fail(message: str) -> None:
    if os.name == "nt":
        try:
            import ctypes
            ctypes.windll.user32.MessageBoxW(None, message, "栖光工作室", 0x10)
            return
        except Exception:
            pass
    print(message, file=sys.stderr)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--no-browser", action="store_true", help="start/check the service only")
    parser.add_argument("--wait", type=float, default=25.0, help="seconds to wait for startup")
    args = parser.parse_args()

    if service_ready(args.port):
        if not args.no_browser:
            webbrowser.open(f"http://127.0.0.1:{args.port}/studio")
        return 0

    server = ROOT / "server.py"
    if not server.is_file():
        fail("未找到 server.py。请完整解压便携包，不要只复制 EXE。")
        return 1
    executable = Path(sys.executable)
    if executable.name.lower() == "pythonw.exe":
        console = executable.with_name("python.exe")
        if console.is_file():
            executable = console
    logs = data_dir()
    logs.mkdir(parents=True, exist_ok=True)
    log_path = logs / "launcher-server.log"
    command = [
        str(executable), "-B", str(server), "--host", "127.0.0.1",
        "--port", str(args.port), "--log-file", str(data_dir() / "server.log"),
    ]
    flags = 0
    if os.name == "nt":
        flags = getattr(subprocess, "CREATE_NO_WINDOW", 0) | getattr(subprocess, "CREATE_NEW_PROCESS_GROUP", 0)
    try:
        with log_path.open("ab") as log:
            process = subprocess.Popen(
                command, cwd=ROOT, stdin=subprocess.DEVNULL, stdout=log, stderr=subprocess.STDOUT,
                creationflags=flags, close_fds=True,
            )
    except OSError as error:
        fail(f"无法启动本机状态服务：{error}")
        return 1

    deadline = time.monotonic() + args.wait
    while time.monotonic() < deadline:
        if service_ready(args.port):
            if not args.no_browser:
                webbrowser.open(f"http://127.0.0.1:{args.port}/studio")
            return 0
        if process.poll() is not None:
            break
        time.sleep(0.25)
    detail = ""
    try:
        detail = log_path.read_text(encoding="utf-8", errors="replace")[-800:]
    except OSError:
        pass
    fail("本机状态服务未能启动。\n请查看日志：" + str(data_dir() / "server.log") + ("\n\n" + detail if detail else ""))
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
