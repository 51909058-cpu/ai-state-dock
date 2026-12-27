"""Read-only account data for the local dashboard."""

import asyncio
from http.client import HTTPSConnection, HTTPException
import json
import re
import time

from local_ai import load_deepseek_key, save_deepseek_key
from usage_ledger import snapshot as ledger_snapshot


AMOUNT = re.compile(r"[0-9]{1,16}(?:\.[0-9]{1,12})?")
BALANCE_REFRESH = 60


def codex_snapshot(record: dict) -> dict | None:
    rate = record.get("payload", {}).get("rate_limits")
    return normalize_codex_limits(rate, record.get("timestamp"), "local_log")


def normalize_codex_limits(rate: dict, observed_at, source: str) -> dict | None:
    if not isinstance(rate, dict) or rate.get("limitId", rate.get("limit_id")) not in (None, "codex"):
        return None
    windows = []
    for slot in ("primary", "secondary"):
        window = rate.get(slot)
        if not isinstance(window, dict):
            continue
        used = window.get("usedPercent", window.get("used_percent"))
        minutes = window.get("windowDurationMins", window.get("window_minutes"))
        reset = window.get("resetsAt", window.get("resets_at"))
        if type(used) not in (int, float) or not 0 <= used <= 100:
            continue
        if type(minutes) is not int or not 0 < minutes <= 525600:
            continue
        if reset is not None and (type(reset) is not int or not 0 < reset < 253402300800):
            continue
        windows.append({"minutes": minutes, "remaining": round(100 - used, 1), "resets_at": reset})
    if not windows:
        return None
    credits = rate.get("credits")
    balance = credits.get("balance") if isinstance(credits, dict) else None
    return {
        "observed_at": observed_at,
        "source": source,
        "windows": windows,
        "credits": balance if isinstance(balance, str) and AMOUNT.fullmatch(balance) else None,
    }


def read_deepseek_balance(key: str) -> dict:
    connection = HTTPSConnection("api.deepseek.com", timeout=5)
    try:
        connection.request("GET", "/user/balance", headers={"Authorization": f"Bearer {key}", "Accept": "application/json"})
        with connection.getresponse() as response:
            if response.status in (401, 403):
                return {"status": "unauthorized"}
            if response.status != 200:
                return {"status": "error"}
            data = json.loads(response.read(32768))
    finally:
        connection.close()
    balances = []
    for item in data["balance_infos"]:
        currency, amount = item["currency"], item["total_balance"]
        if currency in ("CNY", "USD") and isinstance(amount, str) and AMOUNT.fullmatch(amount):
            balances.append({"currency": currency, "amount": amount})
    if not balances or type(data.get("is_available")) is not bool:
        return {"status": "error"}
    return {"status": "ready", "balances": balances, "available": data["is_available"], "observed_at": int(time.time())}


class AccountUsage:
    def __init__(self, codex, live_codex):
        self.codex = codex
        self.live_codex = live_codex
        try:
            self.key = load_deepseek_key()
            self.balance = {"status": "pending" if self.key else "unconfigured"}
        except (OSError, ValueError):
            self.key = ""
            self.balance = {"status": "credential_error"}
        self.changed = asyncio.Event()
        self.generation = 0

    def set_deepseek_key(self, key: str) -> None:
        save_deepseek_key(key)
        self.key = key
        self.balance = {"status": "pending" if key else "unconfigured"}
        self.generation += 1
        self.changed.set()

    def snapshot(self) -> dict:
        snapshot = self.live_codex.usage_snapshot or (self.codex.usage_snapshot if self.codex else None)
        if snapshot:
            now = time.time()
            snapshot = dict(snapshot, windows=[
                dict(window, remaining=None) if window["resets_at"] and window["resets_at"] <= now else window
                for window in snapshot["windows"]
            ])
        return {"codex": snapshot, "deepseek": self.balance, "ledger": ledger_snapshot()}

    async def run(self) -> None:
        while True:
            self.changed.clear()
            if not self.key:
                await self.changed.wait()
                continue
            await self.refresh_balance(self.key, self.generation)
            try:
                await asyncio.wait_for(self.changed.wait(), BALANCE_REFRESH)
            except asyncio.TimeoutError:
                pass

    async def refresh_balance(self, key: str, generation: int) -> None:
        try:
            balance = await asyncio.to_thread(read_deepseek_balance, key)
        except (OSError, HTTPException, ValueError, KeyError, TypeError, RecursionError):
            balance = {"status": "error"}
        if self.generation == generation:
            if balance["status"] == "error" and "observed_at" in self.balance:
                balance = dict(self.balance, status="stale")
            self.balance = balance
