# 栖光工作室的动作与体型复核

同一个角色换动作时，保留该角色自己的正面比例。各人的身高、肩宽和头身比可以不同，换装也保留各套原画的造型。以 [GitHub 版 ad231bf](https://github.com/51909058-cpu/ai-state-dock/tree/ad231bf5b4e62440c9b3bfd40f3adc4052439a9a) 的正面为基准，保留原来的单人近景与多人机位。

## 复核方法

先固定角色、造型和机位。对齐脚底或椅面，再检查头部、肩缝和腰线。侧身转动会改变投影，坐下会让膝盖靠近身体，逗猫会让躯干降低。头发、角、翅膀、裙摆和伸出的手都可以越过原外框。裁切边界只负责取图，不能随动作改变人物尺寸。

- **正面**　将原版正面和当前站姿逐像素比对。喝水、吃饭、表情和道具动作沿用该造型的正面变换。用眼睛、肩关节和脚底检查实际绘制坐标，同时核对额头、鞋和被手指挡住的物品边缘。
- **入座**　GPT 的正面肩部标记间隔为 37，原画横向倍率为 0.90，折合 33.30。侧坐稿两条肩缝的横坐标约为 77 和 122。按 216 个源单位映射到 160 单位标尺，肩距约 33.33。左右两个座位各取 9 帧，核对肩缝间距和横纵缩放。这个数值只用于 GPT，其他人使用各自的原画尺寸。
- **行走和背坐**　对同一套动作图固定缩放，按脚底或坐垫位置平移。角色缩腿时只调整大腿与衣摆的投影。检查换图前后、坐稳、起身和中断返回，确认鞋没有穿过裙摆、椅背和坐垫。
- **互动**　逐帧检查杯沿与嘴、勺子与嘴、袖口与手腕。双人牌桌在松手前后检查飞牌起点，四人牌桌检查前排头发和桌沿遮挡。Gemini 逗猫直接使用同帧的手掌和猫咪，固定整张动作稿的比例。
- **桌椅遮挡**　对同一时刻分别渲染空房、人物和完整房间。四人房侧工位的实心桌腿应挡住穿过去的裙摆，同时保留手腕、键盘和桌腿外侧的鞋。日常复核还包括单人椅背、沙发和桌前凳。

## 家具和屏幕

双人电视沙发的两处支撑点在原画上分别下移 30 和 29 像素，包含坐稳后的 6 像素软垫位移。人物、手腕和点击范围一起移动。面向观众的软垫在人物之前绘制，背坐时把受压的滚边放在人物前景。靠背下方的木框、徽章和地板保持原位。起身和中途取消沿相同曲线卸力。

四人房两侧电脑把键盘、屏幕和触控板固定在同一机身上。以屏幕铰链为原点，检查键盘是否随人物移动，手掌是否落在键区内。扶手实心部分挡住裙摆，镂空部分仍能看见人。牌桌近侧两凳的座面中心取原画横坐标 79 和 205，前缘只挡住需要收回的鞋。

电视和两种游戏共用新绘制的四格背景 `assets/screen-scenes.png`。帆船、飞艇、光束、双人跳台、飞船与联机进度由 `screen-art.js` 绘制。默认节目每 12 秒交替，手柄按键和跳跃用同一时间轴。本地视频优先于内置节目。背景无法解码时，电视可继续使用原有的 `moon-coast.mp4`。

## 新增造型时要改哪里

源码在 `output/companion-studio/room/`，测试在相邻的 `tests/`。

| 需要检查的内容 | 文件 |
| --- | --- |
| 角色原有身高、各方向画稿和脚底位置 | `character-standard.js`、`sprites.js` |
| 正面身体、腿部与坐姿 | `front-pose.js`、`front-knees.js`、`apartments.js` |
| 工作椅、凳子、键盘和桌腿 | `bay-chair.js`、`stool-motion.js`、`quad-study.js` |
| 杯子、餐具和个人道具 | `tea.js`、`companions.js`、`personal-details.js` |
| 牌桌、手柄、猫和点击位置 | `furniture.js`、`apartments.js` |
| 独立的原版正面参考值 | `tests/portrait-reference.cjs` |

新增动作先量同一人物的肩缝、眼睛、腰线和支撑点，区分原画里的姿势变化与运行时缩放。已经画好屈膝的动作要减去这部分投影。出牌需要量牌心，并沿袖口描出跨越桌面的区域。新稿要单独标定，避免用统一身高、发梢或透明边界推测人物比例。

## 复测

在仓库根目录运行。需要 Python、Node.js、可解析的 `playwright-core` 和 Chromium 内核浏览器。以下命令以 Windows 的 Edge 为例。

```powershell
python -B build.py
$env:CHROMIUM = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
Push-Location output/companion-studio/room
try {
  New-Item -ItemType Directory -Force -Path '../evidence/atelier','../evidence/anchors' | Out-Null
  foreach ($test in 'body-landmarks','action-shape','pose-projection','seat-occlusion','tea-contacts','routine-grips','table-contacts','card-stools','screen-playback','living-plus','anchor-check','sofa-depth','backrests') {
    node "../tests/$test.cjs" "./AI-2.5D-工作间.html" calibration
    if ($LASTEXITCODE) { throw "$test failed" }
  }
} finally {
  Pop-Location
}
```

`pose-projection.cjs` 默认依据每个角色的原版身高检查 65 组坐姿。要复现旧版专门的屈膝差异检查，可以在标签后传入当时的参考 JSON 路径。`seat-flow.cjs` 的 `baseline` 会写入运行目录相邻的 `evidence`，建议在单独的测试目录中运行。

## 相关资料

- 限制缩放继承可以让局部的转动和移动保持独立，避免缩放传播到整个身体。[Spine 骨骼变换继承](https://esotericsoftware.com/spine-bones#Transform-inheritance)
- 同一只手的袖口、道具和手指可以独立安排绘制顺序。[Spine 插槽和绘制顺序](https://en.esotericsoftware.com/spine-slots)
- 拆分肢体后，可以把旋转中心设在实际关节位置。[Godot 剪纸动画](https://docs.godotengine.org/en/stable/tutorials/animation/cutout_animation.html)
- 不同动作可以用参考点和遮罩分别处理配件位置与遮挡。[Universal LPC 动作表](https://github.com/LiberatedPixelCup/Universal-LPC-Spritesheet-Character-Generator/blob/master/tools/REBUILD.md#L18-L25)

项目继续使用原有 2.5D 画稿与 Canvas。上述检查覆盖列出的动作与遮挡区域。不同朝向有独立原画，手工绘制的头发、衣褶和五官仍可能存在差别。
