# 本机 AI 状态源与用量账本接入说明

状态服务已接入 `claude`、`gemini`、`hooks` 和用量账本。可以用 `integrations/report_agent.py` 上报状态与汇总数字，在本机状态台的「额度与余额」查看。

- 适配器在服务启动时自动发现，默认每 2 秒轮询一次；适配器只返回 `state`、`text` 等允许字段，`source` 由服务端填写。
- 这三个状态适配器、上报脚本和账本读取器在本机运行，无需联网，也不会自动修改任何 AI 工具的配置文件。独立的账号额度查询与数据范围见 [数据与隐私](../PRIVACY.md)。
- 状态文本是固定通用短语，例如「Claude Code 正在工作」。适配器不会把事件文件里的自定义 `text` 原样透传给界面，也不会读取提示词、工具命令、文件内容或模型隐藏思考用于显示。

## 从网页试玩到第一次真实提醒

1. 在 Windows 上完整解压便携 ZIP，双击 `启动状态台.cmd`，打开[本机工作室](http://127.0.0.1:8765/studio)。网页试玩使用模拟状态，不会连接你的工具。
2. 先接一个工具。Claude Code 用户可按[下方示例](#claude-code-hooks-配置示例)合并 hooks。Codex 用户如需绑定某个对话，请先退出旧状态服务，在启动服务前把本机对话 ID 设为环境变量 `AI_STATE_CODEX_THREAD_ID`。请勿公开该 ID。
3. 在原工具里启动一个小任务，让它先发出状态。打开工作室的「状态栏」，若显示「连接本机 AI」就点它，若已显示「断开连接」则保持连接。列表收起时点「入住设置」展开。工具旁已有序号表示已选中，再点会取消。选好后点「确认入住」，回到「工作室」。遇到权限请求时检查住客气泡，回原工具决定是否允许。

只检测到进程时无法判断是否需要确认。若 Claude Code 提醒没有出现，先查看 `%LOCALAPPDATA%\ai-state-dock\agent-events\claude.json` 是否随任务更新，再核对 hook 命令路径、入住选择和连接状态。

## 数据目录与文件

数据根目录与现有 `local_ai.data_dir()` 一致：

- Windows：`%LOCALAPPDATA%\ai-state-dock`
- 其他系统：`~/.config/ai-state-dock`（Windows 没有设置 `LOCALAPPDATA` 时也使用此回退）

本次新增的文件：

| 路径（相对数据根目录） | 写入方 | 用途 |
| --- | --- | --- |
| `agent-events/claude.json` | `report_agent.py --source claude` | Claude Code 的最近一次状态事件 |
| `agent-events/gemini.json` | `report_agent.py --source gemini` | Gemini CLI 的最近一次状态事件 |
| `agent-events/hooks.json` | `report_agent.py --source hooks` | 通用外部工具桥的最近一次状态事件 |
| `usage-ledger/<source>.json` | `report_agent.py` 或用户自己的脚本 | 每个来源一个用量记录，供 `usage_ledger.snapshot()` 读取 |

可用 `LOCALAPPDATA`（Windows）或临时 `HOME` 配合测试覆盖来隔离数据目录；测试见 [lab/check_agent_sources.py](../lab/check_agent_sources.py)。

## 状态来源

### 通用状态事件格式

`agent-events/<source>.json` 的内容示例：

```json
{
  "source": "claude",
  "state": "busy",
  "observed_at": 1767225600123,
  "text": "Claude Code 正在工作"
}
```

- `observed_at` 是 Unix 毫秒时间戳；`state` 只能是 `idle`、`busy`、`waiting`、`done`、`error`。
- `source` 应与文件名一致。读取时允许旧事件省略 `source`，此时以文件名为准；写了但与文件名不一致则视为损坏并忽略。
- `text` 可选，`report_agent.py` 只写通用短语；适配器使用自己的固定短语，不读取该字段显示。
- 事件文件读取上限 4 KiB，损坏 JSON、非对象、未知状态、缺失或非法时间戳都会被忽略。
- 时间戳比当前时间晚超过 5 分钟视为异常；轻微时钟偏差按新鲜处理。

同一套过期规则用于 `claude`、`gemini` 和 `hooks`（从 `observed_at` 起算）：

| 事件状态 | 保持原状态 | 之后 | 再之后 |
| --- | --- | --- | --- |
| `busy` | 30 秒 | 暂按 `idle` 处理，最多到第 10 分钟 | 事件失效（`None`） |
| `waiting` | 30 分钟 | 暂按 `idle` 处理，最多到第 60 分钟 | 事件失效（`None`） |
| `done` / `error` | 90 秒 | 暂按 `idle` 处理，最多到第 10 分钟 | 事件失效（`None`） |
| `idle` | 24 小时 | — | 事件失效（`None`） |

在表中「暂按 `idle` 处理」的时间段，Claude 和 Gemini 若发现比事件更新的会话证据，会优先使用该证据。仍有效的事件（包括明确上报的 `idle`、`waiting` 和 `error`）保持优先。事件完全失效或文件缺失时，两者尝试本机会话推断，通用 `hooks` 返回 `None`。

### Codex 的状态与额度

优先采用所绑对话的实时状态。没有实时状态时，未绑定对话、日志缺失、没有有效回合事件，或日志已静默至少 120 秒，适配器都会返回 `None`。服务会让旧状态过期。仅含额度记录的日志仍可更新额度，不会让工作室误判 Codex 正在空闲。

### Claude Code（`claude`）

优先级：

1. **本应用的 hook 事件**：`agent-events/claude.json`。这是最准确的来源，要求用户把 `report_agent.py` 挂到 Claude Code 的 hooks 上（见下文）。
2. **只读推断本机 Claude Code 会话**：扫描 `~/.claude/projects/**/*.jsonl`（路径可通过环境变量 `AI_STATE_CLAUDE_HOME` 或 `CLAUDE_CONFIG_DIR` 覆盖）。
3. 两者都没有新鲜信息时返回 `None`，不猜测。

只读推断的限制与规则：

- 只选择最近 6 小时内修改过的 `.jsonl` 文件；目录扫描有次数和时间上限（最多 128 个目录、1500 个文件、8 个候选文件、约 0.35 秒），不跟随符号链接。
- 每个候选文件只读末尾 128 KiB，最多解析末尾 200 条非空记录；截断行、非 UTF-8 行、空文件、无法打开的文件都会被跳过。
- 忽略 `isSidechain: true` 的子代理记录；如果最新文件只有子代理记录，会继续尝试更早的主会话文件。
- 只检查记录类型、`message.content` 中块的类型、`stop_reason`、用户记录的内容是否为空以及文件 mtime；不提取消息正文、工具参数或 `thinking` 文本。
- 最新主会话记录是用户输入（普通输入或 `tool_result`），或 assistant 含 `tool_use` / `stop_reason: "tool_use"`：文件在 120 秒内更新则报 `busy`，否则报 `idle`。
- 最新主会话记录是已结束的 assistant 回复（`stop_reason` 为 `end_turn`、`stop_sequence`、`max_tokens` 或 `refusal`）：文件在 120 秒内更新则报 `done`，否则报 `idle`。
- assistant 没有 `stop_reason` 或出现其他非工具停止原因：文件在 120 秒内更新按 `busy` 处理，否则报 `idle`。
- 文件 mtime 超过 6 小时不参与推断；0 到 6 小时之间且 120 秒内没有更新时通常报 `idle`。

这是**推断，不是确定状态**：例如工具执行很久但会话文件没有新写入、Claude Code 进程已退出、会话文件格式随版本变化，都可能让推断偏早或偏晚。安装 hooks 后以 hook 事件为准。推断不会声称某轮已经成功完成超过 120 秒，避免长期显示 `done`。

### Gemini CLI（`gemini`）

优先级：

1. **本应用的 hook 事件**：`agent-events/gemini.json`。
2. **只读文件修改时间探测**：扫描 `~/.gemini/tmp/<project>/chats/*.json`（覆盖常见的 `session-*.json` 和其他 `*.json`；路径可用 `AI_STATE_GEMINI_HOME` 覆盖）。
3. 文件不存在、超过 6 小时没有写入或无法读取时返回 `None`。

探测规则：

- 最近 25 秒内有写入：`busy`。
- 25 秒前到 6 小时内写过：`idle`（不声称 `done`，因为文件写入时间不能证明上一轮成功完成）。
- 超过 6 小时没有写入或找不到文件：`None`。
- 最多扫描 128 个项目目录、256 个项目条目、每个 `chats` 目录 128 个条目、共 512 个文件，时间预算约 0.30 秒；不读取聊天文件内容，只读取目录项和 mtime。
- 因此损坏 JSON、超大 JSON 文件不会影响状态探测；但这也意味着无法根据对话内容识别「等待确认」等状态，这些状态只能来自 hook 事件。

局限：如果 Gemini CLI 只在整轮结束时才写会话文件，模型思考或长时间工具调用期间可能无法看到 `busy`。不同版本的目录结构也可能不同；当前实现只覆盖 `~/.gemini/tmp/*/chats/*.json` 这一常见布局。**hook 事件优先且更准确；没有验证所有 Gemini CLI 版本的真实写入行为。**

### 通用 hook / 外部上报桥（`hooks`）

- 读取 `agent-events/hooks.json`，字段和过期规则与上面的通用状态事件完全相同。
- 使用单个共享文件，所以多个外部工具同时上报时，**最后一次上报覆盖前一次**，不能同时区分多个工具；需要区分时可改用各自有专用适配器的来源，或让上报方用稳定的事件顺序。
- 适合 Cursor、Windsurf、Trae 或其他能执行命令的工具，只要它们支持在生命周期节点执行外部命令：

```powershell
python integrations/report_agent.py --source hooks --state busy
python integrations/report_agent.py --source hooks --state waiting
python integrations/report_agent.py --source hooks --state done
python integrations/report_agent.py --source hooks --state idle
python integrations/report_agent.py --source hooks --state error
```

本仓库**没有提供也没有测试** Cursor、Windsurf、Trae 的具体 hook 配置，不假定它们的事件名或配置格式与 Claude Code 相同。是否支持命令 hook、在哪些节点触发，需要查阅对应工具自己的文档。Windows 路径含中文或空格时，请给 Python 解释器和脚本路径加引号；如果 `python` 不在 PATH 中，使用解释器完整路径。

## `integrations/report_agent.py`

仅使用 Python 标准库，可独立复制运行（不需要导入本仓库的其他模块）。它把事件和用量都以「临时文件写入后 `os.replace`」的方式原子替换，避免读到半截 JSON。

### Hook 模式（stdin JSON）

作为 Claude Code 命令 hook 使用时，Claude Code 会把 JSON 通过标准输入传给它。脚本根据用途读取以下字段：

- `hook_event_name`：决定状态。
- `notification_type`：仅用来判断 Claude 通知是否需要输入，类型本身不写入事件文件。
- `transcript_path`：仅在 `--source claude` 且未加 `--no-transcript-usage` 时，用于只读提取本轮上下文用量。

状态事件文件仅保存 `source`、`state`、`observed_at` 和固定短语 `text`。不保存或打印提示词、路径和会话 ID。当前支持的状态映射：

| 事件 | 状态 |
| --- | --- |
| `SessionStart`、`UserPromptSubmit`、`PreToolUse`、`PostToolUse`、`PostToolUseFailure`、`PreCompact` | `busy` |
| `PermissionRequest`、需要输入的 Claude `Notification` | `waiting` |
| `Stop` | `done` |
| `SessionEnd` | `idle` |
| `SubagentStop` 和其他未知事件 | 忽略并打印简短提示；不覆盖现有状态 |

使用 `--source claude` 时，仅以下五种有类型的 `Notification` 会触发等待提醒。

- `permission_prompt` 请求授权。
- `elicitation_dialog`、`elicitation_url_dialog` 请求填写表单或打开浏览器。
- `agent_needs_input` 请求输入，`quota_auto_resume_stale` 等待按 Enter 继续。

为兼容旧版，上报中完全缺少 `notification_type` 时仍按 `waiting` 处理。其他显式类型（包括 `idle_prompt` 和 `auth_success`）不更新状态，也不重置之前事件的有效期。显式 `--state` 优先。详见 [Claude Code 通知类型](https://code.claude.com/docs/en/hooks#notification)。`waiting` 超过 30 分钟后暂时降为 `idle`。`SubagentStop` 不代表主会话结束。

防御性行为：

- 空 stdin、损坏 JSON、非对象 JSON、超过 1 MiB 的 stdin、未知 hook 事件：打印简短警告到 stderr，进程返回 0，不写入事件；已有事件和用量保持不变。
- 显式参数错误（例如无效的 `--source`、`--state`、`--limit` 格式）由 `argparse` 返回 2，这是命令行用法错误，不是 hook 输入错误。
- 所有运行时文件错误（包括用量文件解析失败）只会给出简短警告，不会让 hook 挂起或抛未处理异常。
- 可以用 `--state` 绕过 stdin 推断；显式状态优先，但 stdin 中可解析的 Claude `transcript_path` 仍会用于用量（除非 `--no-transcript-usage`）。

### Claude Code hooks 配置示例

下面是按 Claude Code 的 hooks 配置格式整理的**示例**：`hooks` 对象按事件名分组，每个事件是匹配组数组，组内的 `hooks` 数组放命令项（`type` 为 `command`，`command` 为要执行的命令）。Claude Code 会把 hook JSON 自动送到命令的标准输入，不需要在命令里再写重定向。

> 配置文件通常位于用户级 `~/.claude/settings.json` 或项目级 `.claude/settings.json`，不同版本可能有差异，请以本机版本文档或其 hooks 管理界面为准。**本仓库没有在真实 Claude Code 安装上实测这段配置**，请先备份、再手工合并，不要直接覆盖整个文件。

以下假设 Windows 便携包解压到了 `C:\AI-State-Dock`，使用包内的 Python。把两处路径前缀都换成自己的解压目录，保留 JSON 的转义符。源码用户请改用本机 Python 和仓库路径。如果只需要状态，可在每条命令的 `--source claude` 后加 `--no-transcript-usage`。

```json
{
  "hooks": {
    "SessionStart": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "\"C:\\AI-State-Dock\\python\\python.exe\" \"C:\\AI-State-Dock\\integrations\\report_agent.py\" --source claude"
          }
        ]
      }
    ],
    "UserPromptSubmit": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "\"C:\\AI-State-Dock\\python\\python.exe\" \"C:\\AI-State-Dock\\integrations\\report_agent.py\" --source claude"
          }
        ]
      }
    ],
    "PreToolUse": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "\"C:\\AI-State-Dock\\python\\python.exe\" \"C:\\AI-State-Dock\\integrations\\report_agent.py\" --source claude"
          }
        ]
      }
    ],
    "PostToolUse": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "\"C:\\AI-State-Dock\\python\\python.exe\" \"C:\\AI-State-Dock\\integrations\\report_agent.py\" --source claude"
          }
        ]
      }
    ],
    "PermissionRequest": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "\"C:\\AI-State-Dock\\python\\python.exe\" \"C:\\AI-State-Dock\\integrations\\report_agent.py\" --source claude"
          }
        ]
      }
    ],
    "Notification": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "\"C:\\AI-State-Dock\\python\\python.exe\" \"C:\\AI-State-Dock\\integrations\\report_agent.py\" --source claude"
          }
        ]
      }
    ],
    "Stop": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "\"C:\\AI-State-Dock\\python\\python.exe\" \"C:\\AI-State-Dock\\integrations\\report_agent.py\" --source claude"
          }
        ]
      }
    ],
    "SessionEnd": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "\"C:\\AI-State-Dock\\python\\python.exe\" \"C:\\AI-State-Dock\\integrations\\report_agent.py\" --source claude"
          }
        ]
      }
    ]
  }
}
```

操作建议：

1. 先退出/暂停正在使用该配置的 Claude Code 会话（如你的版本需要），复制备份 `settings.json`。
2. 只把上述你需要的**事件项**合并进已有的 `"hooks"` 对象；保留原本其他 hooks、其他设置和已有事件项，不要覆盖整个 `settings.json`。
3. 若你的版本支持 `PostToolUseFailure` 或 `PreCompact`，也可以给它们加同样的命令；脚本已能识别这些事件。
4. 在解压目录的 PowerShell 中运行 `.\python\python.exe -B .\integrations\report_agent.py --help` 检查路径。这条命令只显示帮助。重新打开 Claude Code 并做一个小任务，确认 `agent-events/claude.json` 随任务更新。若配置入口或事件名不同，按本机版本文档调整 JSON 结构。

### 用量上报（命令行）

`report_agent.py` 同时是手动上报 CLI。常用选项：

```text
--today-input N --today-output N
--today-cache-read N --today-cache-write N
--cost-usd X
--context-used N --context-limit N
--limit "NAME=USED_PERCENT[:RESET_UNIX]"   # 可重复
--usage-json '<JSON 对象>'
--label TEXT --account TEXT --model TEXT
--no-transcript-usage
```

- `--today-*` 和 `--cost-usd` 是调用方给出的今日**累计值**。按本机自然日统计。跨日后读取和合并写入都会清零旧的 `today`，新一天的首次上报只填入本次提供的数值。
- `--limit` 每次出现都会替换整个 `limits` 列表；名称和百分比用 `=` 分隔，可选的 `:RESET_UNIX` 是 Unix **秒**时间戳（不是毫秒）。可重复传入多个额度。
- 写入采用**按字段合并**。未传字段保留原有有效值，显式传 `0` 可以清零。`--usage-json` 的字段覆盖旧值，显式命令行字段再覆盖 `--usage-json`。超过 48 小时未更新的记录只继承显示名称、账号标签、模型名和上下文上限。
- 事件文件和用量文件都采用临时文件 + 原子替换，但没有跨进程锁；同一来源的多个进程同时上报时，最后一次替换者生效，需要严格累计的调用方应自行串行化。
- `observed_at` 总是由 CLI 写入当前时间（毫秒），`source` 取 `--source`，`label` 在未提供时按来源使用 `Claude Code`、`Gemini CLI`、`外部工具` 或来源名本身。
- `--context-limit` 未提供且没有旧值时，只要写入了上下文已用值（包括从 transcript 推断），默认按 `200000` 处理；显式传 `0` 会保留为 0（此时无法计算百分比）。后续只更新已用值时会保留原上限，包括显式设定的 `0`。
- 上下文用量或额度只写调用方给的数字；`usage_ledger.py` 负责计算百分比和告警。

PowerShell 下可以用变量传 JSON，避免引号转义问题：

```powershell
$usage = '{"label":"我的工具","model":"example-model","today":{"input_tokens":1200,"output_tokens":300,"cache_read_tokens":40000,"cache_write_tokens":2000,"cost_usd":0.0123},"context":{"used_tokens":48000,"limit_tokens":200000},"limits":[{"name":"5h","used_percent":42.5,"resets_at":null}]}'
& "C:\Python312\python.exe" -B "<仓库目录>\integrations\report_agent.py" --source hooks --state busy --usage-json $usage
```

或者使用逐项参数：

```powershell
& "C:\Python312\python.exe" -B "<仓库目录>\integrations\report_agent.py" --source hooks --state busy --today-input 1200 --today-output 300 --today-cache-read 40000 --today-cache-write 2000 --cost-usd 0.0123 --context-used 48000 --context-limit 200000 --limit "5h=42.5"
```

在 `cmd.exe` 中，`--usage-json` 后面的 JSON 需要用双引号包住，并把内部双引号写成 `\"`；PowerShell 示例更省事。路径含中文或空格时，Python 解释器和脚本路径都必须加引号。

#### 从 Claude transcript 提取上下文（默认开启）

当 `--source claude` 且 stdin JSON 包含 `transcript_path` 时，脚本会只读该文件的末尾（最多 256 KiB、末尾 400 条记录）：

- 从后往前查找最后一条带有 `message.usage` 的主会话 assistant 记录，忽略 `isSidechain` 子代理记录。
- `context.used_tokens = input_tokens + cache_read_input_tokens + cache_creation_input_tokens + output_tokens`。
- `model` 取该条记录的 `message.model`（缺失时尝试记录级 `model`）。
- 上限优先使用 `--context-limit`，否则保留已设置的上限（包括 `0`）。首次写入上下文用量且上限从未设置时才默认取 `200000`。
- 只更新 `context` 和 `model`，**不会把最后一条消息的 token 数当作「今日累计」写入 `today`**；`today` 仍需要由明确的累计上报提供，避免生成误导性的日用量。
- transcript 缺失、被占用、截断、没有 assistant usage 等情况直接跳过，不报错，也不清除已有用量记录。
- 加 `--no-transcript-usage` 可完全关闭该读取。

### 用量文件格式

`usage-ledger/<source>.json` 示例（也是 `--usage-json` 接受的主要结构）：

```json
{
  "source": "hooks",
  "label": "我的工具",
  "account": "可选账号标签",
  "observed_at": 1767225600123,
  "model": "example-model",
  "today": {
    "input_tokens": 1200,
    "output_tokens": 300,
    "cache_read_tokens": 40000,
    "cache_write_tokens": 2000,
    "cost_usd": 0.0123
  },
  "context": {
    "used_tokens": 48000,
    "limit_tokens": 200000
  },
  "limits": [
    {"name": "5h", "used_percent": 42.5, "resets_at": null}
  ]
}
```

- 文件名 `<source>.json` 必须与 JSON 里的 `source` 一致；文件改名或来源不一致时账本会忽略该文件。
- `observed_at` 是毫秒时间戳；超过 48 小时或比当前时间晚超过 5 分钟的记录会被忽略。缺失 `observed_at` 也视为损坏并忽略。
- 其他缺失字段有默认值：`label` 回退为来源名，`account`/`model` 为空字符串，`today` 计数为 0，`context` 为 0，`limits` 为空；账本会重新计算百分比和告警，不信任文件中的这些派生值。
- `resets_at` 是 Unix 秒时间戳。达到重置时刻的旧窗口会从快照和后续上报中剔除，避免把上一次的告警延续到新窗口。未知重置时间请传 `null` 或省略。
- `today.cost_usd` 只显示，不设任何阈值告警。
- `--usage-json` 支持上述嵌套结构；也接受顶层 `input_tokens`/`output_tokens`/`cache_read_tokens`/`cache_write_tokens`/`cost_usd`、`context_used`/`context_limit` 这类简写（`cache_read_input_tokens`、`cache_creation_input_tokens` 作为别名也可识别）。`source` 字段若存在必须与 `--source` 一致，否则整个 `--usage-json` 会被忽略并打印警告。

## `usage_ledger.py`

对外接口：

```python
import usage_ledger

ledger = usage_ledger.snapshot()
```

`snapshot()` 只读 `<数据根目录>/usage-ledger/*.json`，不创建目录、不写文件、不联网。每条记录最多读 64 KiB，目录条目最多检查 256 个，按修改时间取最新的一批，最终最多返回 64 个有效来源；格式错误、来源不匹配、过期/未来时间、超出大小限制的文件都被忽略，不会抛异常。返回结构固定为：

```json
{
  "sources": [
    {
      "source": "claude",
      "label": "Claude Code",
      "account": "",
      "observed_at": 1767225600123,
      "model": "claude-example",
      "today": {
        "input_tokens": 1000,
        "output_tokens": 200,
        "cache_read_tokens": 3000,
        "cache_write_tokens": 500,
        "cost_usd": 1.25
      },
      "context": {"used_tokens": 164000, "limit_tokens": 200000, "percent": 82.0},
      "limits": [{"name": "weekly", "used_percent": 95.0, "resets_at": null}],
      "alerts": [
        {"level": "warn", "text": "上下文已用 82%"},
        {"level": "warn", "text": "额度已用 95%"}
      ]
    }
  ],
  "alerts": [
    {"level": "warn", "text": "Claude Code：上下文已用 82%"},
    {"level": "warn", "text": "Claude Code：额度已用 95%"}
  ],
  "updated_at": 1767225605000
}
```

规则：

- `sources` 按 `source` 名字排序，`updated_at` 是本次 `snapshot()` 调用时的毫秒时间。
- `context.percent = used_tokens / limit_tokens * 100`，结果四舍五入到 1 位小数并 clamp 到 `0..100`；`limit_tokens` 为 0 时 `percent` 为 `0`。阈值判断使用这个对外的 `percent`。
- 来源内告警顺序：先上下文，再按 `limits` 顺序；高于最高阈值时只生成最高等级的一条。同一来源相同 `level + text` 的告警去重。
- 阈值：

| 指标 | `warn` | `critical` |
| --- | --- | --- |
| `context.percent` | `>= 80` | `>= 95` |
| `limit.used_percent` | `>= 90` | `>= 100` |
| `today.cost_usd` | 不告警 | 不告警 |

- 每个来源最多保留 12 个 `limits`、8 条 `alerts`；顶层 `alerts` 是每个来源告警前若干条按来源聚合，文本前加 `label：` 前缀，总共最多 32 条。`sources[].alerts` 中的文本不带来源前缀。
- 告警文本为中性中文，例如 「上下文已用 82%」「额度已用 95%」；不会包含提示词、路径或文件内容。
- 账本只做汇总和告警，不持久化派生告警；告警每次由当前数据重新计算。

`snapshot(usage_dir=...)` 还接受一个可选的账本目录路径，主要供离线测试使用；正常调用无参数即可。

## 隐私与数据边界

- 事件文件只存 `source`、`state`、`observed_at` 和固定通用短语 `text`；不存 prompt、`cwd`、`session_id`、工具命令、命令行或输出。
- `usage-ledger` 在本机存储聚合 token 计数、费用、上下文用量、额度百分比、模型名、显示标签和可选账号标签。标签会显示在本机状态台，建议只填匿名别名。
- 状态台从本机 `/usage` 读取账本，`/local-ai` 也包含这份本机快照。启用 MCP 后，`read_ai_snapshot` 向调用方提供客户端、状态、Codex 额度和 DeepSeek 余额。无论是否指定来源，都不会把用量账本转发给 MCP 客户端。
- `report_agent.py` 在 hook 模式下会从 stdin 接收完整 JSON（其中可能含提示词），但内存中只取 `hook_event_name` 和 `transcript_path`；其余字段不解析、不落盘、不打印。
- Claude 会话推断只读记录结构和用量计数；不会把消息正文或 `thinking` 内容作为状态文本，也不读取模型隐藏思考。`report_agent.py` 的 transcript 用量提取只读取最后一条 assistant 的 `usage` 和 `model`。
- 所有读取都有字节数、文件数或时间预算限制；文件被其他程序占用、损坏或不可读时返回 `None` 或跳过，不阻塞服务轮询。
- 本实现不自动安装 hook，不自动修改 `~/.claude/settings.json`、项目设置或其他工具配置，也不写入仓库内的数据文件。默认数据目录在用户本地目录中，请勿把 `agent-events`、`usage-ledger` 或真实会话目录提交到版本库（`.gitignore` 已有通用忽略规则，但仍建议提交前检查文件清单）。
- `label`、`account`、`model` 是显示用途的显式字段；请不要把密钥、提示词或私有路径放进去。

## 局限与验证

已通过离线测试验证的行为：

- hook 事件新鲜 → `busy`；`busy` 超时 → `idle`/`None`；`waiting` 保留 20 分钟仍为 `waiting`；`done`/`error` 超时后不再停留；损坏、遗漏字段、错误来源、超大事件文件不会抛异常。
- Claude 合成 JSONL：用户输入/工具调用 → `busy`，最终回答 → `done`，文件过期 → `idle`/`None`；忽略 `isSidechain`；截断行、非 UTF-8、空文件、超大文件、模拟文件占用均不崩溃。
- Gemini 合成 `chats/*.json`：最近写入 → `busy`，1 分钟前或 2 小时前 → `idle`，7 小时前/缺失 → `None`；内容损坏不影响 mtime 探测。
- 通用 `hooks` 桥及 `report_agent.py` 的 Claude stdin 事件映射；事件/用量文件不包含测试用提示词、cwd、会话 ID 或 transcript 路径。
- 用量账本的缺失字段默认值、上下文百分比 clamp、上下文/额度阈值与告警文案、坏文件/超大文件/过期/未来记录忽略、来源数上限和告警条数上限。
- 无绑定及缺失日志的 Codex、只有额度的日志、过期事件与新会话的优先级、跨年和过期额度窗口、显式为零的上下文上限以及 MCP 输出范围。
- 路径包含中文和空格的临时目录。

测试命令（不会读取真实用户会话）：

```powershell
python -B lab/check_agent_sources.py
```

真实工具边界：

- **没有在真实 Claude Code、Gemini CLI 或任何 Cursor/Windsurf/Trae 安装上实测**。真实工具版本可能改变会话文件位置、JSONL 字段、hooks 配置格式或 shell 环境；本仓库的测试使用合成数据，只验证本实现的解析和防御行为。
- Claude transcript 推断和 Gemini mtime 探测都是启发式，不能替代 hook。强烈建议为 Claude Code 配置 hooks；Gemini CLI 是否提供可用的命令 hook 需按其本机版本自行确认。
- 通用 `hooks` 桥只有一份共享状态；它不知道具体是哪一个外部工具，显示文本也是通用短语。
