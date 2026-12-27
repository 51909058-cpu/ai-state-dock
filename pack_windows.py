"""Build the Windows ZIP (companion EXE + bundled one-click status service)."""
import argparse
import hashlib
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZIP_DEFLATED


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--without-runtime", action="store_true",
                        help="omit bundled Python and the status service (smaller offline-only ZIP)")
    args = parser.parse_args()
    root = Path(__file__).resolve().parent
    output = root / "output"
    studio = output / "companion-studio"
    room = studio / "room"
    sdk = output / "windows"
    runtime = ("Microsoft.Web.WebView2.Core.dll", "Microsoft.Web.WebView2.WinForms.dll",
               "WebView2Loader.dll", "WebView2-LICENSE.txt")
    if sys.platform != "win32" or not all((sdk / name).is_file() for name in runtime):
        raise SystemExit("Run desktop/build.ps1 on Windows x64 first.")
    if os.environ.get("AI_STATE_DOCK_CERT_THUMBPRINT"):
        subprocess.run([
            "powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File",
            str(root / "desktop" / "sign_artifacts.ps1"), "-Path",
            str(studio / "栖光实时陪伴.exe"),
        ], check=True)
    for script in ("build_preview.py", "build_live.py"):
        subprocess.run([sys.executable, "-B", script], cwd=room, check=True)
    runtime_dir = output / "runtime" / "python"
    if not args.without_runtime:
        if not (runtime_dir / "python.exe").is_file():
            subprocess.run([sys.executable, "-B", "prepare_runtime.py"], cwd=root, check=True)
        if not (runtime_dir / "python.exe").is_file():
            raise SystemExit("Bundled runtime is missing.")
    files: list[tuple[Path, str]] = []
    def add(path: Path, name: str | None = None):
        if path.is_file():
            files.append((path, name or path.name))
    def tree(directory: Path, prefix: str):
        if not directory.is_dir():
            return
        for path in sorted(directory.rglob("*")):
            if not path.is_file() or "__pycache__" in path.parts or path.suffix in (".pyc", ".pyo"):
                continue
            add(path, f"{prefix}/{path.relative_to(directory).as_posix()}")

    for name in ("栖光实时陪伴.exe", "住客性格与房间图鉴.html", *runtime):
        add(studio / name)
    add(room / "AI-2.5D-工作间.html")
    for name in (
        "LICENSE", "PRIVACY.md", "start_service.py", "启动状态台.cmd", "ui.html", "server.py",
        "usage.py", "usage_ledger.py", "local_ai.py", "codex_app_server.py", "studio_display.py",
    ):
        add(root / name)
    for name in ("studio.jpg", "residents.jpg"):
        add(root / "docs" / name, f"docs/{name}")
    add(root / "docs" / "adapters.md", "docs/adapters.md")
    tree(root / "mascots", "mascots")
    tree(root / "state_sources", "state_sources")
    tree(root / "integrations", "integrations")
    tree(output / "runtime" / "python", "python") if not args.without_runtime else None
    for relative in (
        "firmware/hwayeh-p4-smoke/LICENSE.waveshare.txt",
        "firmware/hwayeh-p4-smoke/STUDIO-CONTROLS.md",
        "firmware/hwayeh-p4-smoke/ASRPRO.csv",
        "output/companion-studio/room/assets/CROSSPET-LICENSE.md",
        "output/companion-studio/room/assets/apartments/ZysinESP-LICENSE.txt",
    ):
        add(root / relative, relative)
    archive = output / "栖光工作室-Windows-x64.zip"
    with TemporaryDirectory(dir=output) as temp:
        draft = Path(temp) / archive.name
        with ZipFile(draft, "w", compression=ZIP_DEFLATED, compresslevel=5) as z:
            for path, name in files:
                z.write(path, name)
            guide = (root / "使用说明.md").read_text(encoding="utf-8")
            z.writestr("使用说明.md", guide.replace("[项目首页](README.md#可选的本地连接)", "源码包中的 README.md"))
            notices = (root / "THIRD_PARTY.md").read_text(encoding="utf-8")
            z.writestr("THIRD_PARTY.md", notices.replace("output/companion-studio/WebView2-LICENSE.txt", "WebView2-LICENSE.txt"))
        with ZipFile(draft) as z:
            if len(z.namelist()) != len(set(z.namelist())) or z.testzip() is not None:
                raise RuntimeError("Package verification failed")
        draft.replace(archive)
    digest = hashlib.sha256(archive.read_bytes()).hexdigest()
    archive.with_suffix(".zip.sha256").write_text(f"{digest}  {archive.name}\n", encoding="utf-8")
    print(archive, digest)


if __name__ == "__main__":
    main()
