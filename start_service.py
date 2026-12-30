"""One-click local status service launcher for the portable Windows package.

Starts server.py on loopback if nothing is listening yet, waits until it answers,
then opens the live studio page. Existing local settings and bound account
credentials in %LOCALAPPDATA%\\ai-state-dock are reused.
"""
from pathlib import Path
import argparse
from http.client import HTTPConnection, HTTPException
from hashlib import sha256
import json
import os
import subprocess
import sys
import time
import webbrowser


ROOT = Path(__file__).resolve().parent


HEALTH_PATH = "/studio/health"
API_VERSION = 1


def studio_page(root: Path) -> Path:
    name = "AI-2.5D-工作间.html"
    pages = (root / "output" / "companion-studio" / "room" / name,
             root / name, root / "output" / "room-25d" / name)
    return next((path for path in pages if path.is_file()), pages[0])


def service_identity(root: Path = ROOT) -> dict:
    # Compute once on startup. A process still running old code after an
    # in-place upgrade must keep identifying itself as the old build.
    digest = sha256()
    page = studio_page(root)
    for path in (root / "server.py", root / "start_service.py", root / "studio_display.py",
                 root / "usage.py", root / "usage_ledger.py", root / "local_ai.py",
                 root / "codex_app_server.py", *sorted((root / "state_sources").glob("*.py")),
                 root / "ui.html", page):
        digest.update(path.name.encode("utf-8") + b"\0")
        try:
            with path.open("rb") as stream:
                while chunk := stream.read(1024 * 1024):
                    digest.update(chunk)
        except FileNotFoundError:
            digest.update(b"<missing>")
    return {"product": "ai-state-dock", "api": API_VERSION,
            "build": digest.hexdigest(), "studio": page.is_file()}


def probe_service(port: int, expected: dict) -> str:
    connection = HTTPConnection("127.0.0.1", port, timeout=1.5)
    try:
        connection.request("GET", HEALTH_PATH)
        with connection.getresponse() as response:
            if response.status != 200:
                return "occupied"
            body = response.read(2049)
            if len(body) > 2048:
                return "occupied"
            value = json.loads(body)
            if not isinstance(value, dict) or value.get("product") != expected["product"]:
                return "occupied"
            return "ready" if value == expected else "outdated"
    except ConnectionRefusedError:
        return "free"
    except (HTTPException, OSError, ValueError, RecursionError):
        return "occupied"
    finally:
        connection.close()


def service_ready(port: int) -> bool:
    return probe_service(port, service_identity()) == "ready"


def data_dir() -> Path:
    return Path(os.environ.get("LOCALAPPDATA") or Path.home() / ".config") / "ai-state-dock"


def fail(message: str) -> None:
    if os.name == "nt":
        try:
            import ctypes
            ctypes.windll.user32.MessageBoxW(None, message, "ai-state-dock/ai桌宠2.5D", 0x10)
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

    if not 1 <= args.port <= 65535:
        parser.error("--port must be in the range 1..65535")
    expected = service_identity()
    if not expected["studio"] and not args.no_browser:
        fail("没有找到工作室页面。请完整解压便携包。源码版请先运行 python -B build.py。")
        return 1
    state = probe_service(args.port, expected)
    if state in ("outdated", "occupied"):
        who = "其他版本的栖光服务" if state == "outdated" else "旧版服务或其他程序"
        fail(f"端口 {args.port} 已被{who}占用。为避免打开错误的工作室，已取消启动。\n"
             "请退出占用端口的旧服务后重试。也可以在便携包目录指定空闲端口，例如\n"
             r".\python\python.exe -B start_service.py --port 8766" + "\n"
             "使用 Wi-Fi 实体屏时，设备和服务端口需要一致。")
        return 1
    if state == "ready":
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
        if probe_service(args.port, expected) == "ready":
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
