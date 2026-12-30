# ai-state-dock/ai桌宠2.5D v0.9

![License: code MIT](https://img.shields.io/badge/code-MIT-blue.svg)
![Platform: Windows](https://img.shields.io/badge/platform-Windows%2010%2F11-0078D6)
![Python 3.11+](https://img.shields.io/badge/Python-3.11%2B-3776AB)
![Hardware: ESP32-P4](https://img.shields.io/badge/hardware-ESP32--P4-E7352C)
![GitHub stars](https://img.shields.io/github/stars/51909058-cpu/ai-state-dock?style=social)

**三个 AI 在写代码，一个在等你确认。你能一眼找到它吗？**

这款桌宠把 Codex、Claude Code、Gemini CLI 等工具的本机状态放进同一间 2.5D 小屋。最多四位住客一起工作，等你回复时会亮起气泡，空闲时也会倒茶、吃饭或打牌。支持通过 Wi-Fi 连接 ESP32-P4 单片机，把画面投到外接屏，触摸操作传回电脑。

**[在线试玩](https://51909058-cpu.github.io/ai-state-dock/?lang=zh#waiting)** · [10 秒触屏实拍](https://51909058-cpu.github.io/ai-state-dock/?lang=zh#hardware) · [逛十间单人间](https://51909058-cpu.github.io/ai-state-dock/?lang=zh#home-kimi) · **[Windows 安装版](https://github.com/51909058-cpu/ai-state-dock/releases/latest/download/Qiguang-Setup-x64.exe)** · [便携 ZIP](https://github.com/51909058-cpu/ai-state-dock/releases/latest/download/Qiguang-Windows-x64.zip) · [校验文件](https://github.com/51909058-cpu/ai-state-dock/releases/latest)

**[English](README_EN.md)** · See which coding agent needs you in a shared desktop workroom. [Try it in your browser](https://51909058-cpu.github.io/ai-state-dock/?lang=en#waiting).

[![点击试玩，找出正在等待输入的住客。四人间模拟画面](showcase/media/waiting.jpg)](https://51909058-cpu.github.io/ai-state-dock/?lang=zh#waiting)

先在网页里点一下等你确认的住客，或去 [Claude 的装帧阁](https://51909058-cpu.github.io/ai-state-dock/?lang=zh#home-claude) 和 [Gemini 的猫画室](https://51909058-cpu.github.io/ai-state-dock/?lang=zh#home-gemini) 串门。五幕互动和十间小屋均为**模拟状态**，无需安装、登录或 API Key。点「进房间试玩」或[打开相处手账](https://51909058-cpu.github.io/ai-state-dock/studio.html?lang=zh#together)时才加载约 51 MB 的完整房间。触屏实拍来自早期原型。

喜欢这间小屋，欢迎点右上角的 **☆ Star**。如果有哪个工具你希望接进来，可以在 [Issues](https://github.com/51909058-cpu/ai-state-dock/issues) 告诉我。

[使用说明](使用说明.md) · [详细文件说明](docs/文件说明.md) · [本机 AI 入住](#本机-ai-入住) · [数据与隐私](PRIVACY.md) · [参与开发](CONTRIBUTING.md) · [试玩页构建与验证](showcase/README.md) · [相处版更新说明](docs/releases/v0.9.md)

| 我想做什么 | 从这里开始 |
| --- | --- |
| 直接运行 Windows 便携版 | 完整解压后双击 `栖光实时陪伴.exe`；真实状态与浏览器投送用同目录 `启动状态台.cmd` |
| 从 GitHub 源码体验 | 安装 Python，双击 `打开工作室.cmd` |
| 自动检测本机 AI | 运行 Windows EXE，在状态栏选 1～4 位住客 |
| 用模拟数据看彩蛋 | 双击 `打开彩蛋试映室.cmd`，不会读取真实账号 |
| 烧录单片机和接线 | [接线、供电与单片机注意事项](firmware/hwayeh-p4-smoke/WIRING-AND-CAUTIONS.md)（含[通用 USB 预编译固件](firmware/hwayeh-p4-smoke/prebuilt/usb-studio-rev1/README.md)） |

## 从源码体验

下载并解压整个仓库，安装 Python 3.11 或更新版本，确认终端可以运行 `python`。Windows 下双击 **打开彩蛋试映室.cmd** 或 **打开工作室.cmd**。也可以在仓库根目录执行以下任一命令。

```sh
python -B build.py --lab
python -B build.py --studio
```

第一条打开独立试映室，第二条打开日常工作室。只生成文件可运行 `python -B build.py`。macOS 和 Linux 可以将 `python` 换成 `python3`。离线构建只需 Python 标准库，体验时不需要 API Key、账号、外接屏或服务端。

| 生成文件 | 用途 |
| --- | --- |
| `栖光工作室-彩蛋试映室.html` | 32 个彩蛋场景，单独的模拟时钟和内存设置 |
| `output/companion-studio/room/AI-2.5D-工作间.html` | 正常节奏的单文件工作室 |
| `output/companion-studio/住客性格与房间图鉴.html` | 房间、住客和公开参考来源 |
| `output/room-25d/AI-2.5D-工作间.html` | 供本地状态服务读取的同版页面 |

前两个 HTML 均可单独复制，用 Edge 或 Chrome 打开。修改源码后重新构建即可。构建会更新以上文件。

工作室与试映室默认开启彩蛋。在地址末尾加 `?eggs=0` 可以关闭彩蛋和房间动态装饰。已有参数时追加 `&eggs=0`。去掉该参数后刷新即可恢复。试映室的钟随所选场景走时，普通工作室使用本机时间。

![工作室互动演示](docs/demo.gif)

## 从等待气泡返回 Codex（Windows）

用 `栖光实时陪伴.exe` 连接本机状态服务，或在 `AIStateDock.exe` 中进入工作室。当来源为 `codex` 的住客正在等待确认，点击带 ↗ 的气泡可返回已打开的 Codex 桌面窗口。点击角色本身仍可互动。首次遇到多个窗口时从本机菜单选择，按住 Shift 点气泡可重选。窗口关闭或重启后，先提示原窗口失效，再点一次即可重新匹配。

当前支持 Windows 上已注册的 OpenAI.Codex 应用包。状态来源没有提供窗口和会话的对应关系，回跳会保留目标窗口当前打开的标签页。窗口未运行时仅在室内提示。浏览器、试映、回放和实体屏触控不会触发切换。

## 一键状态服务与实体屏投送（Windows）

Windows 便携包已内置 Python 运行时、`server.py` 和启动脚本，不需要另装 Python。

1. 完整解压便携包后双击 **`启动状态台.cmd`**。它会用内置运行时在 `127.0.0.1:8765` 启动状态服务，并自动打开实时工作室。重复启动时会核对服务和工作室版本。如果端口被旧服务或其他程序占用，请先退出旧服务或使用其他空闲端口。
2. 打开顶部 **「单片机」** 页，在 800×480 预览下方的卡片里点 **「投送到实体屏」**。这就是画面传入 ESP32-P4 的入口。
3. 也可以在 EXE 的「单片机」页点 **「启动本机服务」**，服务启动后会自动打开浏览器。该按钮需要便携包内的 `python` 文件夹。

投送按钮只存在于本机 HTTP 页面 `http://127.0.0.1:8765/studio`。直接双击 HTML 或 EXE 内嵌的 `file://` 页面时，请展开「单片机」页下方的 **「如何投屏」**，再点击 **「在浏览器打开投送页」**。局域网触摸屏与 USB 固件配置见 [P4 实体屏互动](#p4-实体屏互动)。

Windows 安装器由 `desktop/installer.iss` 生成，安装到当前用户目录并创建开始菜单快捷方式。当前默认**未签名**，SmartScreen 可能提示；正式发布应使用自己的代码签名证书为 EXE 和安装器签名。设置 `AI_STATE_DOCK_CERT_THUMBPRINT`（可选 `AI_STATE_DOCK_TIMESTAMP_URL`）后，`pack_windows.py` 与 `build_installer.ps1` 会调用 `desktop/sign_artifacts.ps1` 通过 `signtool` 签名；证书需先安装到当前用户证书存储，仓库不保存证书或密钥。升级安装不会删除 `%LOCALAPPDATA%\ai-state-dock` 中的设置、用量与凭据。

## 怎么玩

默认界面是 **潮汐掌机**。在状态栏点选最多四张住客卡，按「进入房间」一起入住。想看本机任务，点「连接本机 AI」后勾选来源。EXE 还会列出仅检测到进程的客户端。

![潮汐掌机里的 DeepSeek 单人间](docs/studio.jpg)

- 在头像转盘上滚动或滑动，单人间切换住客，多人间切换互动对象。也可以用左右方向键。
- 点住客名字下方的「相处」查看今天的小事、共同手账和搭子。试试递礼物、收集专属小物、翻牌或找桃酥。在设置的「相处偏好」可以暂停记忆或清除记录。
- 按 **P** 或橘色快门拍下房间。最近 12 张保留到关窗，可另存带题字的脱敏 PNG 或手动加入本机收藏册，最多 30 张。原图可能包含状态和气泡。
- 「单片机」页可模拟摇杆和四键。投送时，P4 只接收 800 × 480 的房间画面，海岸背景、转盘和相册都留在电脑上。

- **入房语音**　默认关闭，未附带录音。在设置 → 声音中选择住客，点「导入问候录音」添加自己的声音。录音只保存在本机。
- **摸头**　在空闲住客头部按住 0.6 秒，移动不超过 10 像素。Grok 连摸三次有不同的反应。
- **指派**　点一次查看近况，再点一下选择家具。点空地或按 Esc 取消。正在打牌的住客会先抗议一次。
- **工作**　真实任务优先。工作气泡来自本地剧本，不读取模型隐藏思考。右上角可以编辑情境台词。
- **头顶状态**　收到「等待确认」「出错」或刚完成时，住客头顶的对话气泡会高亮并放大脉冲，底部状态徽标同步放大发光；不会弹出系统通知。
- **英文界面**　工作间右上角 `EN / 中文`，或齿轮 →「语言 / Language」切换界面；状态台在设置里切换。控件和状态已双语，剧情台词与自定义台词保持原文。选择保存在本机。
- **试映室**　按「互动」「日常」「同住」「时令」挑选，按「重播」重复体验。试试点一下 DeepSeek 嘴边的米粒，在家具场景里点击金圈，或在「双人小剧场」里切换 18 组剧本。遇到有 DeepSeek 的 6 组剧本，还能现场换上 DSH 装扮。试映室会跳过部分等待时间，用预设场景复现彩蛋，不接入实际账号或实体屏。
- **形象与装扮**　右上角「设置 → 住客与工位」里的装扮按工位保存，不按角色共享。DSH 来源默认使用黑发 DSH 装扮；Coopanion 自选 DeepSeek 形象时保持普通蓝发。给一个工位换装或改回普通装扮，不会改到同角色的另一个工位；浏览器和 Windows 陪伴程序分别在本地保存偏好。

<details>
<summary>查看试映室与双人小剧场</summary>

![在独立试映室里摸摸 Gemini 的头](docs/playroom.jpg)

![Kimi 和 GLM 的双人小剧场](docs/duet.jpg)

</details>

## 本机 AI 入住

在 Windows 版中运行 `output/companion-studio/栖光实时陪伴.exe`，打开顶部「状态栏 → 入住设置」。勾选 1 至 4 个来源，点「确认入住」，再切回「工作室」。切换和连接都留在当前界面。

- EXE 每隔约 5 秒检查当前 Windows 会话，即使状态服务没有启动，也能发现有独立进程的受支持客户端。同一产品的多个进程只占一个选项。
- 「运行中 · 未接入」只表示检测到了应用。收到有效状态后，住客会在原工位跟随真实任务。状态过期和断线不会被当作完成。
- 扩展识别时，可在 EXE 同级添加 UTF-8 的 `本机AI扩展.txt`，每行写一条映射，如 `my-ai=My AI Desktop.exe`。重启后生效。只填写产品来源名和进程文件名。
- 浏览器打开 HTML 时只能接收状态服务的上报。浏览器标签页、IDE 内嵌助手和远程会话通常需要单独接入状态服务。

## 可选的本地连接

只体验桌宠无须执行这一节。下列组件与离线试映室分开运行。

- **状态服务**　Windows 便携包用 `启动状态台.cmd` 即可；源码环境安装 `python -m pip install -r requirements.txt` 后运行 `python -B start_service.py`，或 `python server.py --host 127.0.0.1 --port 8765`。浏览器打开 `http://127.0.0.1:8765/` 查看状态台，`/studio` 进入工作室。只使用本机时保持回环地址。启用前请查阅 [数据说明](PRIVACY.md)。
- **状态来源**　内置 Codex、DeepSeek Harness、Coopanion、Antigravity，并新增 **Claude Code（`claude`）**、**Gemini CLI（`gemini`）** 与 **通用 hooks（`hooks`）**。适配器见 `state_sources/`、`integrations/`、`mcp_bridge.py`；接入 CLI、hook 示例、字段与局限见 [docs/adapters.md](docs/adapters.md)。Claude Code 优先用 hook 事件，否则只读扫描最近会话文件尾部推断；Gemini 没有 hook 时按会话修改时间推断；两者都可能延迟或误判，hook 更准确。Antigravity 来源只读它的本地会话库，按 `IDLE/BUSY/RUNNING` 显示空闲或运行中，运行期间约每 2 秒检查一次；状态台的形象别名把 Antigravity 对应到 Gemini。适配器只在服务启动时扫描，改完或新增适配器要重启服务；`/local-ai` 的“本机发现”列表每 30 秒自动刷新。DSH 插件需要已有的 DeepSeek Harness 配置，安装脚本会修改所选配置，请先阅读脚本。
- **用量账本**　状态台「额度与余额」显示 Codex 额度、DeepSeek 余额，以及本机 `%LOCALAPPDATA%\ai-state-dock\usage-ledger\` 中经 `integrations/report_agent.py` 上报的今日 token/成本、上下文占用、限额与告警（上下文达到 80%/95%、限额达到 90%/100% 时高亮）。账本会保留自填账号别名和模型标签，不保存原始对话。请使用匿名别名。详见 [docs/adapters.md](docs/adapters.md)。
- **Windows 启动器与分发包**　需要 x64 Windows、.NET Framework 编译器和 WebView2。运行 `desktop/build.ps1` 会按需下载 WebView2 SDK，再运行 `python output/companion-studio/room/build_live.py` 编译实时陪伴。`python -B pack_windows.py` 默认先通过 `prepare_runtime.py` 下载并校验 Python 3.12.10 嵌入式运行时，安装 `websockets`/`pyserial` 到包里，生成 `output/Qiguang-Windows-x64.zip` 和 `.sha256`；只想要离线版可加 `--without-runtime`。备好 Inno Setup 6 后运行 `.\desktop\build_installer.ps1` 生成 `output/Qiguang-Setup-x64.exe`。仓库不附带已编译程序或签名证书。
- **扩展屏**　`firmware/hwayeh-p4-smoke/` 包含 ESP-IDF 5.5.3 工程和可选串口桥。按板卡版本选择配置，使用本地环境变量 `IDF_PATH`、`IDF_TOOLS_PATH` 指定工具路径。网络、配对和服务地址留给使用者在本地配置。无需为软件体验执行烧录、开机自启或防火墙脚本。接线、外接 5V、共地、烧录与故障排查请看 [接线、供电与单片机注意事项](firmware/hwayeh-p4-smoke/WIRING-AND-CAUTIONS.md)；不想自己配置 Wi-Fi 时可先烧录 [通用 USB 工作室固件](firmware/hwayeh-p4-smoke/prebuilt/usb-studio-rev1/README.md) 并用 `usb_bridge.py --studio` 接入。

## P4 实体屏互动

[![早期原型实拍，单片机与桌面触屏，点击观看 10 秒视频](showcase/media/prototype.jpg)](https://51909058-cpu.github.io/ai-state-dock/?lang=zh#hardware)

[播放早期原型实拍](https://51909058-cpu.github.io/ai-state-dock/?lang=zh#hardware) · 留意第 4 秒左右，点到 DeepSeek 后，左上角的状态牌随之切换。视频记录的是早期样机，当前版本的配置与限制请以下方文档为准。

**实拍用的设备**为 HWAYEH ESP32-P4-WIFI6 核心板和外接的微雪 [4.3-DSI-TOUCH-A](https://docs.waveshare.com/4.3-DSI-TOUCH-A)。电脑负责绘制房间，P4 显示画面并回传触摸操作。视频只展示这个组合的早期交互。准备复现时，请先核对[接线和供电](firmware/hwayeh-p4-smoke/WIRING-AND-CAUTIONS.md)，再查看 [USB 固件支持的芯片版本及烧录步骤](firmware/hwayeh-p4-smoke/prebuilt/usb-studio-rev1/README.md)。

运行 `python -B build.py --panel`，打开生成的 `output/companion-studio/P4-互动预演.html`，即可用鼠标和键盘预演，不需要实体屏或串口。

使用工作室固件时，触屏选人后可直接点家具。左右推摇杆按画面里的位置切换住客，按下敲门。四键依次为摸头、夸奖、猜拳、静音。空闲时按 K3 发起猜拳，8 秒内用 K1 石头、K2 剪刀、K3 布出拳，K4 取消。局外长按第四键两秒打烊。音量和提示音经 UART1 交给 ASRPRO。Wi-Fi 投送时画面和输入走同一条 WebSocket；投送状态下按 20 fps 绘制与上传，输入事件会立即触发补帧。请先按 [接线与天问配置表](firmware/hwayeh-p4-smoke/STUDIO-CONTROLS.md) 配置两端固件；改完电脑地址或固件后，刷新 `/studio` 页面并重新点「投送到实体屏」。

**上电前必读**：P4 的 IO 是 3.3V；屏幕单独供 5V 并与核心板共地；不要把 5V 接到 3.3V/GPIO，也不要反接或热插拔杜邦线。完整说明和“亮一下就灭”的排查步骤见 [接线、供电与单片机注意事项](firmware/hwayeh-p4-smoke/WIRING-AND-CAUTIONS.md)。仓库附带的 [USB 预编译固件](firmware/hwayeh-p4-smoke/prebuilt/usb-studio-rev1/README.md) 不含个人 Wi-Fi 配置；Wi-Fi 固件需要在本地填写自己的 SSID、密码、局域网地址和配对码后构建，切勿上传这些本地配置或备份镜像。

## 开发与验证

工作室源码在 `output/companion-studio/room/`。角色画稿与房间在 `assets/`，座位与交互点在 `anchors.json`，台词为 `voices.json`，彩蛋在 `living-eggs.js`、`living-plus.js` 及 `part-b-data.json`。试映室控件在 `lab/`，仅构建测试副本时注入。

安装 Node.js 后，在 PowerShell 中运行以下命令，按实际情况指定本机浏览器。

```powershell
python -B build.py
npm install
$env:CHROMIUM = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
npm test
npm run test:panel
```

`npm run test:panel` 需要先运行 `python -B build.py --panel` 生成 P4 互动预演页；但 `--panel` 会提前退出，不生成主回归使用的彩蛋试映室，所以顺序是：先运行 `python -B build.py` 构建主页面并通过 `npm test`，之后再运行 `python -B build.py --panel`。

安装状态服务依赖后，可用 `python -B lab/check_interfaces.py` 验证模拟 Codex 状态和额度数据。Windows 还需要上文的 WebView2 SDK，可把 DLL 所在目录作为参数传入。测试只编译并执行数据转换，不启动陪伴窗口或请求账号。

新增来源与用量账本使用离线合成数据验证，不读取真实会话：`python -B lab/check_agent_sources.py`。Windows 便携运行时可用 `output\runtime\python\python.exe start_service.py --no-browser --port 8791` 配合临时 `LOCALAPPDATA` 做冒烟测试。示例演示 GIF 由 `scripts/demo/capture.cjs` 与 `scripts/demo/make_demo.py` 生成，用法与依赖见 [scripts/demo/README.md](scripts/demo/README.md)。

Windows 编译后可运行 `栖光实时陪伴.exe --check-discovery`，它使用独立的 WebView2 测试配置检查进程识别和名单显示，禁用真实状态及额度请求。`tests/process-roster.cjs` 通过模拟进程和状态源验证入住、接管与断线恢复。

更多回归脚本位于 `output/companion-studio/tests/`。从 `room/` 运行时，先创建同级目录 `../evidence/atelier` 与 `../evidence/layout`，例如运行 `node ../tests/living-plus.cjs ./AI-2.5D-工作间.html`。旧版 `portable.py`、历史录制和对比脚本依赖另行生成的验证报告、媒体或二进制文件，不属于离线页面构建步骤。

仓库提供 `.github/workflows/ci.yml`（Windows 构建与回归）和 `release.yml`（推送 `v*` 标签时构建 ZIP/安装器并发布 Release 附件）。CI 使用 runner 自带的 Edge 作为 `CHROMIUM`，不包含任何签名证书或账号密钥。

## 支持这个项目

可以在[试玩页](https://51909058-cpu.github.io/ai-state-dock/?lang=zh)选一幕，点「复制这一幕的链接」发给朋友。分享链接只包含语言和场景名。反馈时请隐藏账号、路径、余额与对话内容。

## 给做课程设计 / 毕设的同学

这个仓库是一个真实可运行的开源项目，可以作为嵌入式、软硬件结合、桌面应用或人机交互方向的学习参考；它不是现成毕设，也不提供代做服务。

- 硬件：ESP32-P4 + 4.3 寸 DSI 触摸屏、Wi-Fi 画面投送与触摸回传、ESP-IDF 5.5.3 固件；接线、供电注意事项、USB 预编译固件与烧录脚本在 [firmware/hwayeh-p4-smoke](firmware/hwayeh-p4-smoke/)。
- 软件：Windows 2.5D 工作室、本地 AI 状态服务、用量账本、网页试玩与回归测试；可以换房间、住客、状态源或主题。
- 许可：代码 MIT；角色美术、设定和第三方素材适用各自许可，部分为 CC BY-NC-SA 4.0（署名、非商业、相同方式共享）。做课设、比赛或商用前请核对 [THIRD_PARTY.md](THIRD_PARTY.md) 和学校要求。

[看 10 秒早期原型实拍](https://51909058-cpu.github.io/ai-state-dock/media/prototype.mp4)，手指点到 DeepSeek 时，留意屏幕左上角的变化。

## 关键词

**AI desktop pet · AI companion · AI agent status monitor · 2.5D workroom · 桌宠 · AI 桌宠 · 本地 AI 状态 · Codex · Claude Code · Gemini CLI · DeepSeek Harness · Coopanion · Antigravity · MCP · ESP32-P4 · ESP-IDF · Wi-Fi display casting · 实体屏投送 · local-first · Windows · Python · 离线可运行 · ESP32 · 单片机 · 嵌入式 · 毕业设计 · 课程设计 · 毕设参考**

## 许可

> **许可提醒：** MIT 仅覆盖本项目原创代码，不覆盖角色美术、设定和第三方素材；部分角色与相关衍生美术按 CC BY-NC-SA 4.0 提供（须署名、非商业使用、相同方式共享），不能据代码许可推定整个成品可商用，商用前请逐项核对 [素材与第三方声明](THIRD_PARTY.md)。

原创代码采用 [MIT](LICENSE)。**角色美术、设定、第三方素材和组件各自适用原许可，不能据代码许可推定整个成品可商用。** 详见 [素材与第三方声明](THIRD_PARTY.md)。本项目为非官方同人作品，与所提及的品牌无隶属或背书关系。
