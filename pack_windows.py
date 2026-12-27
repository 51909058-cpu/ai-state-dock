"""Build a minimal Windows ZIP from an explicit list of distributable files."""
import hashlib
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZIP_DEFLATED


def main():
    root = Path(__file__).resolve().parent
    output = root / "output"
    studio = output / "companion-studio"
    room = studio / "room"
    sdk = output / "windows"
    runtime = ("Microsoft.Web.WebView2.Core.dll", "Microsoft.Web.WebView2.WinForms.dll",
               "WebView2Loader.dll", "WebView2-LICENSE.txt")
    if sys.platform != "win32" or not all((sdk / name).is_file() for name in runtime):
        raise SystemExit("Run desktop/build.ps1 on Windows x64 first.")
    for script in ("build_preview.py", "build_live.py"):
        subprocess.run([sys.executable, "-B", script], cwd=room, check=True)
    files = [
        studio / "栖光实时陪伴.exe", room / "AI-2.5D-工作间.html", studio / "住客性格与房间图鉴.html",
        *(studio / name for name in runtime),
        root / "LICENSE", root / "PRIVACY.md",
        root / "docs/studio.jpg", root / "docs/residents.jpg",
        root / "mascots/NOTICE.md", root / "mascots/LICENSE",
        root / "firmware/hwayeh-p4-smoke/LICENSE.waveshare.txt",
        root / "firmware/hwayeh-p4-smoke/STUDIO-CONTROLS.md",
        root / "firmware/hwayeh-p4-smoke/ASRPRO.csv",
        room / "assets/CROSSPET-LICENSE.md", room / "assets/apartments/ZysinESP-LICENSE.txt",
    ]
    archive = output / "栖光工作室-Windows-x64.zip"
    with TemporaryDirectory(dir=output) as temp:
        draft = Path(temp) / archive.name
        with ZipFile(draft, "w", compression=ZIP_DEFLATED, compresslevel=5) as z:
            for path in files:
                name = path.name if path.parent in (studio, room) else path.relative_to(root).as_posix()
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
