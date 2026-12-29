"""Build a small standalone edition and optionally launch its offline test."""
import hashlib
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile
import sys

root = Path(__file__).resolve().parents[1]
app = "AI-2.5D-工作间.html"
book = "住客性格与房间图鉴.html"
report = json.loads((root / "evidence/report.json").read_text(encoding="utf-8"))
sources = {app: root / "room" / app, book: root / book,
           "00 点选家具与住客互动.mp4": root / "clicks.mp4",
           "点选家具.jpg": root / "evidence/atelier/selection-glow.jpg",
           "测试页操作提示.jpg": root / "evidence/atelier/selection-test.jpg",
           "牌局被打断.jpg": root / "evidence/atelier/control-angry.jpg",
           "工作时的怒气符号.jpg": root / "evidence/atelier/control-working.jpg",
           "01 工作室实录.mp4": root / "studio.mp4",
           "02 DeepSeek 三套装扮入座.mp4": root / "bay-chair.mp4",
           "03 GPT、Claude 和 Gemini 的书桌.mp4": root / "chairs.mp4",
           "04 十二扇窗.mp4": root / "windows.mp4",
           "栖光实时陪伴.exe": root / "栖光实时陪伴.exe",
           "从独处到合住.jpg": root / "evidence/atelier.jpg",
           "互动台词设置.png": root / "evidence/atelier/dialogue.png",
           "四人间额度耗尽.jpg": root / "evidence/atelier/sofa-4.jpg",
           "四人间两排工位.jpg": root / "evidence/atelier/work-corner-new.jpg",
           "白眼彩蛋.jpg": root / "evidence/atelier/sofa-1.jpg",
           "六间新居.jpg": root / "evidence/homes.jpg",
           "灯火与夜景.jpg": root / "evidence/layout/night-homes.jpg",
           "海湾木椅.png": root / "evidence/bay-chair.png",
           "05 背坐与起身慢放.mp4": root / "seat-flow.mp4",
           "背坐工位近景.jpg": root / "evidence/contact/seat-flow-0.jpg",
           "背坐板凳与裙摆对照.jpg": root / "evidence/stool-compare.jpg",
           "六位住客正面坐姿.jpg": root / "evidence/front-seats.jpg",
           "深度思考.jpg": root / "evidence/atelier/think-deepseek.jpg",
           "工作间隙的心声.jpg": root / "evidence/atelier/think-rice-thought.jpg",
           "验证摘要.json": root / "evidence/report.json"}
runtime = ["Microsoft.Web.WebView2.Core.dll", "Microsoft.Web.WebView2.WinForms.dll", "WebView2Loader.dll", "WebView2-LICENSE.txt"]
sources.update({name: root / name for name in runtime})
for name, field in [(app,"sha256"), (book,"guideSha256")]:
    if hashlib.sha256(sources[name].read_bytes()).hexdigest() != report[field]:
        raise ValueError("Please regenerate evidence/report.json for " + name)
# Strip the optional local bank from the archived copy only.
page = sources[app].read_bytes()
start = page.index(b"const STUDIO_GREETINGS = ")
end = page.index(b"\n", start)
if page[end-1:end] == b"\r":
    end -= 1
public = page[:start] + b"const STUDIO_GREETINGS = STUDIO_ORIGINAL;" + page[end:]
overrides = {app: public}
if public != page:
    # Preserve the fingerprint of the tested source, and identify the sanitized copy separately.
    report["packagedSha256"] = hashlib.sha256(public).hexdigest()
    report["packagedChange"] = "Local greetings excluded"
    overrides["验证摘要.json"] = json.dumps(report, ensure_ascii=False, indent=2).encode("utf-8")
