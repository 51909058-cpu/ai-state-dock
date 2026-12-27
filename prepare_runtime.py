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
REQUIREMENTS = ROOT / "requirements.txt"
PYTHON_PATH = "python312.zip\n.\nLib\\site-packages\n..\n"


def verify_runtime(runtime: Path) -> None:
    """Check fresh and cached runtimes without launching the service or opening a port."""
    for name in ("python.exe", "pythonw.exe", "python312._pth", "python312.zip", "LICENSE.txt"):
        if not (runtime / name).is_file():
            raise FileNotFoundError(runtime / name)
    pins = dict(line.strip().split("==") for line in REQUIREMENTS.read_text(encoding="utf-8").splitlines()
                if line.strip() and not line.lstrip().startswith("#"))
    packages = runtime / "Lib/site-packages"
    for path in (packages / f"websockets-{pins['websockets']}.dist-info/licenses/LICENSE",
                 packages / f"pyserial-{pins['pyserial']}.dist-info/LICENSE.txt"):
        if not path.is_file() or not path.stat().st_size:
            raise FileNotFoundError(path)
    probe = """
from pathlib import Path
import sys, platform, serial, websockets
from websockets.asyncio.client import connect
from websockets.server import ServerProtocol
expected = tuple(sys.argv[1:])
actual = (platform.python_version(), websockets.__version__, serial.__version__)
if actual != expected or sys.maxsize <= 2**32:
    raise SystemExit(f'Wrong runtime versions: {actual}, expected {expected} on x64')
packages = Path(sys.executable).parent / 'Lib/site-packages'
if not all(Path(module.__file__).is_relative_to(packages) for module in (websockets, serial)):
    raise SystemExit('Runtime packages must be bundled, not installed on the host.')
print('Bundled Python, websockets, pyserial OK:', *actual)
"""
    subprocess.run([str(runtime / "python.exe"), "-B", "-I", "-c", probe,
                    VERSION, pins["websockets"], pins["pyserial"]], cwd=runtime, check=True)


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
    # ".." is the application root after packaging. Don't import from its ancestors.
    (RUNTIME / "python312._pth").write_text(PYTHON_PATH, encoding="ascii")
    site_packages = RUNTIME / "Lib" / "site-packages"
    site_packages.mkdir(parents=True, exist_ok=True)
    subprocess.run([
        sys.executable, "-m", "pip", "install", "--disable-pip-version-check",
        "--no-compile", "--only-binary=:all:", "--target", str(site_packages),
        "--python-version", "3.12", "--platform", "win_amd64", "--implementation", "cp",
        "--abi", "cp312", "-r", str(REQUIREMENTS),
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
    verify_runtime(RUNTIME)
    print(RUNTIME)


if __name__ == "__main__":
    main()
