"""Build the Windows ZIP (companion EXE + bundled one-click status service)."""
import argparse
import hashlib
import os
from pathlib import Path
import posixpath
import re
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZIP_DEFLATED
import prepare_runtime


ARCHIVE_NAME = "Qiguang-Windows-x64.zip"
FIRMWARE = "firmware/hwayeh-p4-smoke"


def build_companion(root: Path) -> None:
    studio = root / "output/companion-studio"
    # Stage a clean page without overwriting the user's personalized desktop copy.
    subprocess.run([sys.executable, "-B", "build_preview.py", "--release-dir", str(root / "output/windows")],
                   cwd=studio / "room", check=True)
    subprocess.run([sys.executable, "-B", "build_live.py"], cwd=studio / "room", check=True)
    # build_live.py overwrites the executable. Sign only its final bytes.
    if os.environ.get("AI_STATE_DOCK_CERT_THUMBPRINT"):
        subprocess.run([
            "powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File",
            str(root / "desktop" / "sign_artifacts.ps1"), "-Path",
            str(studio / "栖光实时陪伴.exe"),
        ], check=True)


def bundled_markdown(root: Path, name: str, members: set[str]) -> str:
    """Keep package links local. Refer source-only material to the release commit."""
    text = (root / name).read_text(encoding="utf-8")
    ref = os.getenv("GITHUB_SHA") or "main"
    project = os.getenv("GITHUB_REPOSITORY") or "51909058-cpu/ai-state-dock"

    def link(match):
        url = match[1]
        path, sep, anchor = url.partition("#")
        if not path or ":" in path or path.startswith("/"):
            return match[0]
        target = posixpath.normpath(posixpath.join(posixpath.dirname(name), path))
        if target == "output/companion-studio/WebView2-LICENSE.txt":
            return "](WebView2-LICENSE.txt)"
        if target in members or any(entry.startswith(target + "/") for entry in members):
            return match[0]
        if target.startswith("../") or not (root / target).exists():
            raise ValueError(f"Missing document target in {name}: {target}")
        kind = "tree" if (root / target).is_dir() else "blob"
        return f"](https://github.com/{project}/{kind}/{ref}/{target}{sep}{anchor})"

    return re.sub(r"\]\(([^)\n]+)\)", link, text)


def write_checksum(archive: Path) -> None:
    with archive.open("rb") as source:
        digest = hashlib.file_digest(source, "sha256").hexdigest()
    # Bytes retain LF on Windows, which also works with sha256sum -c.
    archive.with_suffix(archive.suffix + ".sha256").write_bytes(f"{digest}  {archive.name}\n".encode("ascii"))
    print(archive, digest)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--without-runtime", action="store_true",
                        help="omit bundled Python (service scripts require a separate Python installation)")
    args = parser.parse_args()
    root = Path(__file__).resolve().parent
    output = root / "output"
    studio = output / "companion-studio"
    sdk = output / "windows"
    runtime = ("Microsoft.Web.WebView2.Core.dll", "Microsoft.Web.WebView2.WinForms.dll",
               "WebView2Loader.dll", "WebView2-LICENSE.txt")
    if sys.platform != "win32" or not all((sdk / name).is_file() for name in runtime):
        raise SystemExit("Run desktop/build.ps1 on Windows x64 first.")
    build_companion(root)
    runtime_dir = output / "runtime" / "python"
    if not args.without_runtime:
        try:
            prepare_runtime.verify_runtime(runtime_dir)
        except (OSError, subprocess.CalledProcessError):
            print("Bundled runtime missing or outdated. Rebuilding it.")
            subprocess.run([sys.executable, "-B", "prepare_runtime.py"], cwd=root, check=True)
            prepare_runtime.verify_runtime(runtime_dir)
    files: list[tuple[Path, str]] = []
    def add(path: Path, name: str | None = None):
        if not path.is_file():
            raise FileNotFoundError(path)
        files.append((path, name or path.name))
    def tree(directory: Path, prefix: str, suffixes=()):
        if not directory.is_dir():
            raise FileNotFoundError(directory)
        for path in sorted(directory.rglob("*")):
            if not path.is_file() or "__pycache__" in path.parts or path.suffix in (".pyc", ".pyo"):
                continue
            relative = path.relative_to(directory)
            if any(part.startswith(".") for part in relative.parts):
                continue
            if suffixes and path.suffix not in suffixes and path.name != "LICENSE":
                continue
            # pip-generated commands embed the build machine's interpreter path.
            if relative.parts[:3] in (("Lib", "site-packages", "bin"), ("Lib", "site-packages", "Scripts")):
                continue
            add(path, f"{prefix}/{relative.as_posix()}")

    for name in ("栖光实时陪伴.exe", "住客性格与房间图鉴.html", *runtime):
        add(studio / name)
    add(sdk / "AI-2.5D-工作间.html")
    for name in (
        "使用说明.md", "THIRD_PARTY.md", "LICENSE", "PRIVACY.md", "start_service.py", "启动状态台.cmd", "ui.html", "server.py",
        "usage.py", "usage_ledger.py", "local_ai.py", "codex_app_server.py", "studio_display.py",
    ):
        add(root / name)
    for name in ("studio.jpg", "residents.jpg"):
        add(root / "docs" / name, f"docs/{name}")
    for name in ("adapters.md", "文件说明.md"):
        add(root / "docs" / name, f"docs/{name}")
    tree(root / "mascots", "mascots", (".webp", ".md"))
    tree(root / "state_sources", "state_sources", (".py",))
    tree(root / "integrations", "integrations", (".mjs", ".ps1", ".py"))
    if not args.without_runtime:
        tree(runtime_dir, "python")
    for relative in (
        f"{FIRMWARE}/LICENSE.waveshare.txt",
        f"{FIRMWARE}/STUDIO-CONTROLS.md",
        f"{FIRMWARE}/WIRING-AND-CAUTIONS.md",
        f"{FIRMWARE}/ASRPRO.csv",
        f"{FIRMWARE}/usb_bridge.py",
        "output/companion-studio/room/guide.json",
        "output/companion-studio/room/assets/CROSSPET-LICENSE.md",
        "output/companion-studio/room/assets/apartments/ZysinESP-LICENSE.txt",
    ):
        add(root / relative, relative)
    members = {name for _, name in files}
    archive = output / ARCHIVE_NAME
    with TemporaryDirectory(dir=output) as temp:
        draft = Path(temp) / archive.name
        with ZipFile(draft, "w", compression=ZIP_DEFLATED, compresslevel=5) as z:
            for path, name in files:
                if name.endswith(".md") and not name.startswith("python/"):
                    z.writestr(name, bundled_markdown(root, name, members))
                elif name == "python/python312._pth":
                    z.writestr(name, prepare_runtime.PYTHON_PATH)
                else:
                    z.write(path, name)
        with ZipFile(draft) as z:
            if len(z.namelist()) != len(members) or set(z.namelist()) != members or z.testzip() is not None:
                raise RuntimeError("Package verification failed")
        draft.replace(archive)
    write_checksum(archive)


if __name__ == "__main__":
    main()