intro = """栖光工作室　·　AI State Dock　/　2026.12.21

请先完整解压便携包。

和住客互动
点一次住客查看近况。空闲时再点一次，点家具指派活动。等待时点空地或按 Esc，继续原活动。
右侧「场景」可勾选「等待时高亮家具」，默认关闭。开启后仅在等待时给可用家具加淡光。
操作条和家具文字标签只在测试页或手动开启动作测试时显示。纯画面保留高亮偏好。
点 DeepSeek 房间里的电饭煲吃白饭，点它下方的茶水区喝茶。选好目标后，在途中可以改道。
「活动时长」低速停留较长，高速停留较短，走路、入座、吃饭和抬杯的速度保持一致。
打牌、联机、电脑游戏时，第二次点击会解释，第三次才离开游戏并显示怒气符号。工作时连点三下只显示怒气符号，继续工作。
每次间隔不超过 3.2 秒。等待选点 30 秒后继续原活动。真实工作和额度状态优先。
演示见「00 点选家具与住客互动.mp4」。
连续在工位工作约一分钟会出现角色专属的小动画和心声。气泡是创作对白。
背对镜头入座时，鞋袜逐渐收到裙摆后方。起身时再落下，侧坐保留原动作。
「05 背坐与起身慢放.mp4」以三分之二速度展示 28 组入座、坐稳和离开的过程。

离线体验
用 Edge 或 Chrome 打开 AI-2.5D-工作间.html，单独带走该文件也可以运行。
在「入住 AI」中选择 DeepSeek 和「写代码」。默认装扮、DSH 和「“claude”？」礼服都会正对显示器。
在「互动台词」选角色、情境和台词 1、2 或 3，输入新台词（最多 31 字），点「保存修改」。恢复默认后也要点保存。
台词保存在当前浏览器或启动器的本机资料中。换设备或换浏览器不会同步。
打开文件夹内的「住客性格与房间图鉴.html」看性格表和 12 间房的照片。左右方向键换图，Esc 返回。
双人间可交换手信，三人或四人能结伴领航。纯画面模式按 Esc 退出。
四人间里 GPT 正常朝电视坐下，单人间和双人间保留白眼表情。GPT 在场时可点「试试额度用完」，再点「模拟额度恢复」解除。

实时陪伴
本机 AI 自动识别
请完整解压，双击「栖光实时陪伴.exe」，在顶部「状态栏」展开「入住设置」。程序启动时和之后约每 5 秒检测一次当前 Windows 会话。点击来源可选中或取消，按选择顺序最多入住 4 位，确认后切到「工作室」。点「断开连接」可停止进程检测和状态订阅。
无需先启动状态服务。程序按客户端进程名识别，Node、Bun 和 Python 启动的部分命令行工具还会在本机匹配启动入口。不会把完整命令行、进程路径、窗口标题或原始进程列表传给工作室，不会读取浏览器标签页或聊天内容。断开状态连接不会改变原有的本机额度检查机制。
同一产品的多个进程合并为一项。仅进程可见时，住客可以在房间内活动，界面显示“运行中 · 未接入”，不据此推断实际任务。收到本机状态服务的有效上报后自动跟随，过期或断连不再沿用上次的任务。关闭客户端后，无有效状态的来源会离开候选名单，保留已选工位供重连。
网页标签、编辑器内嵌插件、远程会话以及没有独立可识别进程的工具，仍需通过状态服务上报。普通浏览器打开 HTML 只能读取已上报来源。
扩展识别（可选）
在 EXE 同级新建 UTF-8 的「本机AI扩展.txt」，每行写 来源名=进程文件名，例如 my-ai=My AI Desktop.exe，保存并重启。若它已有状态来源，请使用同一个来源名（小写字母开头，允许数字和短横线）。不要填写路径、命令或密钥。
使用 Windows x64 和 Edge WebView2 运行时。请将程序、DLL、许可文件和工作间 HTML 放在同一目录。
程序连接本机 127.0.0.1 的 8765 端口，通过 /ui/ws 接收状态，每 5 秒读取一次 /usage。
GPT 绑定 Codex 时，确认额度为零就会去沙发坐定，所有额度窗口恢复可用后才会解除。
暂时断线、重置时间到达或缺少数据都不会解除。没有实时额度数据时仍可用工作状态。
浏览器里的「连接本机 AI」只接收实时状态。需要真实额度彩蛋请使用 EXE。
本包不安装服务、不覆盖原客户端。看图鉴出处时需要联网。

素材作者与许可见工作室页底「素材与许可」。请保留原始署名和许可说明。
"""
out = root / "栖光工作室-便携版.zip"
draft = out.with_suffix(".build")
with ZipFile(draft,"w") as archive:
    archive.writestr("先读我.txt",intro.encode("utf-8-sig"))
    for name, src in sources.items():
        if name in overrides:
            archive.writestr(name, overrides[name], compress_type=ZIP_DEFLATED)
        else:
            archive.write(src, name, compress_type=ZIP_DEFLATED if name.endswith(".html") else ZIP_STORED)
with ZipFile(draft) as archive:
    if archive.testzip() or set(archive.namelist()) != set(sources) | {"先读我.txt"}:
        raise ValueError("Incomplete archive")
    for name, src in sources.items():
        if archive.read(name) != (overrides[name] if name in overrides else src.read_bytes()):
            raise ValueError("Mismatch " + name)
    if "--verify" in sys.argv:
        with TemporaryDirectory(dir=root/"evidence") as scratch:
            for name in [app, book, "栖光实时陪伴.exe", *runtime]:
                (Path(scratch) / name).write_bytes(archive.read(name))
            subprocess.run(["node",str(root/"tests"/"portable-check.cjs"),str(Path(scratch)/app),str(Path(scratch)/book)],check=True,cwd=root/"room")
            if "--check-live" in sys.argv:
                opts = subprocess.STARTUPINFO()
                opts.dwFlags |= subprocess.STARTF_USESHOWWINDOW
                opts.wShowWindow = subprocess.SW_HIDE
                subprocess.run([str(Path(scratch) / "栖光实时陪伴.exe"), "--check"], startupinfo=opts,
                               timeout=70, check=True)
                native = (Path(scratch) / "evidence/live-check.json").read_bytes()
                (root / "evidence/portable-live.json").write_bytes(native)
                print(native.decode("utf8"))
draft.replace(out)
print(out, out.stat().st_size)

