#!/usr/bin/env python3
"""Report local AI status and aggregate usage without sending anything off-device.

This script is intentionally standard-library only. It can be used as a hook
command (the hook JSON arrives on stdin) or as a small manual reporting CLI.
Only status, a generic phrase, aggregate counts, model name, and configured
labels are written; prompts, paths, commands, and transcript text are not.
"""

from __future__ import annotations

import argparse
import json
import locale
import math
import os
from pathlib import Path
import re
import sys
import tempfile
import time


STATES = ("idle", "busy", "waiting", "done", "error")
SOURCE_PATTERN = re.compile(r"[a-z0-9][a-z0-9._-]{0,47}\Z")

MAX_STDIN_BYTES = 1024 * 1024
MAX_USAGE_FILE_BYTES = 64 * 1024
MAX_USAGE_AGE_MS = 48 * 60 * 60 * 1000
FUTURE_TOLERANCE_MS = 5 * 60 * 1000
MAX_USAGE_JSON_CHARS = 64 * 1024
MAX_TRANSCRIPT_TAIL_BYTES = 256 * 1024
MAX_TRANSCRIPT_RECORDS = 400
MAX_COUNT = (1 << 53) - 1
MAX_COST_USD = 1e12
MAX_USED_PERCENT = 1_000_000.0
MAX_LIMIT_RESET = 253402300800
MAX_LIMITS = 12
DEFAULT_CONTEXT_LIMIT = 200000

LABELS = {
    "claude": "Claude Code",
    "gemini": "Gemini CLI",
    "hooks": "外部工具",
}
STATE_PHRASES = {
    "idle": "空闲",
    "busy": "正在工作",
    "waiting": "等待确认或输入",
    "done": "本轮已结束",
    "error": "报告异常",
}

# Claude Code hook payload event names. SubagentStop and unknown events are
# deliberately ignored: they do not reliably describe the main session's state.
CLAUDE_HOOK_STATES = {
    "SessionStart": "busy",
    "UserPromptSubmit": "busy",
    "PreToolUse": "busy",
    "PostToolUse": "busy",
    "PostToolUseFailure": "busy",
    "PreCompact": "busy",
    "Notification": "waiting",
    "PermissionRequest": "waiting",
    "Stop": "done",
    "SessionEnd": "idle",
}

# Only these typed Claude notifications indicate a concrete request for input.
# Older hooks may omit the type entirely. Preserve their historical behaviour.
CLAUDE_INPUT_NOTIFICATIONS = frozenset((
    "permission_prompt", "elicitation_dialog", "elicitation_url_dialog",
    "agent_needs_input", "quota_auto_resume_stale",
))

TODAY_CANONICAL = {
    "input_tokens": ("input_tokens",),
    "output_tokens": ("output_tokens",),
    "cache_read_tokens": ("cache_read_tokens", "cache_read_input_tokens"),
    "cache_write_tokens": ("cache_write_tokens", "cache_creation_input_tokens"),
    "cost_usd": ("cost_usd",),
}


def _warn(message: str) -> None:
    try:
        print(f"report_agent: {message}", file=sys.stderr)
    except Exception:
        pass


def _default_label(source: str) -> str:
    return LABELS.get(source, source)


def _clean_text(value, max_length: int, fallback: str = "") -> str:
    if not isinstance(value, str):
        return fallback
    value = value.encode("utf-8", "ignore").decode("utf-8")
    value = "".join(ch if ch.isprintable() else " " for ch in value)
    value = " ".join(value.split())
    value = value[:max_length].strip()
    return value or fallback


def _plain_number(value) -> float | None:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    try:
        number = float(value)
    except (OverflowError, ValueError):
        return None
    return number if math.isfinite(number) else None


def _plain_count(value) -> int | None:
    number = _plain_number(value)
    if number is None or number < 0:
        return None
    return min(int(number), MAX_COUNT)


def _plain_cost(value) -> float | None:
    number = _plain_number(value)
    if number is None or number < 0:
        return None
    return round(min(number, MAX_COST_USD), 6)


