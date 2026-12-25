"""Detect supported Windows clients and store this app's account authorization."""

import ctypes
from ctypes import wintypes
import os
from pathlib import Path
import re
import shutil
from tempfile import NamedTemporaryFile


CLIENTS = {
    "codex": ("Codex", ("codex",), (".codex",), ("openai codex", "codex")),
    "dsh": ("DeepSeek Harness", ("dsh",), (".dsh",), ("deepseek harness", "dsh desktop")),
    "coopanion": ("Coopanion", ("coopanion",), (), ("coopanion",)),
    "claude": ("Claude Code", ("claude",), (".claude",), ("claude code",)),
    "gemini": ("Gemini CLI", ("gemini",), (".gemini",), ("gemini cli",)),
    "antigravity": ("Antigravity", ("antigravity",), (".gemini/antigravity",), ("antigravity",)),
    "opencode": ("OpenCode", ("opencode",), (".config/opencode",), ("opencode",)),
    "hermes": ("Hermes Agent", ("hermes",), (".hermes",), ("hermes agent",)),
    "qwen": ("Qwen Code", ("qwen",), (".qwen",), ("qwen code",)),
}


def data_dir() -> Path:
    return Path(os.environ.get("LOCALAPPDATA") or Path.home() / ".config") / "ai-state-dock"


def installed_names() -> set[str]:
    if os.name != "nt":
        return set()
    import winreg

    names = set()
    for root in (winreg.HKEY_CURRENT_USER, winreg.HKEY_LOCAL_MACHINE):
        for view in (winreg.KEY_WOW64_64KEY, winreg.KEY_WOW64_32KEY):
            try:
                with winreg.OpenKey(root, r"Software\Microsoft\Windows\CurrentVersion\Uninstall",
                                    access=winreg.KEY_READ | view) as entries:
                    for index in range(winreg.QueryInfoKey(entries)[0]):
                        try:
                            with winreg.OpenKey(entries, winreg.EnumKey(entries, index)) as entry:
                                names.add(winreg.QueryValueEx(entry, "DisplayName")[0].casefold())
                        except (OSError, AttributeError):
                            continue
            except OSError:
                continue
    return names


def codex_executable() -> str | None:
    for value in (os.environ.get("AI_STATE_CODEX_EXE"), os.environ.get("CODEX_APP_RUNTIME_CLI_PATH"),
                  shutil.which("codex.exe" if os.name == "nt" else "codex")):
        if value and Path(value).is_file():
            return value
    if os.name == "nt":
        packages = Path(os.environ.get("ProgramFiles", r"C:\Program Files")) / "WindowsApps"
        try:
            matches = packages.glob("OpenAI.Codex_*_x64__*/app/resources/codex.exe")
            return str(max(matches, key=lambda p: p.stat().st_mtime))
        except (OSError, ValueError):
            pass
    return None


def discover_clients(configured: set[str]) -> list[dict]:
    installed = installed_names()
    results = []
    for name, (label, commands, homes, aliases) in CLIENTS.items():
        found = set()
        if any(shutil.which(command) for command in commands) or (name == "codex" and codex_executable()):
            found.add("command")
        if any(Path.home().joinpath(home).is_dir() for home in homes):
            found.add("profile")
        if any(product == alias or product.startswith(alias + " ") for alias in aliases for product in installed):
            found.add("installed")
        if name == "coopanion" and (Path(os.environ.get("LOCALAPPDATA", "")) / "Programs/Coopanion").is_dir():
            found.add("installed")
        if found or name in configured:
            results.append({"source": name, "label": label, "evidence": sorted(found),
                            "status_supported": name in configured})
    return results


KEY_FORMAT = re.compile(r"[!-~]{1,256}")


class DataBlob(ctypes.Structure):
    _fields_ = [("size", wintypes.DWORD), ("data", ctypes.POINTER(ctypes.c_ubyte))]


def dpapi(data: bytes, *, protect: bool) -> bytes:
    storage = (ctypes.c_ubyte * len(data)).from_buffer_copy(data)
    source, result = DataBlob(len(data), storage), DataBlob()
    crypt = ctypes.WinDLL("crypt32", use_last_error=True)
    kernel = ctypes.WinDLL("kernel32", use_last_error=True)
    # Machine scope allows the existing S4U scheduled task to use the credential.
    # Access to the encrypted file is limited by the Windows user profile ACL.
    operation = crypt.CryptProtectData if protect else crypt.CryptUnprotectData
    operation.argtypes = (ctypes.POINTER(DataBlob), ctypes.c_void_p, ctypes.c_void_p,
                          ctypes.c_void_p, ctypes.c_void_p, wintypes.DWORD, ctypes.POINTER(DataBlob))
    operation.restype = wintypes.BOOL
    if not operation(ctypes.byref(source), None, None, None, None,
                     0x05 if protect else 0x01, ctypes.byref(result)):
        raise ctypes.WinError(ctypes.get_last_error())
    try:
        return ctypes.string_at(result.data, result.size)
    finally:
        kernel.LocalFree.argtypes = (ctypes.c_void_p,)
        kernel.LocalFree.restype = ctypes.c_void_p
        kernel.LocalFree(result.data)


def load_deepseek_key() -> str:
    if os.name == "nt":
        try:
            with (data_dir() / "deepseek.key.dpapi").open("rb") as file:
                raw = file.read(16385)
        except FileNotFoundError:
            pass
        else:
            if len(raw) > 16384:
                raise ValueError("invalid credential record")
            # Empty is a saved disconnect, including when an environment key exists.
            key = dpapi(raw, protect=False).decode("ascii").removeprefix("deepseek:")
            if key and not KEY_FORMAT.fullmatch(key):
                raise ValueError("invalid credential record")
            return key
    key = os.environ.get("AI_STATE_DEEPSEEK_API_KEY", "")
    return key if KEY_FORMAT.fullmatch(key) else ""


def save_deepseek_key(key: str) -> None:
    if os.name != "nt":
        return
    directory = data_dir()
    directory.mkdir(parents=True, exist_ok=True)
    protected = dpapi(f"deepseek:{key}".encode("ascii"), protect=True)
    path = None
    try:
        with NamedTemporaryFile(dir=directory, prefix="deepseek-", delete=False) as temporary:
            path = Path(temporary.name)
            temporary.write(protected)
        path.replace(directory / "deepseek.key.dpapi")
    finally:
        if path is not None:
            path.unlink(missing_ok=True)
