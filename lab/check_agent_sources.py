"""Offline checks for the Claude/Gemini/hook sources and local usage ledger.

Run with::

    python -B lab/check_agent_sources.py

Every test runs with LOCALAPPDATA and the home directory redirected to a
temporary directory. The real user's AI sessions and app data are not read.
"""

from __future__ import annotations

import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import time
import unittest
from unittest.mock import patch


ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from state_sources import StateSource  # noqa: E402
from state_sources.claude_code import ClaudeCodeSource  # noqa: E402
from state_sources.codex import CodexSource  # noqa: E402
from state_sources.gemini_cli import GeminiCliSource  # noqa: E402
from state_sources.hook_bridge import HookBridgeSource  # noqa: E402
from integrations import report_agent  # noqa: E402
import mcp_bridge  # noqa: E402
import usage_ledger  # noqa: E402


PYTHON = sys.executable
REPORT_AGENT = ROOT / "integrations" / "report_agent.py"

ALLOWED_FIELDS = {"state", "text", "priority", "ts"}
VALID_STATES = {"idle", "busy", "waiting", "done", "error"}
LEDGER_SOURCE_KEYS = {
    "source", "label", "account", "observed_at", "model",
    "today", "context", "limits", "alerts",
}
LEDGER_TODAY_KEYS = {
    "input_tokens", "output_tokens", "cache_read_tokens", "cache_write_tokens", "cost_usd",
}
SECRET = "SECRET_MARKER_7d1f9a"


def now_ms() -> int:
    return int(time.time() * 1000)


def claude_record(role, content, *, stop=None, sidechain=False, usage=None, model="claude-test-model"):
    message = {"role": role, "content": content}
    if stop is not None:
        message["stop_reason"] = stop
    if model is not None:
        message["model"] = model
    if usage is not None:
        message["usage"] = usage
    return {
        "type": role,
        "isSidechain": sidechain,
        "cwd": "C:\\PRIVATE_CWD_NOT_FOR_DISPLAY",
        "message": message,
    }


def json_line(value) -> bytes:
    return json.dumps(value, ensure_ascii=False).encode("utf-8") + b"\n"


