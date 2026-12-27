"""Prepare the bundled Windows runtime for the one-click local status service.

Downloads the official Python embeddable package (cached under output/cache),
verifies its SHA-256, then installs the two runtime dependencies beside it into
output/runtime/python. Nothing is installed into the developer's Python.
"""
from pathlib import Path
import hashlib
import shutil
import subprocess
import sys
import tarfile
import urllib.request
import zipfile


ROOT = Path(__file__).resolve().parent
OUTPUT = ROOT / "output"
CACHE = OUTPUT / "cache"
RUNTIME = OUTPUT / "runtime" / "python"
VERSION = "3.12.10"
URL = f"https://www.python.org/ftp/python/{VERSION}/python-{VERSION}-embed-amd64.zip"
SHA256 = "4acbed6dd1c744b0376e3b1cf57ce906f9dc9e95e68824584c8099a63025a3c3"


def download() -> Path:
    CACHE.mkdir(parents=True, exist_ok=True)
    archive = CACHE / f"python-{VERSION}-embed-amd64.zip"
    if not archive.is_file():
        print(f"Downloading {URL}")
        with urllib.request.urlopen(URL, timeout=120) as response, archive.open("wb") as target:
            shutil.copyfileobj(response, target)
    digest = hashlib.sha256(archive.read_bytes()).hexdigest()
    if digest.lower() != SHA256:
        archive.unlink(missing_ok=True)
        raise SystemExit(f"Python runtime SHA-256 mismatch: {digest}")
    return archive


def main() -> None:
    if sys.platform != "win32":
        raise SystemExit("The bundled Windows runtime can only be prepared on Windows.")
    archive = download()
    if RUNTIME.exists():
        shutil.rmtree(RUNTIME)
    RUNTIME.mkdir(parents=True)
    with zipfile.ZipFile(archive) as bundle:
        bundle.extractall(RUNTIME)
    pth = next(RUNTIME.glob("python*._pth"))
    lines = [line.strip() for line in pth.read_text(encoding="utf-8").splitlines()]
    # ".." is the portable package root (python/ sits beside server.py). The
    # longer relative entry keeps the developer build under output/runtime usable
    # for a smoke test before packaging.
    for entry in ("python312.zip", ".", r"Lib\site-packages", "..", r"..\..\.."):
        if entry not in lines:
            lines.append(entry)
    pth.write_text("\n".join(lines) + "\n", encoding="utf-8")
    site_packages = RUNTIME / "Lib" / "site-packages"
    site_packages.mkdir(parents=True, exist_ok=True)
    subprocess.run([
        sys.executable, "-m", "pip", "install", "--disable-pip-version-check",
        "--no-compile", "--only-binary=:all:", "--target", str(site_packages),
        "websockets>=14,<18", "pyserial>=3.5,<4",
    ], check=True)
    # The pyserial wheel ships metadata without its BSD licence text. Fetch the
    # matching source distribution once and keep the licence beside the package.
    dist = next(site_packages.glob("pyserial-*.dist-info"), None)
    if dist is not None and not (dist / "LICENSE.txt").is_file():
        cache_sdist = CACHE / "pyserial-sdist"
        cache_sdist.mkdir(parents=True, exist_ok=True)
        subprocess.run([
            sys.executable, "-m", "pip", "download", "--disable-pip-version-check",
            "--no-deps", "--no-binary=:all:", "pyserial==3.5", "-d", str(cache_sdist),
        ], check=True)
        archive = next(cache_sdist.glob("pyserial-3.5.tar.gz"))
        with tarfile.open(archive) as source:
            member = next((item for item in source.getmembers()
                           if item.name.endswith("/LICENSE.txt")), None)
            if member is not None:
                (dist / "LICENSE.txt").write_bytes(source.extractfile(member).read())
    python = RUNTIME / "python.exe"
    subprocess.run([str(python), "-B", "-c",
                    "import websockets, serial; print('runtime OK', websockets.__version__, serial.__version__)"],
                   check=True)
    print(RUNTIME)


if __name__ == "__main__":
    main()
