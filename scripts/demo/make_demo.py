#!/usr/bin/env python3
"""Generate docs/demo.gif from the standalone offline AI State Dock studio.

The GIF is captured from a simulated offline page only: no real status source,
local service, account or browser profile is used. Requires Node + the
repository's playwright-core dependency, an installed Edge/Chrome, and Pillow.
"""
from __future__ import annotations

import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[2]
CAPTURE = Path(__file__).resolve().with_name("capture.cjs")
DEFAULT_HTML = ROOT / "output" / "companion-studio" / "room" / "AI-2.5D-工作间.html"
DEFAULT_OUTPUT = ROOT / "docs" / "demo.gif"
# Crop at 1280x860: top navigation, studio frame, footer shelf and watermark.
# The layout is the 漫境工作台 bundled by build.py.
DEFAULT_CROP = (18, 16, 1262, 852)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--html", type=Path, default=DEFAULT_HTML,
                        help="离线单文件 HTML（默认仓库内构建产物；先运行 python -B build.py）")
    parser.add_argument("--out", type=Path, default=DEFAULT_OUTPUT, help="输出 GIF（默认 docs/demo.gif）")
    parser.add_argument("--width", type=int, default=900, help="GIF 宽度，默认 900（目标 720～960）")
    parser.add_argument("--fps", type=int, default=10, help="截图帧率 5～15，默认 10（推荐 8～12）")
    parser.add_argument("--colors", type=int, default=128, help="全局调色板颜色数 16～256，默认 128")
    parser.add_argument("--dither", choices=("none", "fs"), default="none",
                        help="none=不做抖动（更小），fs=Floyd–Steinberg（更细腻但更大）")
    parser.add_argument("--browser", type=Path, help="Edge/Chrome 可执行文件；缺省读取 CHROMIUM 或自动探测")
    parser.add_argument("--node", help="node 可执行文件；缺省读取 NODE 或 PATH")
    parser.add_argument("--frames-dir", type=Path, help="将中间 PNG 帧保存到此空目录（调试用，不要提交）")
    parser.add_argument("--crop", metavar="LEFT,TOP,RIGHT,BOTTOM",
                        help="1280x860 截图上的裁剪框；默认 %s" % (",".join(map(str, DEFAULT_CROP)),))
    return parser.parse_args()


def find_node(explicit: str | None) -> str:
    candidate = explicit or os.environ.get("NODE") or shutil.which("node") or shutil.which("node.exe")
    if not candidate:
        raise SystemExit("找不到 node：请安装 Node.js，或用 --node / 环境变量 NODE 指定可执行文件。")
    return candidate


def browser_candidates() -> list[Path]:
    candidates: list[Path] = []
    if sys.platform == "win32":
        for base in (os.environ.get("PROGRAMFILES(X86)"), os.environ.get("PROGRAMFILES"), os.environ.get("LOCALAPPDATA")):
            if base:
                candidates.extend([
                    Path(base) / "Microsoft" / "Edge" / "Application" / "msedge.exe",
                    Path(base) / "Google" / "Chrome" / "Application" / "chrome.exe",
                ])
    elif sys.platform == "darwin":
        candidates.extend([
            Path("/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"),
            Path("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"),
        ])
    else:
        for name in ("microsoft-edge", "microsoft-edge-stable", "google-chrome", "chromium", "chromium-browser"):
            found = shutil.which(name)
            if found:
                candidates.append(Path(found))
    return candidates


def find_browser(explicit: Path | None) -> Path:
    if explicit:
        if explicit.is_file():
            return explicit
        raise SystemExit(f"指定的浏览器不存在：{explicit}")
    env = os.environ.get("CHROMIUM")
    if env:
        path = Path(env)
        if path.is_file():
            return path
        raise SystemExit(f"CHROMIUM 指向的浏览器不存在：{path}")
    for candidate in browser_candidates():
        if candidate.is_file():
            return candidate
    raise SystemExit("找不到 Edge/Chrome：请用 --browser 或环境变量 CHROMIUM 指定可执行文件。")


def parse_crop(value: str | None) -> tuple[int, int, int, int]:
    if not value:
        return DEFAULT_CROP
    try:
        parts = tuple(int(part.strip()) for part in value.split(","))
    except ValueError as error:
        raise SystemExit("--crop 需要四个整数：LEFT,TOP,RIGHT,BOTTOM") from error
    if len(parts) != 4 or not (0 <= parts[0] < parts[2] and 0 <= parts[1] < parts[3]):
        raise SystemExit("--crop 需要满足 0 <= LEFT < RIGHT、0 <= TOP < BOTTOM。")
    return parts


