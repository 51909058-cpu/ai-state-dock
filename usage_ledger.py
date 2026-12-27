"""Read and summarize the optional local AI usage ledger.

Records are JSON files in ``<data_dir>/usage-ledger/<source>.json``. This module
never writes to that directory and never makes a network request. Malformed,
oversized, stale, or future-dated records are ignored rather than raised.
"""

from __future__ import annotations

import json
import math
import os
from pathlib import Path
import re
import time

from local_ai import data_dir


MAX_FILE_BYTES = 64 * 1024
MAX_SCAN_ENTRIES = 256
MAX_SOURCES = 64
MAX_AGE_MS = 48 * 60 * 60 * 1000
FUTURE_TOLERANCE_MS = 5 * 60 * 1000
MAX_TIMESTAMP_MS = 253402300800000  # 9999-12-31 in milliseconds
MAX_RESET_SECONDS = 253402300800    # 9999-12-31 in seconds

MAX_TOKENS = (1 << 53) - 1
MAX_COST_USD = 1e12
MAX_USED_PERCENT = 1_000_000.0
MAX_LIMITS_PER_SOURCE = 12
MAX_ALERTS_PER_SOURCE = 8
MAX_TOTAL_ALERTS = 32

SOURCE_PATTERN = re.compile(r"[A-Za-z0-9][A-Za-z0-9._-]{0,47}\Z")
TODAY_FIELDS = (
    "input_tokens",
    "output_tokens",
    "cache_read_tokens",
    "cache_write_tokens",
    "cost_usd",
)


def _finite(value) -> float | None:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    try:
        number = float(value)
    except (OverflowError, ValueError):
        return None
    return number if math.isfinite(number) else None


def _count(value) -> int:
    number = _finite(value)
    if number is None or number < 0:
        return 0
    return min(int(number), MAX_TOKENS)


def _cost(value) -> float:
    number = _finite(value)
    if number is None or number < 0:
        return 0.0
    return round(min(number, MAX_COST_USD), 6)


def _clean(value, max_length: int, fallback: str = "") -> str:
    if not isinstance(value, str):
        return fallback
    # Drop lone surrogates so the result can always be encoded back to UTF-8.
    value = value.encode("utf-8", "ignore").decode("utf-8")
    value = "".join(ch if ch.isprintable() else " " for ch in value)
    value = " ".join(value.split())
    value = value[:max_length].strip()
    return value or fallback


def _format_percent(value: float) -> str:
    text = f"{value:.1f}".rstrip("0").rstrip(".")
    return text or "0"


def _context_snapshot(raw) -> tuple[dict, list[dict]]:
    source = raw if isinstance(raw, dict) else {}
    used = _count(source.get("used_tokens"))
    limit = _count(source.get("limit_tokens"))
    if limit > 0:
        percent = round(min(100.0, max(0.0, used * 100.0 / limit)), 1)
    else:
        percent = 0.0
    alert = None
    if percent >= 95:
        alert = {"level": "critical", "text": f"上下文已用 {_format_percent(percent)}%"}
    elif percent >= 80:
        alert = {"level": "warn", "text": f"上下文已用 {_format_percent(percent)}%"}
    return {"used_tokens": used, "limit_tokens": limit, "percent": percent}, [alert] if alert else []


def _limits_snapshot(raw, now_ms: int) -> tuple[list[dict], list[dict]]:
    limits: list[dict] = []
    alerts: list[dict] = []
    if not isinstance(raw, list):
        return limits, alerts
    for index, item in enumerate(raw):
        if len(limits) >= MAX_LIMITS_PER_SOURCE:
            break
        if not isinstance(item, dict):
            continue
        used = _finite(item.get("used_percent"))
        if used is None or used < 0:
            continue
        used = round(min(used, MAX_USED_PERCENT), 1)
        name = _clean(item.get("name"), 64, f"额度{index + 1}")
        reset = item.get("resets_at")
        if type(reset) is not int or not 0 <= reset <= MAX_RESET_SECONDS:
            reset = None
        if reset is not None and reset * 1000 <= now_ms:
            # The old percentage says nothing about the new window.
            continue
        limits.append({"name": name, "used_percent": used, "resets_at": reset})
        if used >= 100:
            level = "critical"
        elif used >= 90:
            level = "warn"
        else:
            continue
        alert = {"level": level, "text": f"额度已用 {_format_percent(used)}%"}
        if alert not in alerts:
            alerts.append(alert)
    return limits, alerts