class IsolatedCase(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory(prefix="ai-state-dock-check-")
        self.addCleanup(temp.cleanup)
        self.tmp = Path(temp.name)
        self.home = self.tmp / "用户 home 空格"
        self.local = self.tmp / "本地 AppData 空格"
        self.home.mkdir(parents=True)
        self.local.mkdir(parents=True)

        env = os.environ.copy()
        env.update({
            "LOCALAPPDATA": str(self.local),
            "HOME": str(self.home),
            "USERPROFILE": str(self.home),
            "AI_STATE_CLAUDE_HOME": str(self.home / ".claude"),
            "AI_STATE_GEMINI_HOME": str(self.home / ".gemini"),
            "CODEX_HOME": str(self.home / ".codex"),
            "CODEX_THREAD_ID": "",
            "AI_STATE_CODEX_THREAD_ID": "",
            "PYTHONDONTWRITEBYTECODE": "1",
        })
        if os.name == "nt" and self.home.drive:
            env["HOMEDRIVE"] = self.home.drive
            env["HOMEPATH"] = str(self.home)[len(self.home.drive):]
        self.env = env
        env_patch = patch.dict(os.environ, env, clear=True)
        env_patch.start()
        self.addCleanup(env_patch.stop)

        self.data = self.local / "ai-state-dock"
        self.events = self.data / "agent-events"
        self.ledger = self.data / "usage-ledger"
        (self.home / ".claude" / "projects").mkdir(parents=True)
        (self.home / ".gemini" / "tmp").mkdir(parents=True)

        # Fail loudly rather than reaching a real profile if an override regresses.
        self.assertTrue(ClaudeCodeSource().root.is_relative_to(self.home))
        self.assertTrue(GeminiCliSource().root.is_relative_to(self.home))

    def write_json(self, path: Path, payload) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")

    def read_json(self, path: Path):
        return json.loads(path.read_text(encoding="utf-8"))

    def write_event(self, source: str, state: str, observed_at: int | None = None, **extra) -> None:
        payload = {
            "source": source,
            "state": state,
            "observed_at": now_ms() if observed_at is None else observed_at,
        }
        payload.update(extra)
        self.write_json(self.events / f"{source}.json", payload)

    def poll_checked(self, source):
        result = source.poll()
        if result is not None:
            self.assertIsInstance(result, dict)
            self.assertLessEqual(set(result), ALLOWED_FIELDS)
            self.assertIn(result.get("state"), VALID_STATES)
            if "text" in result:
                self.assertIsInstance(result["text"], str)
                self.assertLessEqual(len(result["text"]), 512)
        return result

    def run_report(self, args=(), stdin=None, expect: int = 0):
        if stdin is None:
            data = b""
        elif isinstance(stdin, str):
            data = stdin.encode("utf-8")
        else:
            data = stdin
        completed = subprocess.run(
            [PYTHON, "-B", str(REPORT_AGENT), *args],
            input=data,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            cwd=str(ROOT),
            env=self.env,
            timeout=20,
        )
        if expect is not None:
            self.assertEqual(
                completed.returncode,
                expect,
                completed.stderr.decode("utf-8", "replace"),
            )
        return completed

    def write_jsonl(self, path: Path, records, mode: str = "wb") -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        with path.open(mode) as file:
            for record in records:
                if isinstance(record, bytes):
                    file.write(record)
                else:
                    file.write(json_line(record))


class TestEventSources(IsolatedCase):
    def test_unbound_missing_or_quota_only_codex_is_not_idle(self):
        self.assertIsNone(self.poll_checked(CodexSource()))
        thread = "00000000-0000-0000-0000-000000000001"
        with patch.dict(os.environ, {"AI_STATE_CODEX_THREAD_ID": thread}):
            source = CodexSource()
        self.assertTrue(source.sessions.is_relative_to(self.home))
        self.assertIsNone(self.poll_checked(source))
        path = source.sessions / f"rollout-test-{thread}.jsonl"
        self.write_jsonl(path, [{"type": "event_msg", "payload": {
            "type": "token_count", "rate_limits": {
                "primary": {"window_minutes": 300, "used_percent": 25}}}}])
        self.assertIsNone(self.poll_checked(source))
        self.assertEqual(source.usage_snapshot["windows"][0]["remaining"], 75)
        self.write_jsonl(path, [{"type": "event_msg", "payload": {
            "type": "task_started", "turn_id": "demo"}}], mode="ab")
        self.assertEqual(self.poll_checked(source)["state"], "busy")
        old = time.time() - 180
        os.utime(path, (old, old))
        self.assertIsNone(self.poll_checked(source))
        path.unlink()
        self.assertIsNone(self.poll_checked(source))

    def test_only_newer_evidence_overrides_inferred_idle(self):
        now = int(time.time())
        for source, path in (
            (ClaudeCodeSource(), self.home / ".claude/projects/p/sample.jsonl"),
            (GeminiCliSource(), self.home / ".gemini/tmp/p/chats/sample.json"),
        ):
            with self.subTest(source=source.name), patch("time.time", return_value=now):
                self.write_json(path, claude_record("user", "demo"))
                self.write_event(source.name, "busy", observed_at=(now - 40) * 1000)
                os.utime(path, (now - 50, now - 50))
                self.assertEqual(self.poll_checked(source)["state"], "idle")
                os.utime(path, (now - 1, now - 1))
                self.assertEqual(self.poll_checked(source)["state"], "busy")
                for state in ("waiting", "error", "done", "idle"):
                    self.write_event(source.name, state, observed_at=(now - 10) * 1000)
                    self.assertEqual(self.poll_checked(source)["state"], state)

    def test_event_lifetimes(self):
        claude = ClaudeCodeSource()
        self.assertEqual(claude.name, "claude")
        self.assertEqual(self.poll_checked(claude), None)

        self.write_event("claude", "busy")
        self.assertEqual(self.poll_checked(claude)["state"], "busy")
        self.write_event("claude", "busy", observed_at=now_ms() - 31_000)
        self.assertEqual(self.poll_checked(claude)["state"], "idle")
        self.write_event("claude", "busy", observed_at=now_ms() - 11 * 60 * 1000)
        self.assertIsNone(self.poll_checked(claude))

        self.write_event("claude", "waiting", observed_at=now_ms() - 20 * 60 * 1000)
        self.assertEqual(self.poll_checked(claude)["state"], "waiting")
        self.write_event("claude", "waiting", observed_at=now_ms() - 31 * 60 * 1000)
        self.assertEqual(self.poll_checked(claude)["state"], "idle")
        self.write_event("claude", "waiting", observed_at=now_ms() - 61 * 60 * 1000)
        self.assertIsNone(self.poll_checked(claude))

        self.write_event("claude", "done")
        self.assertEqual(self.poll_checked(claude)["state"], "done")
        self.write_event("claude", "done", observed_at=now_ms() - 91_000)
        self.assertEqual(self.poll_checked(claude)["state"], "idle")
        self.write_event("claude", "error")
        self.assertEqual(self.poll_checked(claude)["state"], "error")
        self.write_event("claude", "error", observed_at=now_ms() - 11 * 60 * 1000)
        self.assertIsNone(self.poll_checked(claude))

        self.write_event("claude", "idle", observed_at=now_ms() - 23 * 60 * 60 * 1000)
        self.assertEqual(self.poll_checked(claude)["state"], "idle")
        self.write_event("claude", "idle", observed_at=now_ms() - 25 * 60 * 60 * 1000)
        self.assertIsNone(self.poll_checked(claude))

    def test_event_validation_and_size_limit(self):
        claude = ClaudeCodeSource()
        path = self.events / "claude.json"
        path.parent.mkdir(parents=True, exist_ok=True)

        path.write_bytes(b"{broken")
        self.assertIsNone(self.poll_checked(claude))
        self.write_json(path, [1, 2, 3])
        self.assertIsNone(self.poll_checked(claude))
        self.write_json(path, {"state": "working", "observed_at": now_ms()})
        self.assertIsNone(self.poll_checked(claude))
        self.write_json(path, {"state": "busy", "observed_at": True})
        self.assertIsNone(self.poll_checked(claude))
        self.write_json(path, {"state": "busy"})
        self.assertIsNone(self.poll_checked(claude))
        self.write_json(path, {"state": "busy", "observed_at": now_ms() + 10 * 60 * 1000})
        self.assertIsNone(self.poll_checked(claude))
        self.write_json(path, {"source": "gemini", "state": "busy", "observed_at": now_ms()})
        self.assertIsNone(self.poll_checked(claude))

        # Missing source is allowed (filename is authoritative), but arbitrary
        # event text must never be passed through to the UI.
        self.write_json(path, {"state": "busy", "observed_at": now_ms(), "text": SECRET})
        result = self.poll_checked(claude)
        self.assertEqual(result["state"], "busy")
        self.assertNotIn(SECRET, result["text"])

        payload = json.dumps({"state": "busy", "observed_at": now_ms()}).encode("utf-8")
        path.write_bytes(payload + b" " * 5000)
        self.assertIsNone(self.poll_checked(claude))

    def test_generic_hooks_bridge(self):
        hooks = HookBridgeSource()
        self.assertEqual(hooks.name, "hooks")
        self.assertIsNone(self.poll_checked(hooks))
        self.write_event("hooks", "busy")
        result = self.poll_checked(hooks)
        self.assertEqual(result["state"], "busy")
        self.assertNotIn("source", result)
        self.write_event("hooks", "waiting", observed_at=now_ms() - 15 * 60 * 1000)
        self.assertEqual(self.poll_checked(hooks)["state"], "waiting")
        self.write_event("hooks", "busy", observed_at=now_ms() - 11 * 60 * 1000)
        self.assertIsNone(self.poll_checked(hooks))
        (self.events / "hooks.json").write_bytes(b"not json")
        self.assertIsNone(self.poll_checked(hooks))


class TestClaudeTranscript(IsolatedCase):
    def transcript(self, project="项目 中文", name="session.jsonl") -> Path:
        return self.home / ".claude" / "projects" / project / name

    def test_user_tool_and_final_answer(self):
        source = ClaudeCodeSource()
        path = self.transcript()
        self.assertIsNone(self.poll_checked(source))

        self.write_jsonl(path, [claude_record("user", f"{SECRET}_PROMPT", model=None)])
        self.assertEqual(self.poll_checked(source)["state"], "busy")

        self.write_jsonl(path, [claude_record(
            "assistant",
            [
                {"type": "thinking", "thinking": f"{SECRET}_THINKING"},
                {"type": "tool_use", "name": "Bash", "input": {"command": f"{SECRET}_COMMAND"}},
            ],
            stop="tool_use",
        )], mode="ab")
        self.assertEqual(self.poll_checked(source)["state"], "busy")

        self.write_jsonl(path, [claude_record(
            "assistant",
            [{"type": "text", "text": f"{SECRET}_ANSWER"}],
            stop="end_turn",
        )], mode="ab")
        result = self.poll_checked(source)
        self.assertEqual(result["state"], "done")
        self.assertNotIn(SECRET, result["text"])
        self.assertNotIn("PRIVATE_CWD", result["text"])

        old = time.time() - 300
        os.utime(path, (old, old))
        self.assertEqual(self.poll_checked(source)["state"], "idle")
        ancient = time.time() - 7 * 60 * 60
        os.utime(path, (ancient, ancient))
        self.assertIsNone(self.poll_checked(source))

    def test_sidechain_records_are_ignored(self):
        source = ClaudeCodeSource()
        main = self.transcript(project="项目 主会话", name="main.jsonl")
        side = self.transcript(project="项目 主会话", name="subagent.jsonl")
        self.write_jsonl(main, [claude_record(
            "assistant", [{"type": "text", "text": "done"}], stop="end_turn",
        )])
        self.write_jsonl(side, [claude_record(
            "assistant", [{"type": "tool_use", "name": "Bash"}], stop="tool_use", sidechain=True,
        )])
        now = time.time()
        os.utime(main, (now - 5, now - 5))
        os.utime(side, (now, now))
        self.assertEqual(self.poll_checked(source)["state"], "done")
        main.unlink()
        self.assertIsNone(self.poll_checked(source))

    def test_corrupt_truncated_nonutf8_empty_and_huge_files(self):
        source = ClaudeCodeSource()
        path = self.transcript(project="项目 损坏", name="empty.jsonl")
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(b"")
        self.assertIsNone(self.poll_checked(source))

        final = claude_record("assistant", [{"type": "text", "text": "final"}], stop="end_turn")
        self.write_jsonl(path, [
            b"\xff\xfe\x00 not json at all\n",
            b'{"type":"assistant","message":\n',
            json_line(final),
        ])
        self.assertEqual(self.poll_checked(source)["state"], "done")

        self.write_jsonl(path, [b'{"type":"assistant","message": broken\n'])
        self.assertIsNone(self.poll_checked(source))

        huge = self.transcript(project="项目 超大", name="huge.jsonl")
        big_prefix = b'{"type":"user","message":{"role":"user","content":"'
        big_line = big_prefix + (b"x" * (2 * 1024 * 1024)) + b'"}}\n'
        initial = claude_record("assistant", [{"type": "text", "text": "huge-final"}], stop="end_turn")
        self.write_jsonl(huge, [big_line, json_line(initial)])
        self.assertEqual(self.poll_checked(source)["state"], "done")

        shutil.rmtree(self.home / ".claude" / "projects")
        (self.home / ".claude" / "projects").mkdir()
        self.assertIsNone(self.poll_checked(source))

    def test_locked_transcript_does_not_raise(self):
        source = ClaudeCodeSource()
        path = self.transcript(project="项目 占用", name="locked.jsonl")
        self.write_jsonl(path, [claude_record(
            "assistant", [{"type": "text", "text": "done"}], stop="end_turn",
        )])
        target = os.path.normcase(os.path.abspath(str(path)))
        original_open = Path.open

        def blocked_open(inner_self, *args, **kwargs):
            if os.path.normcase(os.path.abspath(str(inner_self))) == target:
                raise PermissionError("simulated file lock")
            return original_open(inner_self, *args, **kwargs)

        with patch.object(Path, "open", blocked_open):
            self.assertIsNone(self.poll_checked(source))

    def test_event_outranks_transcript(self):
        source = ClaudeCodeSource()
        path = self.transcript(project="项目 优先级", name="session.jsonl")
        self.write_jsonl(path, [claude_record(
            "assistant", [{"type": "text", "text": "final"}], stop="end_turn",
        )])
        self.assertEqual(self.poll_checked(source)["state"], "done")
        self.write_event("claude", "busy")
        self.assertEqual(self.poll_checked(source)["state"], "busy")


class TestGeminiSource(IsolatedCase):
    def test_mtime_probe_and_hook_priority(self):
        source = GeminiCliSource()
        self.assertEqual(source.name, "gemini")
        self.assertIsNone(self.poll_checked(source))

        chat = self.home / ".gemini" / "tmp" / "项目 甲" / "chats" / "session-1.json"
        chat.parent.mkdir(parents=True, exist_ok=True)
        chat.write_bytes(b"{this is deliberately not valid json")
        now = time.time()
        os.utime(chat, (now, now))
        self.assertEqual(self.poll_checked(source)["state"], "busy")

        os.utime(chat, (now - 60, now - 60))
        self.assertEqual(self.poll_checked(source)["state"], "idle")
        os.utime(chat, (now - 2 * 60 * 60, now - 2 * 60 * 60))
        self.assertEqual(self.poll_checked(source)["state"], "idle")
        os.utime(chat, (now - 7 * 60 * 60, now - 7 * 60 * 60))
        self.assertIsNone(self.poll_checked(source))

        huge = chat.parent / "session-huge.json"
        huge.write_bytes(b"x" * (300 * 1024))
        self.assertEqual(self.poll_checked(source)["state"], "busy")

        self.write_event("gemini", "waiting")
        self.assertEqual(self.poll_checked(source)["state"], "waiting")
        self.write_event("gemini", "done")
        self.assertEqual(self.poll_checked(source)["state"], "done")


class TestUsageLedger(IsolatedCase):
    def put_usage(self, source: str, payload: dict) -> None:
        self.write_json(self.ledger / f"{source}.json", payload)

    def test_empty_and_bad_files_are_ignored(self):
        snapshot = usage_ledger.snapshot()
        self.assertEqual(set(snapshot), {"sources", "alerts", "updated_at"})
        self.assertEqual(snapshot["sources"], [])
        self.assertEqual(snapshot["alerts"], [])
        self.assertIsInstance(snapshot["updated_at"], int)
        self.assertLess(abs(snapshot["updated_at"] - now_ms()), 5000)

        now = now_ms()
        self.ledger.mkdir(parents=True, exist_ok=True)
        (self.ledger / "corrupt.json").write_bytes(b"{broken")
        self.write_json(self.ledger / "scalar.json", [1, 2])
        self.put_usage("old", {"source": "old", "observed_at": now - 49 * 3600 * 1000})
        self.put_usage("future", {"source": "future", "observed_at": now + 10 * 60 * 1000})
        self.put_usage("missingtime", {"source": "missingtime", "today": {"input_tokens": 5}})
        self.put_usage("mismatch", {"source": "other", "observed_at": now})
        self.put_usage("big", {"source": "big", "observed_at": now, "pad": "x" * 70000})
        self.put_usage("badfields", {
            "source": "badfields",
            "observed_at": now,
            "label": 123,
            "account": ["not", "a", "string"],
            "model": {"not": "a string"},
            "today": {
                "input_tokens": "12",
                "output_tokens": -5,
                "cache_read_tokens": None,
                "cache_write_tokens": 3.9,
                "cost_usd": "bad",
            },
            "context": {"used_tokens": -10, "limit_tokens": "200"},
            "limits": [
                None,
                {"name": 123, "used_percent": "x"},
                {"name": "ok", "used_percent": 91.26, "resets_at": -1},
            ],
        })

        snapshot = usage_ledger.snapshot()
        self.assertEqual([item["source"] for item in snapshot["sources"]], ["badfields"])
        entry = snapshot["sources"][0]
        self.assertEqual(set(entry), LEDGER_SOURCE_KEYS)
        self.assertEqual(entry["label"], "badfields")
        self.assertEqual(entry["account"], "")
        self.assertEqual(entry["model"], "")
        self.assertEqual(entry["today"], {
            "input_tokens": 0,
            "output_tokens": 0,
            "cache_read_tokens": 0,
            "cache_write_tokens": 3,
            "cost_usd": 0.0,
        })
        self.assertEqual(entry["context"], {
            "used_tokens": 0, "limit_tokens": 0, "percent": 0.0,
        })
        self.assertEqual(entry["limits"], [
            {"name": "ok", "used_percent": 91.3, "resets_at": None},
        ])
        self.assertEqual(entry["alerts"], [{"level": "warn", "text": "额度已用 91.3%"}])
        self.assertEqual(snapshot["alerts"], [
            {"level": "warn", "text": "badfields：额度已用 91.3%"},
        ])

    def test_snapshot_contract_and_alert_aggregation(self):
        now = now_ms()
        reset = now // 1000 + 3600
        self.put_usage("claude", {
            "source": "claude",
            "label": "Claude Code",
            "account": "acct",
            "observed_at": now,
            "model": "claude-x",
            "today": {
                "input_tokens": 1000,
                "output_tokens": 200,
                "cache_read_tokens": 3000,
                "cache_write_tokens": 500,
                "cost_usd": 1.25,
            },
            "context": {"used_tokens": 164000, "limit_tokens": 200000},
            "limits": [
                {"name": "5h", "used_percent": 92.0, "resets_at": reset},
                {"name": "week", "used_percent": 100.0, "resets_at": None},
            ],
        })
        self.put_usage("hooks", {
            "source": "hooks",
            "label": "外部工具",
            "observed_at": now,
            "today": {"cost_usd": 999999.0},
            "context": {"used_tokens": 300, "limit_tokens": 100},
            "limits": [
                {"name": "a", "used_percent": 90.0, "resets_at": None},
                {"name": "b", "used_percent": 89.9, "resets_at": "bad"},
            ],
        })
        self.put_usage("zero", {"observed_at": now})

        snapshot = usage_ledger.snapshot()
        self.assertEqual(set(snapshot), {"sources", "alerts", "updated_at"})
        self.assertLess(abs(snapshot["updated_at"] - now), 5000)
        self.assertEqual(
            [item["source"] for item in snapshot["sources"]],
            ["claude", "hooks", "zero"],
        )
        by_source = {item["source"]: item for item in snapshot["sources"]}

        claude = by_source["claude"]
        self.assertEqual(set(claude), LEDGER_SOURCE_KEYS)
        self.assertEqual(set(claude["today"]), LEDGER_TODAY_KEYS)
        self.assertEqual(claude["observed_at"], now)
        self.assertEqual(claude["label"], "Claude Code")
        self.assertEqual(claude["account"], "acct")
        self.assertEqual(claude["model"], "claude-x")
        self.assertEqual(claude["today"], {
            "input_tokens": 1000,
            "output_tokens": 200,
            "cache_read_tokens": 3000,
            "cache_write_tokens": 500,
            "cost_usd": 1.25,
        })
        self.assertEqual(claude["context"], {
            "used_tokens": 164000, "limit_tokens": 200000, "percent": 82.0,
        })
        self.assertEqual(claude["limits"], [
            {"name": "5h", "used_percent": 92.0, "resets_at": reset},
            {"name": "week", "used_percent": 100.0, "resets_at": None},
        ])
        self.assertEqual(claude["alerts"], [
            {"level": "warn", "text": "上下文已用 82%"},
            {"level": "warn", "text": "额度已用 92%"},
            {"level": "critical", "text": "额度已用 100%"},
        ])

        hooks = by_source["hooks"]
        self.assertEqual(hooks["context"], {
            "used_tokens": 300, "limit_tokens": 100, "percent": 100.0,
        })
        self.assertEqual(hooks["limits"], [
            {"name": "a", "used_percent": 90.0, "resets_at": None},
            {"name": "b", "used_percent": 89.9, "resets_at": None},
        ])
        self.assertEqual(hooks["alerts"], [
            {"level": "critical", "text": "上下文已用 100%"},
            {"level": "warn", "text": "额度已用 90%"},
        ])
        self.assertEqual(hooks["today"]["cost_usd"], 999999.0)

        zero = by_source["zero"]
        self.assertEqual(zero["label"], "zero")
        self.assertEqual(zero["today"], {
            "input_tokens": 0,
            "output_tokens": 0,
            "cache_read_tokens": 0,
            "cache_write_tokens": 0,
            "cost_usd": 0.0,
        })
        self.assertEqual(zero["context"], {
            "used_tokens": 0, "limit_tokens": 0, "percent": 0.0,
        })
        self.assertEqual(zero["limits"], [])
        self.assertEqual(zero["alerts"], [])

        self.assertEqual(snapshot["alerts"], [
            {"level": "warn", "text": "Claude Code：上下文已用 82%"},
            {"level": "warn", "text": "Claude Code：额度已用 92%"},
            {"level": "critical", "text": "Claude Code：额度已用 100%"},
            {"level": "critical", "text": "外部工具：上下文已用 100%"},
            {"level": "warn", "text": "外部工具：额度已用 90%"},
        ])
        for alert in snapshot["alerts"]:
            self.assertEqual(set(alert), {"level", "text"})
        self.assertFalse(any("费用" in alert["text"] for alert in snapshot["alerts"]))

    def test_context_and_limit_boundaries(self):
        now = now_ms()
        for source, used, limit in (
            ("c80", 80, 100),
            ("c95", 95, 100),
            ("c79", 799, 1000),
            ("cover", 250, 100),
            ("cnolimit", 50, 0),
        ):
            self.put_usage(source, {
                "source": source,
                "observed_at": now,
                "context": {"used_tokens": used, "limit_tokens": limit},
            })
        for source, used in (
            ("l89", 89.9), ("l90", 90.0), ("l95", 95.0), ("l100", 100.0), ("l150", 150.0),
        ):
            self.put_usage(source, {
                "source": source,
                "observed_at": now,
                "limits": [{"name": "x", "used_percent": used}],
            })

        snapshot = usage_ledger.snapshot()
        by_source = {item["source"]: item for item in snapshot["sources"]}
        expected_context = {
            "c80": (80.0, [{"level": "warn", "text": "上下文已用 80%"}]),
            "c95": (95.0, [{"level": "critical", "text": "上下文已用 95%"}]),
            "c79": (79.9, []),
            "cover": (100.0, [{"level": "critical", "text": "上下文已用 100%"}]),
            "cnolimit": (0.0, []),
        }
        for source, (percent, alerts) in expected_context.items():
            self.assertEqual(by_source[source]["context"]["percent"], percent)
            self.assertEqual(by_source[source]["alerts"], alerts)
        for source, alerts in (
            ("l89", []),
            ("l90", [{"level": "warn", "text": "额度已用 90%"}]),
            ("l95", [{"level": "warn", "text": "额度已用 95%"}]),
            ("l100", [{"level": "critical", "text": "额度已用 100%"}]),
            ("l150", [{"level": "critical", "text": "额度已用 150%"}]),
        ):
            self.assertEqual(by_source[source]["alerts"], alerts)

    def test_alert_cap_and_source_cap(self):
        now = now_ms()
        limits = [
            {"name": f"l{i}", "used_percent": 100.0 + i / 10, "resets_at": None}
            for i in range(20)
        ]
        self.put_usage("many", {
            "source": "many",
            "label": "Many",
            "observed_at": now,
            "context": {"used_tokens": 99, "limit_tokens": 100},
            "limits": limits,
        })
        snapshot = usage_ledger.snapshot()
        entry = snapshot["sources"][0]
        self.assertEqual(len(entry["limits"]), usage_ledger.MAX_LIMITS_PER_SOURCE)
        self.assertEqual(len(entry["alerts"]), usage_ledger.MAX_ALERTS_PER_SOURCE)
        self.assertEqual(entry["alerts"][0], {"level": "critical", "text": "上下文已用 99%"})
        self.assertEqual(snapshot["alerts"][0], {"level": "critical", "text": "Many：上下文已用 99%"})
        self.assertEqual(len(snapshot["alerts"]), usage_ledger.MAX_ALERTS_PER_SOURCE)

    def test_sixty_four_source_cap(self):
        now = now_ms()
        for index in range(70):
            source = f"s{index:02d}"
            self.put_usage(source, {"source": source, "observed_at": now})
        snapshot = usage_ledger.snapshot()
        self.assertEqual(len(snapshot["sources"]), usage_ledger.MAX_SOURCES)
        self.assertLessEqual(snapshot["updated_at"], now_ms())
        self.assertEqual(len({item["source"] for item in snapshot["sources"]}), 64)


class TestReportAgent(IsolatedCase):
    def make_transcript(self, path: Path) -> None:
        usage = {
            "input_tokens": 1000,
            "output_tokens": 200,
            "cache_read_input_tokens": 3000,
            "cache_creation_input_tokens": 500,
        }
        self.write_jsonl(path, [
            {
                "type": "user",
                "isSidechain": False,
                "cwd": "C:\\PRIVATE_CWD",
                "message": {"role": "user", "content": f"{SECRET}_PROMPT"},
            },
            claude_record(
                "assistant",
                [{"type": "tool_use", "name": "Bash", "input": {"command": f"{SECRET}_COMMAND"}}],
                stop="tool_use",
                usage={"input_tokens": 10, "output_tokens": 2},
            ),
            claude_record(
                "assistant",
                [{"type": "text", "text": f"{SECRET}_ANSWER"}],
                stop="end_turn",
                usage=usage,
            ),
        ])

    def assert_no_secret(self, data: bytes, *needles: str) -> None:
        text = data.decode("utf-8", "replace")
        for needle in (SECRET, *needles):
            self.assertNotIn(needle, text)

    def test_claude_hook_stdin_states_and_usage(self):
        source_path = self.events / "claude.json"
        usage_path = self.ledger / "claude.json"
        missing_transcript = str(self.tmp / "不存在 目录" / "missing.jsonl")
        self.run_report(
            ["--source", "claude"],
            stdin=json.dumps({
                "hook_event_name": "Stop",
                "transcript_path": missing_transcript,
                "session_id": f"{SECRET}_SESSION",
                "cwd": str(self.tmp / "PRIVATE_CWD"),
            }, ensure_ascii=False),
        )
        event = self.read_json(source_path)
        self.assertEqual(event["state"], "done")
        self.assertIsInstance(event["observed_at"], int)
        self.assertLess(abs(event["observed_at"] - now_ms()), 5000)
        self.assertFalse(usage_path.exists())
        self.assert_no_secret(source_path.read_bytes())

        transcript = self.tmp / "会话 目录 空格" / "transcript 文件.jsonl"
        self.make_transcript(transcript)
        hook_payload = {
            "hook_event_name": "UserPromptSubmit",
            "session_id": f"{SECRET}_SESSION",
            "cwd": str(self.tmp / "项目 路径"),
            "transcript_path": str(transcript),
            "prompt": f"{SECRET}_PROMPT",
            "model": "hook-model-must-not-win",
        }
        hook_json = json.dumps(hook_payload, ensure_ascii=False)

        self.run_report(["--source", "claude", "--no-transcript-usage"], stdin=hook_json)
        self.assertEqual(self.read_json(source_path)["state"], "busy")
        self.assertFalse(usage_path.exists())

        self.run_report(["--source", "claude"], stdin=hook_json)
        event = self.read_json(source_path)
        self.assertEqual(set(event), {"source", "state", "observed_at", "text"})
        self.assertEqual(event["source"], "claude")
        self.assertEqual(event["state"], "busy")
        self.assert_no_secret(
            source_path.read_bytes(), str(transcript), str(self.tmp / "项目 路径"), "PRIVATE_CWD",
        )

        usage = self.read_json(usage_path)
        self.assertEqual(set(usage), {
            "source", "label", "account", "observed_at", "model",
            "today", "context", "limits",
        })
        self.assertEqual(usage["source"], "claude")
        self.assertEqual(usage["label"], "Claude Code")
        self.assertEqual(usage["observed_at"], event["observed_at"])
        self.assertEqual(usage["model"], "claude-test-model")
        self.assertEqual(usage["context"], {"used_tokens": 4700, "limit_tokens": 200000})
        self.assertEqual(usage["today"], {
            "input_tokens": 0,
            "output_tokens": 0,
            "cache_read_tokens": 0,
            "cache_write_tokens": 0,
            "cost_usd": 0.0,
        })
        self.assertEqual(usage["limits"], [])
        self.assert_no_secret(
            usage_path.read_bytes(), str(transcript), str(self.tmp / "项目 路径"),
            "PRIVATE_CWD", "hook-model-must-not-win", "_ANSWER", "_COMMAND",
        )

        for hook_name, expected in (
            ("SessionStart", "busy"),
            ("UserPromptSubmit", "busy"),
            ("PreToolUse", "busy"),
            ("PostToolUse", "busy"),
            ("Notification", "waiting"),
            ("Stop", "done"),
            ("SessionEnd", "idle"),
        ):
            self.run_report(
                ["--source", "claude"],
                stdin=json.dumps({"hook_event_name": hook_name}),
            )
            self.assertEqual(self.read_json(source_path)["state"], expected, hook_name)

        before_event = source_path.read_bytes()
        before_usage = usage_path.read_bytes()
        result = self.run_report(
            ["--source", "claude"],
            stdin=json.dumps({"hook_event_name": "SubagentStop"}),
        )
        self.assertTrue(result.stderr.strip())
        self.assertEqual(source_path.read_bytes(), before_event)
        self.assertEqual(usage_path.read_bytes(), before_usage)

        self.run_report(
            ["--source", "claude", "--context-limit", "100000"], stdin=hook_json,
        )
        self.assertEqual(self.read_json(usage_path)["context"], {
            "used_tokens": 4700, "limit_tokens": 100000,
        })

    def test_typed_claude_notifications_preserve_prior_signal(self):
        path = self.events / "claude.json"

        def notify(kind, *extra):
            return self.run_report(
                ["--source", "claude", "--no-transcript-usage", *extra],
                stdin=json.dumps({"hook_event_name": "Notification", "notification_type": kind}),
            )

        notify("auth_success")
        self.assertFalse(path.exists())
        for kind in ("permission_prompt", "elicitation_dialog", "elicitation_url_dialog",
                     "agent_needs_input", "quota_auto_resume_stale"):
            with self.subTest(notification_type=kind):
                path.unlink(missing_ok=True)
                notify(kind)
                self.assertEqual(self.read_json(path)["state"], "waiting")
        before = path.read_bytes()
        for kind in ("idle_prompt", "auth_success", "plugin_notification", "elicitation_complete",
                     "elicitation_response", "agent_completed", "quota_auto_resume_fired",
                     "quota_auto_resume_disabled", "future", "", None, {}, [], 1):
            with self.subTest(notification_type=kind):
                notify(kind)
                self.assertEqual(path.read_bytes(), before)
        notify("idle_prompt", "--state", "done")
        self.assertEqual(self.read_json(path)["state"], "done")
        before = path.read_bytes()
        notify("idle_prompt")
        self.assertEqual(path.read_bytes(), before)
        self.run_report(["--source", "claude"], stdin=json.dumps({"hook_event_name": "PermissionRequest"}))
        self.assertEqual(self.read_json(path)["state"], "waiting")

        # A typed notification from a different adapter keeps its original mapping.
        self.run_report(["--source", "hooks"], stdin=json.dumps({
            "hook_event_name": "Notification", "notification_type": "idle_prompt",
        }))
        self.assertEqual(self.read_json(self.events / "hooks.json")["state"], "waiting")

    def test_usage_flags_merge_and_usage_json(self):
        reset = int(time.time()) + 3600
        self.run_report([
            "--source", "hooks",
            "--state", "busy",
            "--today-input", "100",
            "--today-output", "20",
            "--today-cache-read", "30",
            "--today-cache-write", "40",
            "--cost-usd", "0.5",
            "--context-used", "85",
            "--context-limit", "100",
            "--limit", f"周 额度=95:{reset}",
            "--label", "测试 工具",
            "--account", "acct-1",
        ])
        usage_path = self.ledger / "hooks.json"
        usage = self.read_json(usage_path)
        self.assertEqual(usage["today"], {
            "input_tokens": 100,
            "output_tokens": 20,
            "cache_read_tokens": 30,
            "cache_write_tokens": 40,
            "cost_usd": 0.5,
        })
        self.assertEqual(usage["context"], {"used_tokens": 85, "limit_tokens": 100})
        self.assertEqual(usage["limits"], [
            {"name": "周 额度", "used_percent": 95.0, "resets_at": reset},
        ])
        self.assertEqual(usage["label"], "测试 工具")
        self.assertEqual(usage["account"], "acct-1")
        self.assertEqual(self.read_json(self.events / "hooks.json")["state"], "busy")

        snapshot = usage_ledger.snapshot()
        entry = next(item for item in snapshot["sources"] if item["source"] == "hooks")
        self.assertEqual(entry["context"]["percent"], 85.0)
        self.assertEqual(entry["alerts"], [
            {"level": "warn", "text": "上下文已用 85%"},
            {"level": "warn", "text": "额度已用 95%"},
        ])
        self.assertEqual(snapshot["alerts"], [
            {"level": "warn", "text": "测试 工具：上下文已用 85%"},
            {"level": "warn", "text": "测试 工具：额度已用 95%"},
        ])

        self.run_report(["--source", "hooks", "--state", "waiting", "--today-input", "150"])
        usage = self.read_json(usage_path)
        self.assertEqual(usage["today"], {
            "input_tokens": 150,
            "output_tokens": 20,
            "cache_read_tokens": 30,
            "cache_write_tokens": 40,
            "cost_usd": 0.5,
        })
        self.assertEqual(usage["context"], {"used_tokens": 85, "limit_tokens": 100})
        self.assertEqual(usage["limits"], [
            {"name": "周 额度", "used_percent": 95.0, "resets_at": reset},
        ])
        self.assertEqual(usage["label"], "测试 工具")
        self.assertEqual(usage["account"], "acct-1")
        self.assertEqual(self.read_json(self.events / "hooks.json")["state"], "waiting")

        payload = {
            "source": "hooks",
            "today": {"output_tokens": 25},
            "context": {"used_tokens": 96, "limit_tokens": 100},
            "limits": [{"name": "daily", "used_percent": 100, "resets_at": None}],
            "model": "test-model",
        }
        self.run_report([
            "--source", "hooks", "--state", "done",
            "--usage-json", json.dumps(payload, ensure_ascii=False),
        ])
        usage = self.read_json(usage_path)
        self.assertEqual(usage["today"], {
            "input_tokens": 150,
            "output_tokens": 25,
            "cache_read_tokens": 30,
            "cache_write_tokens": 40,
            "cost_usd": 0.5,
        })
        self.assertEqual(usage["context"], {"used_tokens": 96, "limit_tokens": 100})
        self.assertEqual(usage["limits"], [
            {"name": "daily", "used_percent": 100.0, "resets_at": None},
        ])
        self.assertEqual(usage["model"], "test-model")
        self.assertEqual(usage["label"], "测试 工具")
        self.assertEqual(self.read_json(self.events / "hooks.json")["state"], "done")

        snapshot = usage_ledger.snapshot()
        entry = next(item for item in snapshot["sources"] if item["source"] == "hooks")
        self.assertEqual(entry["alerts"], [
            {"level": "critical", "text": "上下文已用 96%"},
            {"level": "critical", "text": "额度已用 100%"},
        ])
        self.assertEqual([alert["level"] for alert in snapshot["alerts"]], ["critical", "critical"])

        event_before = (self.events / "hooks.json").read_bytes()
        self.run_report(["--source", "hooks", "--today-input", "0"])
        usage = self.read_json(usage_path)
        self.assertEqual(usage["today"]["input_tokens"], 0)
        self.assertEqual(usage["today"]["output_tokens"], 25)
        self.assertEqual(usage["today"]["cost_usd"], 0.5)
        self.assertEqual((self.events / "hooks.json").read_bytes(), event_before)

    def test_midnight_reset_expiry_and_partial_updates(self):
        midnight = int(time.mktime((2027, 1, 1, 0, 0, 0, 0, 0, -1)))
        parser = report_agent._build_parser()

        def update(at, *flags):
            report_agent._process_usage(parser.parse_args(flags), "hooks", at * 1000, None)

        update(midnight - 1, "--today-input", "1234", "--cost-usd", "2.75",
               "--context-used", "194000", "--context-limit", "0",
               "--limit", f"expired=100:{midnight}", "--limit", f"valid=25:{midnight + 3600}")
        with patch("time.time", return_value=midnight):
            entry = usage_ledger.snapshot()["sources"][0]
            self.assertEqual(entry["today"]["input_tokens"], 0)
            self.assertEqual(entry["today"]["cost_usd"], 0)
            self.assertEqual([item["name"] for item in entry["limits"]], ["valid"])
            self.assertFalse(entry["alerts"])
            update(midnight, "--context-used", "194001")
            entry = usage_ledger.snapshot()["sources"][0]
            self.assertFalse(entry["alerts"])
            self.assertEqual(entry["context"]["limit_tokens"], 0)
            self.assertEqual(entry["today"]["input_tokens"], 0)
            self.assertEqual(entry["today"]["cost_usd"], 0)
        update(midnight + 1, "--today-input", "100", "--context-limit", "200000", "--limit", "weekly=100")
        later = midnight + 3 * 86400
        with patch("time.time", return_value=later):
            self.assertFalse(usage_ledger.snapshot()["sources"])
            update(later, "--model", "demo")
            entry = usage_ledger.snapshot()["sources"][0]
            self.assertFalse(entry["limits"])
            self.assertFalse(entry["alerts"])
            self.assertEqual(entry["today"]["input_tokens"], 0)
            self.assertEqual(entry["context"]["used_tokens"], 0)

    def test_missing_limit_still_gets_default_on_first_context_sample(self):
        self.run_report(["--source", "hooks", "--label", "demo"])
        self.run_report(["--source", "hooks", "--context-used", "21000"])
        self.assertEqual(usage_ledger.snapshot()["sources"][0]["context"]["limit_tokens"], 200000)

    def test_bad_inputs_preserve_existing_records(self):
        self.run_report(["--source", "hooks", "--state", "busy", "--today-input", "7"])
        event_path = self.events / "hooks.json"
        usage_path = self.ledger / "hooks.json"
        before_event = event_path.read_bytes()
        before_usage = usage_path.read_bytes()

        cases = [
            (["--source", "hooks"], b"{broken"),
            (["--source", "hooks"], b"null"),
            (["--source", "hooks"], json.dumps({"hook_event_name": "DefinitelyUnknown"}).encode("utf-8")),
            (["--source", "hooks"], json.dumps([{"hook_event_name": "Stop"}]).encode("utf-8")),
            (
                ["--source", "hooks"],
                b'{"hook_event_name":"Stop","prompt":"' + b"x" * (1024 * 1024 + 100) + b'"}',
            ),
            (["--source", "hooks", "--usage-json", "{bad"], b""),
            (["--source", "hooks"], b""),
        ]
        for args, stdin in cases:
            result = self.run_report(args, stdin=stdin)
            self.assertTrue(result.stderr.strip(), (args, stdin[:40]))
            self.assertEqual(event_path.read_bytes(), before_event)
            self.assertEqual(usage_path.read_bytes(), before_usage)

        self.run_report(["--source", "../evil", "--state", "busy"], expect=2)
        self.assertFalse((self.tmp / "evil.json").exists())
        self.run_report(["--state", "working"], expect=2)
        help_result = self.run_report(["--help"])
        self.assertIn(b"--source", help_result.stdout)
        self.assertIn(b"report_agent.py", help_result.stdout)


class TestSourceContract(IsolatedCase):
    def test_mcp_excludes_private_ledger_and_unknown_fields(self):
        sample = {"clients": [{"source": "codex"}], "states": {"codex": {"state": "idle"}},
                  "usage": {"codex": {"windows": []}, "deepseek": {"status": "unconfigured"},
                            "ledger": {"sources": [{"account": SECRET}]}, "extra": SECRET},
                  "extra": SECRET}
        with patch.object(mcp_bridge, "read_local_json", return_value=sample):
            for args in ({}, {"source": "codex"}):
                result = mcp_bridge.call_tool(1, {"name": "read_ai_snapshot", "arguments": args})
                text = result["content"][0]["text"]
                self.assertNotIn(SECRET, text)
                self.assertNotIn("ledger", text)
                self.assertIn("windows", text)

    def test_classes_are_importable_and_names_are_unique(self):
        classes = (ClaudeCodeSource, GeminiCliSource, HookBridgeSource)
        names = []
        for cls in classes:
            self.assertTrue(issubclass(cls, StateSource))
            source = cls()
            names.append(source.name)
            self.assertIsNone(self.poll_checked(source))
        self.assertEqual(names, ["claude", "gemini", "hooks"])
        self.assertEqual(len(set(names)), 3)

        for name, cls in zip(names, classes):
            source = cls()
            self.write_event(name, "busy")
            result = self.poll_checked(source)
            self.assertEqual(result["state"], "busy")
            self.assertNotIn("source", result)


if __name__ == "__main__":
    unittest.main(verbosity=2)