def palette_sheet(images, width: int, height: int, colors: int):
    """Make one global palette from sample frames so the room doesn't flicker."""
    from PIL import Image

    count = len(images)
    picks = sorted(set(round(i * (count - 1) / max(1, min(count, 12) - 1)) for i in range(min(count, 12))))
    columns = 4
    rows = (len(picks) + columns - 1) // columns
    tile_w = max(120, width // 3)
    tile_h = max(80, round(height * tile_w / width))
    sheet = Image.new("RGB", (tile_w * columns, tile_h * rows), (18, 29, 43))
    for slot, index in enumerate(picks):
        tile = images[index].resize((tile_w, tile_h), Image.Resampling.LANCZOS)
        sheet.paste(tile, ((slot % columns) * tile_w, (slot // columns) * tile_h))
    return sheet.quantize(colors=colors, method=Image.Quantize.MEDIANCUT)


def encode_gif(frames_dir: Path, metadata: dict, out: Path, width: int, colors: int, dither: str, crop) -> None:
    from PIL import Image, ImageSequence
    try:
        from PIL import ImageChops  # noqa: F401  (imported by Pillow's GIF optimizer)
    except ImportError:
        pass

    viewport = metadata["viewport"]
    left, top, right, bottom = crop
    if not (0 <= left < right <= viewport["width"] and 0 <= top < bottom <= viewport["height"]):
        raise SystemExit(f"裁剪框 {crop} 超出了截图范围 {viewport}。")
    if not 16 <= colors <= 256:
        raise SystemExit("--colors 需要在 16～256 之间。")
    height = round((bottom - top) * width / (right - left))

    rgb_frames = []
    for name in metadata["frames"]:
        path = frames_dir / name
        if not path.is_file():
            raise SystemExit(f"缺少中间帧：{path}")
        with Image.open(path) as source:
            frame = source.convert("RGB").crop(crop).resize((width, height), Image.Resampling.LANCZOS)
        rgb_frames.append(frame)
    if not rgb_frames:
        raise SystemExit("没有可编码的帧。")

    palette = palette_sheet(rgb_frames, width, height, colors)
    dither_mode = Image.Dither.FLOYDSTEINBERG if dither == "fs" else Image.Dither.NONE
    pal_frames = [frame.quantize(palette=palette, dither=dither_mode) for frame in rgb_frames]
    step_ms = int(metadata["stepMs"])
    out.parent.mkdir(parents=True, exist_ok=True)
    temp_out = out.with_name(out.name + ".tmp")
    try:
        pal_frames[0].save(
            temp_out,
            format="GIF",
            save_all=True,
            append_images=pal_frames[1:],
            duration=step_ms,
            loop=0,
            optimize=True,
            disposal=1,
            comment="AI State Dock / 栖光工作室 — offline simulated demo; no live status data.",
        )
        # Verify what was actually written, then atomically replace the target.
        with Image.open(temp_out) as check:
            frame_count = getattr(check, "n_frames", 1)
            total_ms = 0
            loop = check.info.get("loop")
            size = check.size
            for frame in ImageSequence.Iterator(check):
                total_ms += int(frame.info.get("duration", step_ms) or step_ms)
        if frame_count != len(pal_frames):
            raise RuntimeError(f"GIF 帧数校验失败：写入 {frame_count}，预期 {len(pal_frames)}")
        if not (8000 <= total_ms <= 15000):
            raise RuntimeError(f"GIF 时长 {total_ms} ms 不在目标 8～15 秒范围内")
        if loop != 0:
            raise RuntimeError(f"GIF 没有设置为无限循环：loop={loop}")
        os.replace(temp_out, out)
    finally:
        if temp_out.exists():
            temp_out.unlink()
    size_bytes = out.stat().st_size
    print(f"GIF: {out}")
    print(f"  frames={frame_count} size={size[0]}x{size[1]} duration={total_ms / 1000:.2f}s loop={loop}")
    print(f"  bytes={size_bytes} ({size_bytes / 1024 / 1024:.2f} MiB) colors={colors} dither={dither}")
    if size_bytes > 4 * 1024 * 1024:
        print("  提示：超过 4 MiB；可降低 --width / --fps / --colors，或使用 --dither none。", file=sys.stderr)


def main() -> None:
    args = parse_args()
    try:
        import PIL  # noqa: F401
    except ImportError as error:
        raise SystemExit("缺少 Pillow：请运行 python -m pip install pillow（或 Pillow）。") from error

    html = args.html.resolve()
    if not html.is_file():
        raise SystemExit(f"找不到离线 HTML：{html}\n请先在仓库根目录运行 python -B build.py，或用 --html 指向离线单文件。")
    out = args.out.resolve()
    node = find_node(args.node)
    browser = find_browser(args.browser)
    crop = parse_crop(args.crop)
    if args.width < 320:
        raise SystemExit("--width 至少为 320。")
    if not 5 <= args.fps <= 15:
        raise SystemExit("--fps 需要在 5～15 之间（推荐 8～12）。")

    keep_dir = args.frames_dir.resolve() if args.frames_dir else None
    if keep_dir:
        keep_dir.mkdir(parents=True, exist_ok=True)
        if any(keep_dir.iterdir()):
            raise SystemExit(f"--frames-dir 必须是空目录（避免覆盖）：{keep_dir}")
        frames_dir = keep_dir
        cleanup = None
    else:
        cleanup = tempfile.TemporaryDirectory(prefix="qiguang-demo-")
        frames_dir = Path(cleanup.name)

    try:
        command = [
            node, str(CAPTURE),
            "--html", str(html),
            "--frames-dir", str(frames_dir),
            "--browser", str(browser),
            "--fps", str(args.fps),
        ]
        print("capture with:", browser)
        completed = subprocess.run(command, cwd=ROOT)
        if completed.returncode != 0:
            raise SystemExit(completed.returncode or 1)
        metadata = json.loads((frames_dir / "capture.json").read_text(encoding="utf-8"))
        if not 8.0 <= metadata["durationMs"] / 1000 <= 15.0:
            raise SystemExit(f"抓取时长 {metadata['durationMs']} ms 不在目标 8～15 秒范围内。")
        encode_gif(frames_dir, metadata, out, args.width, args.colors, args.dither, crop)
    finally:
        if cleanup is not None:
            cleanup.cleanup()
        elif keep_dir is not None:
            print(f"中间帧保留在：{keep_dir}（请勿提交）")


if __name__ == "__main__":
    main()
