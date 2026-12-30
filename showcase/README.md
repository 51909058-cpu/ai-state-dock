# ai-state-dock/ai桌宠2.5D v0.9 · 网页试玩

[打开试玩](https://51909058-cpu.github.io/ai-state-dock/?lang=zh#waiting) · [English demo](https://51909058-cpu.github.io/ai-state-dock/?lang=en#waiting) · [早期触屏原型](https://51909058-cpu.github.io/ai-state-dock/?lang=zh#hardware)

首页的四个点选位置来自固定截图，只用来辨认状态。五幕互动和[十间单人间](https://51909058-cpu.github.io/ai-state-dock/?lang=zh#home-kimi)复用工作室的房间、人物和动作。视频按需加载，进入房间才下载约 51 MB 的单文件页面。网页使用模拟事件，无需登录或 API Key。想查看真实状态，请回到[主项目](../README.md)安装本地服务。[10 秒实拍](https://51909058-cpu.github.io/ai-state-dock/media/prototype.mp4)展示早期原型的触屏操作。

## 本地构建

在仓库根目录运行以下命令，需要 Python 3.11 或更高版本。构建只使用标准库。

```sh
python -B showcase/package.py
```

- `showcase/dist/pages/` 是静态站点。可在该目录中运行 `python -m http.server 8079 --bind 127.0.0.1`，再打开 <http://127.0.0.1:8079/>。构建时可用 `--repo OWNER/REPO` 改写页面中的仓库链接。
- `index.html` 支持 `?lang=zh` 或 `?lang=en`。片段名为 `#waiting`、`#quota`、`#rice`、`#mail`、`#stars` 和 `#hardware`。最后一项是项目作者拍摄的原型短片。其余五个片段也可以用于 `studio.html`。
- 两个页面都支持 `#home-住客ID`，例如 `#home-kimi`。单人间的时段和双语说明保存在 `homes.json`，构建时写入首页脚本和离线工作室。首页切到单人间才加载这组预览。进入完整工作室后，可在「看彩蛋」内直接切换住客。
- `studio.html` 可以直接保存到本机离线打开。`guide.html` 是住客图鉴。界面可切换中英文，图鉴和台词以中文为主。
- `showcase/dist/Qiguang-Offline.zip` 和 `SHA256SUMS.txt` 用于分发离线体验版。网页演示和打包工具都不改变 Windows 版的发布流程。

[打开相处手账](https://51909058-cpu.github.io/ai-state-dock/studio.html?lang=zh#together)，试试送礼、住客小事、私藏与小游戏。在线与离线试玩均使用独立的浏览器记录，和正式版分开。没有内置角色录音，可自行在「声音」中导入。

在四人间点对等待的住客，页面会显示 Windows 接入入口。说明弹窗提供三步指引、发布页和当前语言的接入文档。答题和查看步骤只用模拟画面，无需下载完整房间，网页不会连接本机服务。

## 回归测试

先安装根目录的 Node.js 开发依赖。下面是 Windows PowerShell 的示例，其他平台将 `CHROMIUM` 指向本机 Chrome 或 Chromium 即可。

```powershell
npm install --ignore-scripts
$env:CHROMIUM = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
python -B showcase/check.py
```

测试在独立临时目录中构建，覆盖 ZIP 解压、触屏和横竖屏、房间状态、图鉴、六个场景入口、十位住客的单人间与专属动作、中英文、视频播放及站点子路径。即使添加 `?live=1&display=1`，试玩也应保持离线。可设置 `REVIEW_SHOTS` 为一个已存在的绝对目录来保存测试截图。

## 维护与发布

`prepare.py` 在临时副本中插入公开模式、连接限制和场景菜单。它要求源码插入点各出现一次，若上游结构变化，构建会停下并指明位置。复核后重跑测试。项目的 `gh-pages` 分支根目录只放经过检查的 `showcase/dist/pages/` 内容，包含 `.nojekyll`。更新网站需单独发布这个目录，主分支不提交生成的大文件。

网页没有统计脚本。偏好和自定义台词保留在当前浏览器，外部链接在主动打开时访问对应网站。请勿在试玩页面填写工作机密。早期实拍已去原声、电脑画面及原始拍摄元数据。素材署名、改动及相关许可见 [credits.txt](docs/credits.txt)、[第三方声明](../THIRD_PARTY.md) 和 [角色来源](../output/companion-studio/room/assets/CROSSPET-LICENSE.md)。
