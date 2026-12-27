"""stdio MCP server for the AI State Dock's local, read-only account view."""

import argparse
from http.client import HTTPException
import json
import sys

from state_sources.base import read_local_json


VERSIONS = ("2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05")
TOOLS = [
    {"name": "list_ai_clients", "description": "List recognized local AI clients.",
     "inputSchema": {"type": "object", "properties": {}, "additionalProperties": False},
     "annotations": {"readOnlyHint": True, "openWorldHint": False}},
    {"name": "read_ai_snapshot", "description": "Read local AI status, Codex quota and DeepSeek balance. Excludes the usage ledger.",
     "inputSchema": {"type": "object", "properties": {
         "source": {"type": "string", "description": "Optional client ID from list_ai_clients."}},
         "additionalProperties": False},
     "annotations": {"readOnlyHint": True, "openWorldHint": False}},
]


def reply(request_id, *, result=None, code=None, message=None) -> dict:
    response = {"jsonrpc": "2.0", "id": request_id}
    if code is not None:
        response["error"] = {"code": code, "message": message}
    else:
        response["result"] = result
    return response


def tool_content(payload: dict, *, error: bool = False) -> dict:
    return {"content": [{"type": "text", "text": json.dumps(payload, ensure_ascii=False)}],
            "isError": error}


def call_tool(port: int, params: dict) -> dict:
    name, args = params.get("name"), params.get("arguments", {})
    if (name not in {tool["name"] for tool in TOOLS} or not isinstance(args, dict)
            or args.keys() - ({"source"} if name == "read_ai_snapshot" else set())
            or ("source" in args and not isinstance(args["source"], str))):
        raise ValueError("invalid tool or arguments")
    try:
        data = read_local_json(f"http://127.0.0.1:{port}/local-ai")
    except (OSError, HTTPException, ValueError):
        return tool_content({"error": "AI State Dock local service is unavailable"}, error=True)
    if name == "list_ai_clients":
        return tool_content({"clients": data["clients"]})
    source = args.get("source")
    if source is None:
        # The local UI also receives a ledger with user-supplied names and
        # costs. Never forward it (or future UI-only fields) to MCP clients.
        return tool_content({"clients": data["clients"], "states": data["states"],
                             "usage": {key: data["usage"].get(key) for key in ("codex", "deepseek")}})
    if source not in data["states"]:
        return tool_content({"error": "unknown AI client"}, error=True)
    usage = {"codex": "codex", "dsh": "deepseek"}.get(source)
    return tool_content({"source": source, **data["states"][source],
                         "usage": data["usage"].get(usage)})


def dispatch(message, port: int) -> dict | None:
    if not isinstance(message, dict) or message.get("jsonrpc") != "2.0":
        return reply(None, code=-32600, message="Invalid Request")
    method, params = message.get("method"), message.get("params", {})
    if not isinstance(method, str):
        return reply(message.get("id"), code=-32600, message="Invalid Request")
    if "id" not in message:
        return None
    request_id = message["id"]
    if not isinstance(params, dict):
        return reply(request_id, code=-32602, message="Invalid params")
    if method == "initialize":
        version = params.get("protocolVersion")
        return reply(request_id, result={
            "protocolVersion": version if version in VERSIONS else VERSIONS[0],
            "serverInfo": {"name": "ai-state-dock", "version": "1.0.0"},
            "capabilities": {"tools": {}},
        })
    if method == "ping":
        return reply(request_id, result={})
    if method == "tools/list":
        return reply(request_id, result={"tools": TOOLS})
    if method == "tools/call":
        try:
            return reply(request_id, result=call_tool(port, params))
        except (ValueError, TypeError):
            return reply(request_id, code=-32602, message="Invalid tool or arguments")
    return reply(request_id, code=-32601, message="Method not found")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, choices=range(1, 65536), default=8765,
                        metavar="PORT", help="local AI State Dock HTTP port")
    args = parser.parse_args()
    for line in sys.stdin.buffer:
        try:
            response = dispatch(json.loads(line), args.port)
        except (ValueError, RecursionError):
            response = reply(None, code=-32700, message="Parse error")
        if response is not None:
            sys.stdout.buffer.write(json.dumps(response, ensure_ascii=False).encode("utf-8") + b"\n")
            sys.stdout.buffer.flush()


if __name__ == "__main__":
    main()
