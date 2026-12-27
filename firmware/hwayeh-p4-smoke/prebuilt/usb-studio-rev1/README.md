# 通用 USB 工作室固件（ESP32-P4 rev1）

本目录是可直接烧录的预编译镜像，面向 ESP32-P4 **rev1（芯片 v0.1–v1.99）**、16MB Flash、4.3 英寸 DSI 触摸屏和本项目的工作室显示模式。

**不含任何个人配置**：Wi-Fi SSID 留空，因此运行在 USB 串口显示模式；不包含 Wi-Fi 密码、局域网地址或配对码。Wi-Fi 模式需要按 [接线、设置与单片机注意事项](../../WIRING-AND-CAUTIONS.md) 在本机填写自己的配置后重新编译，不能直接使用本目录镜像。

## 文件

| 文件 | 烧录地址 | 说明 |
| --- | --- | --- |
| `bootloader.bin` | `0x2000` | 引导程序 |
| `partition-table.bin` | `0x8000` | 分区表 |
| `hwayeh_p4_smoke.bin` | `0x10000` | 应用固件（ESP-IDF 5.5.3，Studio 显示模式，USB 921600 波特） |
| `flash.ps1` | - | PowerShell 烧录脚本，需要 Python 和 `esptool` |
| `SHA256SUMS.txt` | - | 三个镜像的 SHA-256 校验值 |
| `licenses/` | - | ESP-IDF 与所用 Espressif 托管组件的许可文本（Apache 2.0） |

## 烧录

1. 用数据线把核心板靠近 BOOT/RST 的 USB-C 接到电脑，确认出现 CH343 串口（例如 `COM3`）。
2. 先关闭占用串口的程序（`usb_bridge.py`、串口监视器等）。首次使用建议先备份原 Flash，方法见 [接线、设置与单片机注意事项](../../WIRING-AND-CAUTIONS.md)。
3. 先运行 `.\flash.ps1 -CheckOnly` 核对三个镜像。此命令完全离线，不打开串口。正式写入需要显式指定端口，也会在写入前核验三份 SHA-256。
4. 安装 Python 3.11+ 与 `esptool`（例如在 ESP-IDF 终端中，或 `python -m pip install esptool`），然后在 PowerShell 运行：

```powershell
.\flash.ps1 -Port COM3
```

如果手动调用 esptool，请先校验镜像，再将 COM3 换成实际设备端口。以下命令会写入所列分区。

```powershell
python -m esptool --chip esp32p4 --port COM3 --baud 460800 write_flash `
  --flash_mode dio --flash_size 16MB --flash_freq 80m `
  0x2000 bootloader.bin 0x8000 partition-table.bin 0x10000 hwayeh_p4_smoke.bin
```

或只更新应用分区（保留已有 bootloader/分区表）：

```powershell
python -m esptool --chip esp32p4 --port COM3 --baud 460800 write_flash 0x10000 hwayeh_p4_smoke.bin
```

## 运行（USB 模式）

烧录后断开烧录工具并重新上电/复位。在电脑上用带 `pyserial`、`websockets` 的 Python 运行：

```powershell
python ..\..\usb_bridge.py --port COM3 --studio
```

保持桥接程序运行，然后在工作室页面 `http://127.0.0.1:8765/studio` 连接实时状态，切到「单片机」并点击「投送到实体屏」。USB 桥接与串口监视器不能同时占用同一个 COM 口。

## 校验

```powershell
Get-FileHash .\bootloader.bin, .\partition-table.bin, .\hwayeh_p4_smoke.bin -Algorithm SHA256
Get-Content .\SHA256SUMS.txt
```

## 限制与安全

- 本镜像只适用于 **ESP32-P4 rev1 系列**；rev3 芯片不要使用。
- 烧录和接线前先读 [接线、设置与单片机注意事项](../../WIRING-AND-CAUTIONS.md)。屏幕供电、共地、极性错误都可能损坏硬件。
- 不要把任何含 Wi-Fi 密码、配对码、备份镜像或本机配置的文件上传到仓库或 Issue。
- 预编译镜像由 ESP-IDF 5.5.3 构建，内含 Espressif 组件；对应许可文本随目录附在 `licenses/`，请与镜像一并保留。
