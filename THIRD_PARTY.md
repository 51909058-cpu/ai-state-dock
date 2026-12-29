# 素材与第三方声明

## 许可提醒

> [!WARNING]
> **整个成品并不适用单一的 MIT 许可。**
>
> - **代码**：本项目原创代码采用 [MIT](LICENSE) 许可；该许可不自动延伸到美术、设定、台词或第三方素材。
> - **角色与美术**：部分角色、造型、设定及相关衍生画面按 **CC BY-NC-SA 4.0** 提供，必须署名、非商业使用并以相同方式共享；这些内容不得用于商业用途，也不属于代码的 MIT 授权范围。
> - **第三方素材与组件**：各自保留原有许可与版权声明（见下表及对应目录内的授权文本），不因随本项目分发而改变。
> - **商用前**：请逐项核对每一份角色、美术、字体、驱动和第三方组件的原许可与署名要求，并取得任何所需的额外授权。
> - **项目性质**：本项目为非官方同人作品，与所提及的品牌、产品及公司无隶属、合作或背书关系。

根目录 MIT 许可证仅覆盖本项目有权授权的原创代码。第三方内容保留原有授权及版权声明。未明确授权的美术、视频、台词和其他内容不因代码许可而取得额外授权。

| 内容 | 来源与适用条款 |
| --- | --- |
| [开场问候](output/companion-studio/room/assets/hello/) | 使用 [Qwen3-TTS VoiceDesign](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign) 通过原创台词和音色描述离线生成。未使用参考录音。仅随附 11 条合成语音，不含模型权重。 |
| 工作室角色、造型和设定及相关衍生画面 | 参考 [CrossPet](https://github.com/lokicorvus/crosspet)、上善无形、ZipZipPipe 与社区创作。基于署名素材重新绘制并调整动作、服装和座姿。相关衍生素材按 CC BY-NC-SA 4.0 提供，须署名、非商业使用、相同方式共享。详见[角色来源与作者清单](output/companion-studio/room/assets/CROSSPET-LICENSE.md)。 |
| 当前状态台与历史桌宠 | 当前角色同上，按 CC BY-NC-SA 4.0 提供。旧版图集未随包分发，保留 [mascots/NOTICE.md](mascots/NOTICE.md) 与 [CC BY-NC 4.0 许可文本](mascots/LICENSE)供追溯。 |
| 潮汐掌机外景和界面 | 日间和星夜海岸背景为本项目使用生成式 AI 制作的美术素材。界面代码采用 MIT，角色头像、房间缩略图和截图沿用各自的素材条款。 |
| 窗景和房间参考 | ZysinESP Studio v2，保留 [Apache 2.0 文本](output/companion-studio/room/assets/apartments/ZysinESP-LICENSE.txt)。工作室已调整场景、光影和布局。 |
| 屏幕驱动和字体 | 见 [Waveshare 许可](firmware/hwayeh-p4-smoke/LICENSE.waveshare.txt) 与各源码文件头。8×8 字体保留原作者 Daniel Hepper 的公有领域声明。 |
| Windows WebView2 | [Microsoft 许可文本](output/companion-studio/WebView2-LICENSE.txt)。运行库另行获取。 |
| Windows 便携包内置 Python 运行时 | Python 3.12.10 embeddable（来源 python.org，经 SHA-256 校验），适用 Python Software Foundation License；许可文本随包位于 `python/LICENSE.txt`。内置的 `websockets` 17.4 与 `pyserial` 3.5 采用 BSD-3-Clause，许可文本分别随包位于 `python/Lib/site-packages/websockets-17.4.dist-info/licenses/LICENSE` 与 `python/Lib/site-packages/pyserial-3.5.dist-info/LICENSE.txt`。 |
| ESP32-P4 预编译烧录镜像 | `firmware/hwayeh-p4-smoke/prebuilt/usb-studio-rev1/` 由 ESP-IDF 5.5.3 构建，内含 ESP-IDF 与 Espressif 托管组件（Apache 2.0）。许可文本随目录附在 `licenses/`；Waveshare 面板/屏幕相关条款见 [LICENSE.waveshare.txt](firmware/hwayeh-p4-smoke/LICENSE.waveshare.txt)。 |

工作室和独立图鉴中均提供署名。随附的 CrossPet 授权原文中，`characters/`、`docs/prompts/` 和 `docs/images/` 是 [CrossPet 上游版本](https://github.com/lokicorvus/crosspet/tree/2b390b0eafc29553b075cba66bf3b3646f91d01e) 的路径。这里的衍生素材位于 [工作室素材目录](output/companion-studio/room/assets/)，其中 [guide](output/companion-studio/room/assets/guide/) 收录图鉴截图。

房间、台词创作参考的公开链接收录于 [guide.json](output/companion-studio/room/guide.json)。部分 PNG 在发布副本中去除了附加元数据，像素保持一致。商标及品牌名称归各自所有者所有。