def _plain_percent(value) -> float | None:
    number = _plain_number(value)
    if number is None or number < 0 or number > MAX_USED_PERCENT:
        return None
    return round(number, 1)


def _parse_count_arg(text: str) -> int:
    try:
        value = int(text)
    except (TypeError, ValueError):
        raise argparse.ArgumentTypeError("需要一个非负整数") from None
    if value < 0 or value > MAX_COUNT:
        raise argparse.ArgumentTypeError("数值超出允许范围")
    return value


def _parse_cost_arg(text: str) -> float:
    try:
        value = float(text)
    except (TypeError, ValueError):
        raise argparse.ArgumentTypeError("需要一个非负数值") from None
    if not math.isfinite(value) or value < 0 or value > MAX_COST_USD:
        raise argparse.ArgumentTypeError("数值超出允许范围")
    return round(value, 6)


def _parse_source_arg(text: str) -> str:
    source = text.strip().lower()
    if not SOURCE_PATTERN.fullmatch(source):
        raise argparse.ArgumentTypeError("source 只能包含小写字母、数字、点、下划线和连字符，最长 48 个字符")
    return source


def _parse_limit_arg(text: str) -> dict:
    name, separator, payload = text.partition("=")
    if not separator:
        raise argparse.ArgumentTypeError("--limit 格式应为 NAME=USED_PERCENT 或 NAME=USED_PERCENT:RESET_UNIX")
    name = _clean_text(name, 64)
    if not name:
        raise argparse.ArgumentTypeError("--limit 缺少额度名称")
    used_text, reset_separator, reset_text = payload.partition(":")
    try:
        used_number = float(used_text)
    except (TypeError, ValueError):
        raise argparse.ArgumentTypeError("used_percent 必须是 0 到 1000000 之间的数值") from None
    used = _plain_percent(used_number)
    if used is None:
        raise argparse.ArgumentTypeError("used_percent 必须是 0 到 1000000 之间的数值")
    reset = None
    if reset_separator and reset_text.strip():
        try:
            reset = int(reset_text.strip())
        except ValueError:
            raise argparse.ArgumentTypeError("reset_unix 必须是 Unix 秒时间戳") from None
        if not 0 <= reset <= MAX_LIMIT_RESET:
            raise argparse.ArgumentTypeError("reset_unix 超出允许范围")
    return {"name": name, "used_percent": used, "resets_at": reset}


def _data_directory() -> Path:
    # Same resolution as local_ai.data_dir(), duplicated so this file remains
    # self-contained when a user points their hook at just this script.
    return Path(os.environ.get("LOCALAPPDATA") or Path.home() / ".config") / "ai-state-dock"


