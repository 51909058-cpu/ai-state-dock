"""Validate the final downloadable names, checksums and portable package."""
from pathlib import Path
import hashlib
import posixpath
import sys
import re
from zipfile import ZipFile


def verify(directory):
    for name in ("Qiguang-Setup-x64.exe", "Qiguang-Windows-x64.zip"):
        with (directory / name).open("rb") as stream:
            sha = hashlib.file_digest(stream, "sha256").hexdigest()
        if (directory / (name + ".sha256")).read_bytes() != f"{sha}  {name}\n".encode("ascii"):
            raise ValueError(f"Wrong filename, checksum, or line ending for {name}")
        print(sha, name)

    fw = "firmware/hwayeh-p4-smoke/"
    with ZipFile(directory / "Qiguang-Windows-x64.zip") as z:
        names = set(z.namelist())
        required = {"栖光实时陪伴.exe", "启动状态台.cmd", "AI-2.5D-工作间.html",
                    "使用说明.md", "PRIVACY.md", "THIRD_PARTY.md", "LICENSE", "server.py",
                    "studio_display.py", "start_service.py", "ui.html", "usage_ledger.py",
                    "python/python.exe", "python/pythonw.exe", "python/python312._pth",
                    fw + "usb_bridge.py", fw + "WIRING-AND-CAUTIONS.md",
                    "python/Lib/site-packages/serial/__init__.py",
                    "python/Lib/site-packages/websockets/__init__.py"}
        if required - names:
            raise ValueError(f"Missing package members: {sorted(required - names)}")
        if z.testzip() or len(names) != len(z.namelist()):
            raise ValueError("ZIP verification failed")
        for file in names:
            if file.startswith("python/") or not file.endswith(".md"):
                continue
            for url in re.findall(r'\]\(([^)\n]+)\)', z.read(file).decode("utf-8")):
                path = url.partition("#")[0]
                if not path or ":" in path:
                    continue
                target = posixpath.normpath(posixpath.join(posixpath.dirname(file), path))
                if target not in names and not any(n.startswith(target + "/") for n in names):
                    raise ValueError(f"Missing target in {file}: {url}")
        print("PASS ZIP and Markdown targets:", len(names), "entries")


if __name__ == "__main__":
    verify(Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / "output")