def _load_source(path: Path, now_ms: int) -> dict | None:
    source = path.stem
    if not SOURCE_PATTERN.fullmatch(source):
        return None
    try:
        with path.open("rb") as file:
            raw = file.read(MAX_FILE_BYTES + 1)
        if len(raw) > MAX_FILE_BYTES:
            return None
        payload = json.loads(raw.decode("utf-8-sig"))
    except (OSError, ValueError, TypeError, RecursionError, UnicodeError):
        return None
    if not isinstance(payload, dict):
        return None
    declared_source = payload.get("source", source)
    if not isinstance(declared_source, str) or declared_source != source:
        return None

    observed = payload.get("observed_at")
    if type(observed) is not int or not 0 < observed <= MAX_TIMESTAMP_MS:
        return None
    if observed > now_ms + FUTURE_TOLERANCE_MS or now_ms - observed > MAX_AGE_MS:
        return None

    today_raw = payload.get("today") if isinstance(payload.get("today"), dict) else {}
    if time.localtime(observed // 1000)[:3] != time.localtime(now_ms // 1000)[:3]:
        today_raw = {}
    today = {
        "input_tokens": _count(today_raw.get("input_tokens")),
        "output_tokens": _count(today_raw.get("output_tokens")),
        "cache_read_tokens": _count(today_raw.get("cache_read_tokens")),
        "cache_write_tokens": _count(today_raw.get("cache_write_tokens")),
        "cost_usd": _cost(today_raw.get("cost_usd")),
    }
    context, context_alerts = _context_snapshot(payload.get("context"))
    limits, limit_alerts = _limits_snapshot(payload.get("limits"), now_ms)
    alerts: list[dict] = []
    for alert in (*context_alerts, *limit_alerts):
        if alert not in alerts:
            alerts.append(alert)
        if len(alerts) >= MAX_ALERTS_PER_SOURCE:
            break

    return {
        "source": source,
        "label": _clean(payload.get("label"), 80, source),
        "account": _clean(payload.get("account"), 80),
        "observed_at": observed,
        "model": _clean(payload.get("model"), 80),
        "today": today,
        "context": context,
        "limits": limits,
        "alerts": alerts,
    }


def _candidates(root: Path) -> list[Path]:
    candidates: list[tuple[int, str, Path]] = []
    try:
        with os.scandir(root) as iterator:
            for index, entry in enumerate(iterator):
                if index >= MAX_SCAN_ENTRIES:
                    break
                try:
                    if not entry.name.lower().endswith(".json"):
                        continue
                    if not entry.is_file(follow_symlinks=False):
                        continue
                    mtime_ns = entry.stat(follow_symlinks=False).st_mtime_ns
                except OSError:
                    continue
                candidates.append((mtime_ns, entry.name, Path(entry.path)))
    except OSError:
        return []
    # Read the newest files first; ties are deterministic by filename.
    candidates.sort(key=lambda item: (item[0], item[1]), reverse=True)
    return [path for _mtime, _name, path in candidates[:MAX_SOURCES]]


def snapshot(usage_dir: str | os.PathLike | None = None) -> dict:
    """Return the validated ledger snapshot.

    ``usage_dir`` is an optional direct override for the ledger directory,
    mainly for offline checks. With no argument the normal application data
    directory from :func:`local_ai.data_dir` is used.
    """
    now_ms = int(time.time() * 1000)
    root = Path(usage_dir) if usage_dir is not None else data_dir() / "usage-ledger"
    sources: list[dict] = []
    for path in _candidates(root):
        try:
            record = _load_source(path, now_ms)
        except Exception:
            record = None
        if record is not None and len(sources) < MAX_SOURCES:
            sources.append(record)
    sources.sort(key=lambda item: item["source"])

    aggregated: list[dict] = []
    for source in sources:
        for alert in source["alerts"][:MAX_ALERTS_PER_SOURCE]:
            if len(aggregated) >= MAX_TOTAL_ALERTS:
                break
            aggregated.append({
                "level": alert["level"],
                "text": f"{source['label']}：{alert['text']}",
            })
        if len(aggregated) >= MAX_TOTAL_ALERTS:
            break
    return {"sources": sources, "alerts": aggregated, "updated_at": now_ms}