def _atomic_write_json(path: Path, payload: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, temporary_name = tempfile.mkstemp(prefix=f".{path.name}.", suffix=".tmp", dir=str(path.parent))
    try:
        with os.fdopen(fd, "w", encoding="utf-8", newline="\n") as file:
            json.dump(payload, file, ensure_ascii=False, separators=(",", ":"))
            file.write("\n")
        os.replace(temporary_name, path)
    except Exception:
        try:
            os.unlink(temporary_name)
        except OSError:
            pass
        raise


def _stdin_is_tty() -> bool:
    try:
        return bool(sys.stdin and sys.stdin.isatty())
    except Exception:
        return False


def _decode_stdin_json(raw: bytes) -> str:
    if raw.startswith((b"\xff\xfe", b"\xfe\xff")):
        return raw.decode("utf-16")
    try:
        return raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        # Windows PowerShell 5 may pipe text through the console/OEM code page.
        encoding = locale.getpreferredencoding(False) or "utf-8"
        return raw.decode(encoding)


def _looks_like_usage_input(args: argparse.Namespace) -> bool:
    return any((
        args.today_input is not None,
        args.today_output is not None,
        args.today_cache_read is not None,
        args.today_cache_write is not None,
        args.cost_usd is not None,
        args.context_used is not None,
        args.context_limit is not None,
        args.limits is not None,
        args.usage_json is not None,
        args.label is not None,
        args.account is not None,
        args.model is not None,
    ))


def _generic_text(source: str, state: str) -> str:
    return f"{_default_label(source)} {STATE_PHRASES[state]}"


def _normalize_limits(raw) -> list[dict]:
    limits: list[dict] = []
    if not isinstance(raw, list):
        return limits
    for index, item in enumerate(raw):
        if len(limits) >= MAX_LIMITS:
            break
        if not isinstance(item, dict):
            continue
        used = _plain_percent(item.get("used_percent"))
        if used is None:
            continue
        name = _clean_text(item.get("name"), 64, f"额度{index + 1}")
        reset = item.get("resets_at")
        if type(reset) is not int or not 0 <= reset <= MAX_LIMIT_RESET:
            reset = None
        limits.append({"name": name, "used_percent": used, "resets_at": reset})
    return limits


def _apply_fields(base: dict, obj: dict, source: str) -> set[str]:
    """Overlay known fields from obj onto base and return touched logical keys."""
    touched: set[str] = set()

    for key in ("label", "account", "model"):
        if key in obj and isinstance(obj[key], str):
            fallback = _default_label(source) if key == "label" else ""
            base[key] = _clean_text(obj[key], 80, fallback)
            touched.add(key)

    nested_today = obj.get("today") if isinstance(obj.get("today"), dict) else {}
    for canonical, names in TODAY_CANONICAL.items():
        for container in (nested_today, obj):
            for name in names:
                if name not in container:
                    continue
                value = container[name]
                if canonical == "cost_usd":
                    parsed = _plain_cost(value)
                    if parsed is None:
                        continue
                    base["today"][canonical] = parsed
                else:
                    parsed = _plain_count(value)
                    if parsed is None:
                        continue
                    base["today"][canonical] = parsed
                touched.add(f"today.{canonical}")
                break

    nested_context = obj.get("context") if isinstance(obj.get("context"), dict) else {}
    for container in (nested_context, obj):
        for canonical, aliases in (("used_tokens", ("used_tokens", "context_used")),
                                   ("limit_tokens", ("limit_tokens", "context_limit"))):
            for name in aliases:
                if name not in container:
                    continue
                parsed = _plain_count(container[name])
                if parsed is None:
                    continue
                base["context"][canonical] = parsed
                touched.add(f"context.{canonical}")
                break

    if "limits" in obj and isinstance(obj["limits"], list):
        base["limits"] = _normalize_limits(obj["limits"])
        touched.add("limits")

    return touched


def _load_existing_usage(path: Path) -> dict | None:
    try:
        with path.open("rb") as file:
            raw = file.read(MAX_USAGE_FILE_BYTES + 1)
        if len(raw) > MAX_USAGE_FILE_BYTES:
            return None
        value = json.loads(raw.decode("utf-8-sig"))
    except (OSError, ValueError, TypeError, RecursionError, UnicodeError):
        return None
    return value if isinstance(value, dict) else None


def _extract_transcript_usage(transcript_path) -> tuple[int, str] | None:
    """Read the tail of a Claude transcript and return (context tokens, model).

    Only usage counters and the model identifier are extracted. Message text,
    tool inputs, paths inside the transcript, and sidechain records are ignored.
    """
    if not isinstance(transcript_path, str) or not transcript_path or len(transcript_path) > 32768:
        return None
    try:
        with Path(transcript_path).open("rb") as file:
            info = os.fstat(file.fileno())
            if info.st_size <= 0:
                return None
            file.seek(max(0, info.st_size - MAX_TRANSCRIPT_TAIL_BYTES))
            raw = file.read(MAX_TRANSCRIPT_TAIL_BYTES)
    except (OSError, ValueError, OverflowError):
        return None

    lines = raw.splitlines()
    if len(lines) > MAX_TRANSCRIPT_RECORDS:
        lines = lines[-MAX_TRANSCRIPT_RECORDS:]
    for line in reversed(lines):
        line = line.strip()
        if not line:
            continue
        try:
            record = json.loads(line)
        except (ValueError, TypeError, RecursionError):
            continue
        if not isinstance(record, dict):
            continue
        if record.get("isSidechain") is True or str(record.get("isSidechain", "")).lower() == "true":
            continue
        message = record.get("message")
        if not isinstance(message, dict):
            continue
        is_assistant = record.get("type") == "assistant" or message.get("role") == "assistant"
        if not is_assistant:
            continue
        if record.get("type") == "user" or message.get("role") == "user":
            continue
        usage = message.get("usage")
        if not isinstance(usage, dict):
            continue
        counts = []
        for key in ("input_tokens", "output_tokens",
                    "cache_read_input_tokens", "cache_creation_input_tokens"):
            if key in usage:
                value = _plain_count(usage.get(key))
                if value is not None:
                    counts.append(value)
        if not counts:
            continue
        model = ""
        if isinstance(message.get("model"), str):
            model = _clean_text(message.get("model"), 80)
        elif isinstance(record.get("model"), str):
            model = _clean_text(record.get("model"), 80)
        return min(sum(counts), MAX_COUNT), model
    return None


def _apply_usage_json(base: dict, raw, source: str) -> set[str]:
    if not isinstance(raw, str) or len(raw) > MAX_USAGE_JSON_CHARS:
        _warn("--usage-json 过大或格式无效，已忽略。")
        return set()
    try:
        obj = json.loads(raw)
    except (ValueError, TypeError, RecursionError):
        _warn("--usage-json 不是有效的 JSON，已忽略。")
        return set()
    if not isinstance(obj, dict):
        _warn("--usage-json 必须是 JSON 对象，已忽略。")
        return set()
    declared = obj.get("source")
    if declared is not None and declared != source:
        _warn("--usage-json 的 source 与 --source 不一致，已忽略。")
        return set()
    return _apply_fields(base, obj, source)


def _apply_usage_flags(base: dict, args: argparse.Namespace) -> set[str]:
    touched: set[str] = set()
    flag_values = (
        ("today_input", "today", "input_tokens"),
        ("today_output", "today", "output_tokens"),
        ("today_cache_read", "today", "cache_read_tokens"),
        ("today_cache_write", "today", "cache_write_tokens"),
    )
    for attribute, section, key in flag_values:
        value = getattr(args, attribute)
        if value is None:
            continue
        base[section][key] = value
        touched.add(f"{section}.{key}")
    if args.cost_usd is not None:
        base["today"]["cost_usd"] = args.cost_usd
        touched.add("today.cost_usd")
    if args.context_used is not None:
        base["context"]["used_tokens"] = args.context_used
        touched.add("context.used_tokens")
    if args.context_limit is not None:
        base["context"]["limit_tokens"] = args.context_limit
        touched.add("context.limit_tokens")
    if args.limits is not None:
        base["limits"] = _normalize_limits(args.limits)
        touched.add("limits")
    if args.label is not None:
        base["label"] = _clean_text(args.label, 80, _default_label(args.source))
        touched.add("label")
    if args.account is not None:
        base["account"] = _clean_text(args.account, 80)
        touched.add("account")
    if args.model is not None:
        base["model"] = _clean_text(args.model, 80)
        touched.add("model")
    return touched


def _process_usage(args: argparse.Namespace, source: str, now_ms: int, payload: dict | None) -> None:
    explicit = _looks_like_usage_input(args)
    transcript = None
    if not args.no_transcript_usage and source == "claude" and isinstance(payload, dict):
        transcript_path = payload.get("transcript_path")
        if isinstance(transcript_path, str) and transcript_path.strip():
            transcript = _extract_transcript_usage(transcript_path)
    if not explicit and transcript is None:
        return

    usage_path = _data_directory() / "usage-ledger" / f"{source}.json"
    base = {
        "label": _default_label(source),
        "account": "",
        "model": "",
        "today": {
            "input_tokens": 0,
            "output_tokens": 0,
            "cache_read_tokens": 0,
            "cache_write_tokens": 0,
            "cost_usd": 0.0,
        },
        # No value yet is distinct from an explicit zero (unknown limit).
        "context": {"used_tokens": 0},
        "limits": [],
    }
    existing = _load_existing_usage(usage_path)
    if isinstance(existing, dict):
        declared = existing.get("source")
        if declared is None or declared == source:
            observed = existing.get("observed_at")
            fresh = (type(observed) is int and observed > 0
                     and -FUTURE_TOLERANCE_MS <= now_ms - observed <= MAX_USAGE_AGE_MS)
            if not fresh:
                # An unrelated update must not revive stale usage or alerts.
                # Preserve names and a configured context ceiling, not counters.
                context = existing.get("context")
                existing = {k: existing[k] for k in ("label", "account", "model") if k in existing}
                if isinstance(context, dict) and "limit_tokens" in context:
                    existing["context"] = {"limit_tokens": context["limit_tokens"]}
            elif time.localtime(observed // 1000)[:3] != time.localtime(now_ms // 1000)[:3]:
                # Also exclude flat input_tokens/cost_usd aliases from old snapshots.
                existing = {k: existing[k] for k in ("label", "account", "model", "context", "limits")
                            if k in existing}
            _apply_fields(base, existing, source)

    touched: set[str] = set()
    changed = False
    if transcript is not None:
        used_tokens, model = transcript
        base["context"]["used_tokens"] = used_tokens
        touched.add("context.used_tokens")
        if model:
            base["model"] = model
            touched.add("model")
        changed = True
    if args.usage_json is not None:
        json_touched = _apply_usage_json(base, args.usage_json, source)
        touched.update(json_touched)
        changed = changed or bool(json_touched)
    flag_touched = _apply_usage_flags(base, args)
    touched.update(flag_touched)
    changed = changed or bool(flag_touched)

    if "limit_tokens" not in base["context"] and "context.used_tokens" in touched:
        base["context"]["limit_tokens"] = DEFAULT_CONTEXT_LIMIT
        touched.add("context.limit_tokens")
        changed = True
    if not changed:
        return

    record = {
        "source": source,
        "label": base["label"] or _default_label(source),
        "account": base["account"],
        "observed_at": now_ms,
        "model": base["model"],
        "today": {key: base["today"][key] for key in TODAY_CANONICAL},
        "context": base["context"],
        "limits": [limit for limit in _normalize_limits(base["limits"])
                   if limit["resets_at"] is None or limit["resets_at"] * 1000 > now_ms],
    }
    try:
        _atomic_write_json(usage_path, record)
    except Exception:
        _warn("无法写入用量记录。")


def _build_parser() -> argparse.ArgumentParser:
    epilog = "\n".join((
        "示例：",
        "  # Claude Code hook：stdin 传入 hook JSON，--source 默认 claude",
        "  python integrations/report_agent.py --source claude",
        "  # 手动/通用 hook 上报状态",
        "  python integrations/report_agent.py --source hooks --state busy",
        "  # 今日累计按本机自然日清零。已过重置时间的额度窗口自动移除。",
        "  python integrations/report_agent.py --source hooks --today-input 1200 --today-output 300 --cost-usd 0.012 --context-used 48000 --limit \"每周=42\"",
        "  # Claude hook stdin 带 transcript_path 时默认只读解析最后一条 assistant usage；",
        "  # 用 --context-limit 覆盖默认 200000，或用 --no-transcript-usage 关闭。",
    ))
    parser = argparse.ArgumentParser(
        description="向 AI State Dock 上报本机 AI 状态与聚合用量（只写本机数据目录）。",
        epilog=epilog,
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    parser.add_argument("--source", type=_parse_source_arg, default="claude",
                        help="来源名，默认 claude；通用 hook 桥请用 hooks；也用于 usage-ledger 文件名")
    parser.add_argument("--state", choices=STATES, help="显式状态；不传时从 stdin 的 Claude hook JSON 推断")
    parser.add_argument("--today-input", type=_parse_count_arg, metavar="N", help="今日 input tokens 累计值")
    parser.add_argument("--today-output", type=_parse_count_arg, metavar="N", help="今日 output tokens 累计值")
    parser.add_argument("--today-cache-read", type=_parse_count_arg, metavar="N", help="今日 cache read tokens 累计值")
    parser.add_argument("--today-cache-write", type=_parse_count_arg, metavar="N", help="今日 cache write tokens 累计值")
    parser.add_argument("--cost-usd", type=_parse_cost_arg, metavar="X", help="今日费用（美元，仅显示）")
    parser.add_argument("--context-used", type=_parse_count_arg, metavar="N", help="当前上下文已用 tokens")
    parser.add_argument("--context-limit", type=_parse_count_arg, metavar="N",
                        help="上下文上限 tokens，首次记录用量时默认 200000，设为 0 后保持未知")
    parser.add_argument("--limit", dest="limits", action="append", type=_parse_limit_arg,
                        metavar="NAME=USED[:RESET_UNIX]",
                        help="额度名称=已用百分比[:重置 Unix 秒]；可重复，每次出现会替换整个额度列表")
    parser.add_argument("--usage-json", metavar="JSON", help="用一个 JSON 对象合并写入用量字段")
    parser.add_argument("--label", help="显示名称（如 Claude Code）")
    parser.add_argument("--account", help="本机保存和显示的账号标签（可选，请使用匿名别名）")
    parser.add_argument("--model", help="模型名（可选）")
    parser.add_argument("--no-transcript-usage", action="store_true",
                        help="不读取 Claude hook stdin 中的 transcript_path")
    return parser


def main(argv=None) -> int:
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(errors="replace")
        except (AttributeError, ValueError, OSError):
            pass
    parser = _build_parser()
    args = parser.parse_args(argv)
    source = args.source
    now_ms = int(time.time() * 1000)
    tty = _stdin_is_tty()
    raw_stdin = b""
    if not tty:
        try:
            raw_stdin = sys.stdin.buffer.read(MAX_STDIN_BYTES + 1)
        except Exception:
            _warn("无法读取标准输入，已忽略。")

    payload: dict | None = None
    if len(raw_stdin) > MAX_STDIN_BYTES:
        _warn("标准输入超过大小上限，已忽略。")
        raw_stdin = b""
    elif raw_stdin:
        decode_failed = False
        try:
            value = json.loads(_decode_stdin_json(raw_stdin))
        except (ValueError, TypeError, RecursionError):
            _warn("标准输入不是有效的 JSON，已忽略。")
            value = None
            decode_failed = True
        if not decode_failed:
            if isinstance(value, dict):
                payload = value
            else:
                _warn("标准输入不是 JSON 对象，已忽略。")

    state = args.state
    if state is None and isinstance(payload, dict):
        event_name = payload.get("hook_event_name")
        mapped = CLAUDE_HOOK_STATES.get(event_name) if isinstance(event_name, str) else None
        if source == "claude" and event_name == "Notification" and "notification_type" in payload:
            kind = payload["notification_type"]
            # Leave unrelated signals and their expiration untouched. Explicit
            # --state takes precedence and usage handling remains independent.
            if isinstance(kind, str) and kind in CLAUDE_INPUT_NOTIFICATIONS:
                state = mapped
        elif mapped is not None:
            state = mapped
        else:
            _warn("未识别的 hook 事件，未写入状态。")

    if state is not None:
        event = {
            "source": source,
            "state": state,
            "observed_at": now_ms,
            "text": _generic_text(source, state),
        }
        try:
            _atomic_write_json(_data_directory() / "agent-events" / f"{source}.json", event)
        except Exception:
            _warn("无法写入状态事件。")
    elif args.state is None and payload is None and not _looks_like_usage_input(args):
        if tty:
            _warn("需要 --state，或通过标准输入提供 hook JSON。")
            return 2
        if not raw_stdin:
            _warn("没有可处理的输入。")
            return 0

    try:
        _process_usage(args, source, now_ms, payload)
    except Exception:
        _warn("用量记录处理失败，已跳过。")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
