# Qiguang Studio · AI State Dock

[Windows installer](https://github.com/51909058-cpu/ai-state-dock/releases/latest/download/Qiguang-Setup-x64.exe) · [Portable ZIP](https://github.com/51909058-cpu/ai-state-dock/releases/latest/download/Qiguang-Windows-x64.zip) · [Releases and checksums](https://github.com/51909058-cpu/ai-state-dock/releases/latest)

[![License: code MIT](https://img.shields.io/badge/code-MIT-blue.svg)](LICENSE)
[![Platform: Windows](https://img.shields.io/badge/platform-Windows%2010%2F11-0078D6)](README.md)
[![Python 3.11+](https://img.shields.io/badge/Python-3.11%2B-3776AB)](README.md)
[![Hardware: ESP32-P4](https://img.shields.io/badge/hardware-ESP32--P4-E7352C)](firmware/hwayeh-p4-smoke/WIRING-AND-CAUTIONS.md)
[![GitHub stars](https://img.shields.io/github/stars/51909058-cpu/ai-state-dock?style=social)](https://github.com/51909058-cpu/ai-state-dock/stargazers)

**A local-first, hand-drawn 2.5D AI companion and workroom for Windows.**

AI coding agents have status, but usually no life. AI State Dock turns local agent activity into animated residents who work at desks, take tea breaks, sit on the sofa, play rock-paper-scissors, and react when a task finishes — all inside a hand-drawn workroom. Up to four residents can live together; an optional **ESP32-P4 touchscreen** mirrors the room over Wi-Fi and sends touches and buttons back.

[中文 README](README.md) · [Chinese manual](使用说明.md) · [Privacy](PRIVACY.md) · [Contributing](CONTRIBUTING.md)

![DeepSeek solo workroom](docs/studio.jpg)

![Offline interaction demo](docs/demo.gif)

## Why this project?

- **Real local AI status, not a random fake widget.** Built-in sources include Codex, DeepSeek Harness, Coopanion, Antigravity, **Claude Code**, **Gemini CLI**, and a generic hooks bridge. Status expires or disconnects are never presented as “done”.
- **A hand-drawn 2.5D world with real content.** 32 Easter-egg scenes, 18 script groups, 11 prop owners, 42 seats across 12 rooms, up to four residents, outfits, affection, rock-paper-scissors, and head-top status cues.
- **Local-first and private by design.** Works offline for the room and demo; the local status service keeps state and usage data on your own PC. No model hidden reasoning is read or displayed.
- **Physical screen casting.** The repository includes ESP-IDF 5.5.3 firmware for ESP32-P4 + Waveshare DSI touchscreens, a non-personal USB-mode prebuilt image, wiring/safety notes, and a Wi-Fi display key pairing flow.
- **Actually packaged.** Windows portable runtime with a one-click local status service, optional Inno Setup installer, SHA-256 checksums, GitHub Actions CI, and a no-account offline demo.
- **English UI + Chinese docs.** Interface controls and status labels switch between English and Chinese; story lines and character voices remain in their original language.

## Try it in 30 seconds

Requirements: Windows 10/11, Python 3.11+ (standard library only for the offline build), or use the portable package.

```powershell
# From the repository root
python -B build.py --studio
```

This opens the daily workroom. For the offline Easter-egg playroom:

```powershell
python -B build.py --lab
```

Only build files:

```powershell
python -B build.py
```

No API key, account, external display, or network service is needed for the offline room and demo. See [使用说明.md](使用说明.md) for the illustrated Chinese guide and [README.md](README.md) for the complete feature list.

## AI status sources

| Source | How it works |
| --- | --- |
| Codex | Local Codex app/CLI protocol and local quota records |
| DeepSeek Harness (`dsh`) | Local lifecycle events or an existing bridge |
| Coopanion | Local desktop pet status API |
| Antigravity | Local conversation database, read-only |
| Claude Code (`claude`) | Hook events first; otherwise a read-only activity heuristic from recent session files |
| Gemini CLI (`gemini`) | Hook events first; otherwise session file update-time heuristic |
| Hooks (`hooks`) | Generic state bridge written by `integrations/report_agent.py` |

Claude/Gemini heuristics can lag or misclassify; hooks are preferred. Setup, examples, and limitations are documented in [docs/adapters.md](docs/adapters.md). A local usage ledger can show today's tokens, cost, context usage, quotas, and warnings in the dashboard. Use an anonymous alias for account labels. Default MCP snapshots omit this ledger.

A running local status service is optional. With the Windows portable package, double-click `启动状态台.cmd`; it starts the bundled local service and opens the browser. Source users can run:

```powershell
python -m pip install -r requirements.txt
python server.py --host 127.0.0.1 --port 8765
```

The launcher checks for a matching version before it reuses a local service. For Wi-Fi casting use a trusted LAN and explicitly enable LAN access as described in [the wiring guide](firmware/hwayeh-p4-smoke/WIRING-AND-CAUTIONS.md).

Then open `http://127.0.0.1:8765/` for the dashboard or `http://127.0.0.1:8765/studio` for the live workroom. Keep the service on loopback unless you intentionally need LAN casting.

## ESP32-P4 display

- [Wiring, power and MCU safety guide](firmware/hwayeh-p4-smoke/WIRING-AND-CAUTIONS.md) — read this before powering the board. The P4 IO is 3.3V; the display takes a separate 5V/GND supply and must share ground with the core board.
- [Prebuilt USB-mode firmware](firmware/hwayeh-p4-smoke/prebuilt/usb-studio-rev1/README.md) — includes `bootloader.bin`, `partition-table.bin`, `hwayeh_p4_smoke.bin`, a flashing script, SHA-256 checksums, and third-party notices. It contains **no personal Wi-Fi credentials**.
- Wi-Fi casting requires building locally with your own 2.4 GHz SSID, password, PC LAN URL, and the 24-character pairing key from the studio page. Never commit `sdkconfig.rev1-studio`, backups, or device configuration.

The display entry point is in the browser studio: open `http://127.0.0.1:8765/studio`, connect live status, switch to **Panel**, and press **Cast to device**. Offline HTML and the embedded EXE page explain that casting needs the local HTTP studio and provide a button to open it.

## Development

Studio sources live in `output/companion-studio/room/`. Tests use Node.js and Playwright; set `CHROMIUM` to a local Edge/Chrome executable.

```powershell
python -B build.py
npm install
$env:CHROMIUM = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
npm test
python -B build.py --panel
npm run test:panel
```

Additional offline checks:

- `python -B lab/check_agent_sources.py`
- `python -B lab/check_interfaces.py`
- `node output/companion-studio/tests/studio-ux.cjs output/companion-studio/room/AI-2.5D-工作间.html`

Windows packaging:

```powershell
.\desktop\build.ps1
python -B pack_windows.py
.\desktop\build_installer.ps1 -SkipPack
```

See [README.md](README.md) for complete build details, runtime preparation, installer/signing hooks, and test notes.

## License and credits

Original code is **MIT** licensed. Some character artwork, designs, and derivative illustrations are provided under **CC BY-NC-SA 4.0** (attribution, non-commercial, share-alike); other third-party assets retain their own licenses. The repository is not a single-license package and cannot be used commercially as a whole without checking every asset. See [THIRD_PARTY.md](THIRD_PARTY.md) and [mascots/NOTICE.md](mascots/NOTICE.md). This is an unofficial fan project, not affiliated with or endorsed by any mentioned brand.

## Keywords

AI desktop pet · AI companion · AI coding agent status · agent monitor · 2.5D workroom · hand-drawn desktop pet · local-first · Windows desktop app · Codex · Claude Code · Gemini CLI · DeepSeek Harness · Coopanion · Antigravity · MCP · usage ledger · token monitor · ESP32-P4 · ESP-IDF · Waveshare DSI touchscreen · Wi-Fi display casting · embedded display · Python · offline demo

## Support

If this project makes your AI workday a little more alive, please **⭐ Star** the repository and share it with people interested in AI coding tools, desktop pets, or ESP32-P4 displays. Stars help more developers discover the project. Issues with your setup and AI tools are welcome.
