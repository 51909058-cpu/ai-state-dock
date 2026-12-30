# Qiguang Studio · AI State Dock

[![License: code MIT](https://img.shields.io/badge/code-MIT-blue.svg)](LICENSE)
[![Platform: Windows](https://img.shields.io/badge/platform-Windows%2010%2F11-0078D6)](README.md)
[![Python 3.11+](https://img.shields.io/badge/Python-3.11%2B-3776AB)](README.md)
[![Hardware: ESP32-P4](https://img.shields.io/badge/hardware-ESP32--P4-E7352C)](firmware/hwayeh-p4-smoke/WIRING-AND-CAUTIONS.md)
[![GitHub stars](https://img.shields.io/github/stars/51909058-cpu/ai-state-dock?style=social)](https://github.com/51909058-cpu/ai-state-dock/stargazers)

**Three agents are coding. One needs your input. Can you spot which one?**

AI State Dock brings Codex, Claude Code, Gemini CLI and other local tools into a shared 2.5D room on Windows. Up to four residents work at their desks, signal when they need a reply and take breaks together. Cast the room to an ESP32-P4 touchscreen over Wi-Fi and send touch input back to your PC.

**[Try the browser demo](https://51909058-cpu.github.io/ai-state-dock/?lang=en#waiting)** · [10s touchscreen clip](https://51909058-cpu.github.io/ai-state-dock/?lang=en#hardware) · [Windows installer](https://github.com/51909058-cpu/ai-state-dock/releases/latest/download/Qiguang-Setup-x64.exe) · [Portable ZIP](https://github.com/51909058-cpu/ai-state-dock/releases/latest/download/Qiguang-Windows-x64.zip) · [Checksums](https://github.com/51909058-cpu/ai-state-dock/releases/latest) · [File guide (中文)](docs/文件说明.md) · [中文](README.md)

[![Four simulated residents in the airship room. Click to find the one waiting for input.](showcase/media/waiting.jpg)](https://51909058-cpu.github.io/ai-state-dock/?lang=en#waiting)

Tap the resident waiting for a reply, visit [Kimi’s observatory](https://51909058-cpu.github.io/ai-state-dock/?lang=en#home-kimi) or step into [Claude’s bookbindery](https://51909058-cpu.github.io/ai-state-dock/?lang=en#home-claude). Five scenes and ten private rooms use simulated events. No login, hardware or API key is required. The full room (~51 MB) loads when you choose **Try this scene** or [open Together](https://51909058-cpu.github.io/ai-state-dock/studio.html?lang=en#together).

In the [early prototype clip](https://51909058-cpu.github.io/ai-state-dock/media/prototype.mp4), watch the top-left label switch from GPT to DeepSeek when the screen is tapped.

If this helps you keep track of your agents, **star the repository** to save it. [Tell us which tool you use](https://github.com/51909058-cpu/ai-state-dock/issues).

[Chinese manual](使用说明.md) · [Privacy](PRIVACY.md) · [Contributing](CONTRIBUTING.md) · [Build the demo](showcase/README.md)

## Tide handheld

![The Tide handheld with DeepSeek at home](docs/studio.jpg)

Choose up to four residents in **Status** and press **Enter**. Scroll or swipe the portrait dial to change rooms in solo mode or select a companion in shared rooms. Press **P** to photograph the room. The album keeps the last 12 shots in memory until the page reloads. Save a PNG or add up to 30 clean photos to your local collection. Choose **Together** for daily activities, the shared journal and games.

## Why this project?

- **Local agent status.** Built-in sources include Codex, DeepSeek Harness, Coopanion, Antigravity, **Claude Code**, **Gemini CLI**, and a generic hooks bridge. Status expires or disconnects are never presented as “done”.
- **Room interactions.** 32 Easter-egg scenes, 18 script groups, 11 prop owners, 42 seats across 12 rooms, up to four residents, outfits, affection, rock-paper-scissors, and head-top status cues.
- **Local-first and private by design.** Works offline for the room and demo; the local status service keeps state and usage data on your own PC. No model hidden reasoning is read or displayed.
- **Physical screen casting.** The repository includes ESP-IDF 5.5.3 firmware for ESP32-P4 + Waveshare DSI touchscreens, a non-personal USB-mode prebuilt image, wiring/safety notes, and a Wi-Fi display key pairing flow.
- **Windows downloads.** Windows portable runtime with a one-click local status service, optional Inno Setup installer, SHA-256 checksums, GitHub Actions CI, and a no-account offline demo.
- **English UI + Chinese docs.** Interface controls and status labels switch between English and Chinese. Story lines remain in Chinese. No voice clips are bundled. Import your own greetings under **Settings → Sound**.

<details>
<summary>Watch the simulated desktop demo and see the touchscreen prototype</summary>

![Offline interaction demo](docs/demo.gif)

[![Early prototype showing the board and touchscreen. Click to watch the clip.](showcase/media/prototype.jpg)](https://51909058-cpu.github.io/ai-state-dock/?lang=en#hardware)

</details>

## Build the offline room

Use Python 3.11+ and the standard library to build the offline room. The packaged Windows app includes its own runtime.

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

To try a real alert after the simulated web demo, start with one tool.

1. Extract the full Windows portable ZIP and run `启动状态台.cmd` to open the [local studio](http://127.0.0.1:8765/studio).
2. For Claude Code, merge the [hook example](docs/adapters.md#claude-code-hooks-配置示例) into your existing settings. Replace the sample folder with the extracted folder. The ZIP includes Python. For a specific Codex conversation, stop the previous status service, set `AI_STATE_CODEX_THREAD_ID` locally before starting it again and keep the ID private.
3. Start a small task so the tool reports a state. Open **Status**. Click **Connect local AI** if shown. If it says **Disconnect**, leave it connected. Expand **Residents** if collapsed. A numbered tool is already selected. Choose your tool, click **Confirm residents** and return to **Studio**. Check for a bubble when the tool requests permission. Respond in the original tool.

Process detection alone cannot signal a pending request. For Claude Code, check that `%LOCALAPPDATA%\ai-state-dock\agent-events\claude.json` updates during the task. Typed idle and sign-in notifications no longer trigger a waiting alert.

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

[Watch the 10-second prototype clip](https://51909058-cpu.github.io/ai-state-dock/media/prototype.mp4). The setup in the video uses a **HWAYEH ESP32-P4-WIFI6** board and a separate [Waveshare 4.3-DSI-TOUCH-A](https://docs.waveshare.com/4.3-DSI-TOUCH-A). Watch the top-left label change as the user taps DeepSeek. Windows renders the room. The P4 displays the frames and sends touch input back to the PC.

The footage shows an early build. The current prebuilt USB image targets ESP32-P4 rev1 with 16 MB of flash and the 4.3-inch DSI panel. Check the board revision and wiring first. In the [firmware directory](firmware/hwayeh-p4-smoke/prebuilt/usb-studio-rev1/README.md), `.\flash.ps1 -CheckOnly` verifies the three image checksums without opening the serial port. Follow the flashing and USB bridge instructions there for a matching board.

- [Wiring, power and MCU safety guide](firmware/hwayeh-p4-smoke/WIRING-AND-CAUTIONS.md) — read this before powering the board. The P4 IO is 3.3V; the display takes a separate 5V/GND supply and must share ground with the core board.
- [Prebuilt USB-mode firmware](firmware/hwayeh-p4-smoke/prebuilt/usb-studio-rev1/README.md) — includes `bootloader.bin`, `partition-table.bin`, `hwayeh_p4_smoke.bin`, a flashing script, SHA-256 checksums, and third-party notices. It contains **no personal Wi-Fi credentials**.
- Wi-Fi casting requires building locally with your own 2.4 GHz SSID, password, PC LAN URL, and the 24-character pairing key from the studio page. Never commit `sdkconfig.rev1-studio`, backups, or device configuration.

The display entry point is in the browser studio: open `http://127.0.0.1:8765/studio`, connect live status, switch to **Panel**, and press **Cast to device**. In the offline HTML or desktop window, expand **Casting help** to open the local casting page. The P4 gets only the 800 × 480 room. The coastal background, dial and album stay on the computer.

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

Open the [demo](https://51909058-cpu.github.io/ai-state-dock/?lang=en), choose a scene and select **Copy scene link** to share it. Links include only a language and a scene name. Keep private paths, account information and conversations out of public bug reports.
