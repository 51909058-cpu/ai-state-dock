# 离线演示动图

![栖光工作室离线演示](../../docs/demo.gif)

`make_demo.py` 用 Playwright 驱动**离线单文件**工作室，逐帧截图后用 Pillow 合成无声循环 GIF（[docs/demo.gif](../../docs/demo.gif)）。画面全部来自本地离线页面的模拟数据，不连接 `127.0.0.1:8765`、不点击真实住客、不读取本机 AI 状态、浏览器资料、账号或历史记录；抓取时使用全新的无头浏览器上下文并启用离线模式。GIF 左下角的「离线演示 · 模拟状态」水印与固定时间、固定随机种子一起，避免被误认为真实使用录屏。

## 依赖

- Python 3.11+ 与 Pillow（已在环境中验证 Pillow 12.3.0）。安装：`python -m pip install pillow`
- Node.js 22+。
- 仓库根目录已有 `playwright-core@1.66.0` 开发依赖，先在仓库根目录运行 `npm install`。不需要另外下载 Playwright 浏览器，脚本复用已安装的 Edge 或 Chrome。
- Microsoft Edge 或 Google Chrome。优先读取环境变量 `CHROMIUM`；也可以用 `--browser` 指定可执行文件；否则脚本自动探测常见安装位置。
- 不依赖系统字体文件或额外美术素材：左下角中文水印由页面自己的字体渲染，不往仓库添加字体。

## 运行

在仓库根目录：

```powershell
python -B build.py
npm install
python scripts/demo/make_demo.py
```

默认读取 `output/companion-studio/room/AI-2.5D-工作间.html`，输出覆盖 `docs/demo.gif`。如果浏览器不在自动探测的位置：

```powershell
$env:CHROMIUM = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
python scripts/demo/make_demo.py
```

也可以指定另一份离线单文件（例如单独拷贝出来的独立页面）：

```powershell
python scripts/demo/make_demo.py --html path/to/AI-2.5D-工作间.html --out docs/demo.gif
```

如果 Node 不在 `PATH` 中，用 `--node path/to/node.exe` 或环境变量 `NODE` 指定。

## 当前产物

| 项目 | 默认值 |
| --- | --- |
| 尺寸 | 900 × 605 |
| 帧率 / 帧数 | 10 fps / 121 帧（每帧 100 ms） |
| 时长 | 12.10 秒，无限循环 |
| 调色板 | 128 色全局调色板，无抖动 |
| 体积 | 约 2.85 MiB（低于 4 MiB 目标） |

画面顺序：

1. 离线单人间（GPT）；
2. 切到四人间 `云港飞艇公会`，用模拟状态展示写代码 / 等待确认 / 已完成 / 压缩上下文；
3. 打开「状态栏」查看四位住客；
4. 回到工作室，点「摸摸头」摸 DeepSeek；
5. 点「猜拳」邀请 GPT，出石头，展示开牌结果。

页面默认只显示一位住客，所以脚本通过页面现有的 `applyRoster(['gpt','claude','deepseek','gemini'])` 和 `setResidentState(...)` 设置模拟入住与状态，之后所有互动都真实点击 `#demoUI` 的按钮（`data-do`）完成。声音不会播放：电视被设为关闭，GIF 本身也没有音轨。

## 可复现性

- 在 `capture.cjs` 中，`requestAnimationFrame` 被停用，`performance.now()` 改为脚本推进的虚拟时钟；模拟固定每 100 ms 调用一次页面现有的 `renderAt(t)` 与状态更新代码，`--fps` 只决定保存截图的节奏，所以改变 GIF 帧率不会改变互动发生的时间。这样即使无头截图慢，也不会掉帧或改变模拟结果。
- `Math.random` 使用固定种子，`Date` 固定为 2026-01-15 10:24（本地时间），界面时钟和「刚刚」等标签不会随运行日期改变。
- 浏览器上下文离线，脚本会收集页面异常、HTTP(S)/WS 连接与页面脚本错误；任何脚本异常或意外联网都会让抓取失败。CSS 外景微动画仍按真实时间流动，所以两次生成的像素不会逐字节完全相同，但剧情、互动与时长一致。
- 中间帧默认写入系统临时目录，成功后自动删除，不进入仓库。调试时可加 `--frames-dir empty-dir` 保留 PNG 与 `capture.json`；该目录必须为空，用完请自行删除，别提交。

## 选项

| 选项 | 说明 |
| --- | --- |
| `--html PATH` | 离线 HTML；默认仓库构建产物 |
| `--out PATH` | 输出 GIF 路径；默认 `docs/demo.gif` |
| `--width N` | GIF 宽度，默认 900；目标建议 720～960 |
| `--fps N` | GIF 截图帧率 5～15，默认 10；推荐 8～12；仅改变保存截图的节奏，不改变 100 ms 模拟步长 |
| `--colors N` | 全局调色板颜色数 16～256，默认 128 |
| `--dither none\|fs` | `none` 更小（默认）；`fs` 为 Floyd–Steinberg 抖动，更细腻但更大 |
| `--browser PATH` | Edge/Chrome 可执行文件 |
| `--node PATH` | node 可执行文件 |
| `--frames-dir DIR` | 保存中间帧的空目录（调试用，勿提交） |
| `--crop L,T,R,B` | 1280×860 截图上的裁剪框，默认 `18,16,1262,852` |

如果改版后页面排版或素材让 GIF 超过 4 MiB，可依次尝试 `--width 840 --fps 8 --colors 96`，或保持默认宽度只降到 `--colors 64`；脚本会在超过 4 MiB 时给出提示。若体积仍大，请保持 720～960 的宽度下限，优先降低帧率和调色板。

## 文件

- `make_demo.py`：入口；解析参数、调用抓取、用 Pillow 裁剪缩放并以全局调色板编码，写出后校验 GIF 的帧数、时长、循环标记。
- `capture.cjs`：内部抓取辅助脚本，用 Playwright 启动本机浏览器、固定时钟并逐帧保存 PNG 和 `capture.json`。

脚本假定页面仍是当前「漫境工作台」版本（`#stage[data-ready=true]`、`#demoUI [data-do=...]`、`applyRoster`、`setResidentState`、`livingPlus`）。如果之后的界面重构改了这些接口或按钮名，需要同步更新时间线的选择器；抓取失败时会输出具体按钮与当前模拟状态，便于定位。

> 演示图包含本项目的角色与美术，其许可提醒同样适用：代码为 MIT，部分角色与相关衍生美术为 CC BY-NC-SA 4.0，第三方素材各自适用原许可。见根目录 [THIRD_PARTY.md](../../THIRD_PARTY.md)。
