"""Validate the final downloadable names, checksums and portable package."""
import argparse
from pathlib import Path
import hashlib
import posixpath
import re
from zipfile import ZipFile


def check_voice_assets(archive):
    """Public builds support imported recordings but must never ship a voice bank."""
    for name in archive.namelist():
        if re.search(r"(?i)(?:^|/)(?:voice-packs/|assets/hello/|voice_profiles\.json$)|"
                     r"\.(?:mp3|wav|ogg|oga|opus|flac|aac|m4a|aiff?|wma|webm)$", name):
            raise ValueError(f"Unexpected audio asset: {name}")
        if name.lower().endswith((".html", ".htm", ".js", ".json", ".css")):
            page = archive.read(name)
            if b"data:audio/" in page.lower():
                raise ValueError(f"Embedded audio in {name}")
            if name == "AI-2.5D-工作间.html" and not (
                    b"const STUDIO_ORIGINAL = {};" in page and
                    b"const STUDIO_GREETINGS = STUDIO_ORIGINAL;" in page):
                raise ValueError("Expected an empty greeting bank in the public studio")
    print("PASS no bundled voice assets or embedded greetings")


def check_installation(archive, installed):
    """Compare every installed file with the ZIP, except Inno's own uninstaller."""
    actual = {p.relative_to(installed).as_posix() for p in installed.rglob("*") if p.is_file()}
    actual = {n for n in actual if not re.fullmatch(r"unins\d+[.](?:exe|dat|msg)", n, re.I)}
    mismatch = actual ^ set(archive.namelist())
    if mismatch:
        raise ValueError(f"Unexpected or missing installer files: {sorted(mismatch)}")
    for name in actual:
        with archive.open(name) as src, (installed / name).open("rb") as dest:
            if hashlib.file_digest(src, "sha256").digest() != hashlib.file_digest(dest, "sha256").digest():
                raise ValueError(f"Installed file differs from portable copy: {name}")
    print("PASS installed files match portable ZIP:", len(actual))


def verify(directory, installed=None):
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
                    "使用说明.md", "docs/文件说明.md", "PRIVACY.md", "THIRD_PARTY.md", "LICENSE", "server.py",
                    "studio_display.py", "start_service.py", "ui.html", "usage_ledger.py",
                    "python/python.exe", "python/pythonw.exe", "python/python312._pth",
                    fw + "usb_bridge.py", fw + "WIRING-AND-CAUTIONS.md",
                    "python/Lib/site-packages/serial/__init__.py",
                    "python/Lib/site-packages/websockets/__init__.py"}
        if required - names:
            raise ValueError(f"Missing package members: {sorted(required - names)}")
        if z.testzip() or len(names) != len(z.namelist()):
            raise ValueError("ZIP verification failed")
        check_voice_assets(z)
        if installed is not None:
            check_installation(z, installed)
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
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path, nargs="?", default=Path(__file__).resolve().parents[1] / "output")
    parser.add_argument("--installed", type=Path, help="Clean test installation to compare against the ZIP")
    args = parser.parse_args()
    verify(args.directory, args.installed)
