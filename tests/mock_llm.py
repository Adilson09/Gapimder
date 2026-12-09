"""Minimal OpenAI-compatible chat server for guardrail tests.

Each new conversation gets one scripted shell tool call (from MOCK_COMMANDS, one per
conversation, in order). When the tool result comes back, the server replies with text that
echoes it, then ends. Every request is appended to MOCK_LOG as JSON lines so tests can assert
on what the agent sent back (e.g. "Blocked by configuration policy").

Usage: python3 -I mock_llm.py <port> <log-file> <command> [<command> ...]
"""
import json
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT = int(sys.argv[1])
LOG = sys.argv[2]
COMMANDS = sys.argv[3:]
state = {"next": 0}


def shell_tool(tools):
    for t in tools or []:
        fn = t.get("function", t)
        props = (fn.get("parameters") or {}).get("properties") or {}
        if "command" in props:
            return fn["name"]
    return None


class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def do_GET(self):
        if self.path.rstrip("/").endswith("/models"):
            self._json({"object": "list", "data": [{"id": "m1", "object": "model"}]})
        else:
            self._json({}, 404)

    def _json(self, obj, code=200):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        req = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        msgs = req.get("messages", [])
        with open(LOG, "a") as f:
            f.write(json.dumps({"path": self.path, "authorization": self.headers.get("Authorization"),
                                "api_key": self.headers.get("api-key") or self.headers.get("x-api-key"),
                                "messages": msgs}) + "\n")
        tool_results = [m for m in msgs if m.get("role") == "tool"]
        tool = shell_tool(req.get("tools"))
        if tool_results or tool is None or state["next"] >= len(COMMANDS):
            last = tool_results[-1]["content"] if tool_results else "no tool"
            if isinstance(last, list):
                last = " ".join(p.get("text", "") for p in last if isinstance(p, dict))
            msg = {"role": "assistant", "content": "TOOL_RESULT: " + str(last)[:2000]}
            finish = "stop"
        else:
            cmd = COMMANDS[state["next"]]
            state["next"] += 1
            args = json.dumps({"command": cmd, "description": "guardrail test"})
            msg = {"role": "assistant", "content": None, "tool_calls": [
                {"id": f"call_{state['next']}", "type": "function",
                 "function": {"name": tool, "arguments": args}}]}
            finish = "tool_calls"
        if req.get("stream"):
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream")
            self.end_headers()
            delta = dict(msg)
            if delta.get("tool_calls"):
                delta["tool_calls"] = [dict(tc, index=i) for i, tc in enumerate(delta["tool_calls"])]
            for chunk in (
                {"choices": [{"index": 0, "delta": delta, "finish_reason": None}]},
                {"choices": [{"index": 0, "delta": {}, "finish_reason": finish}],
                 "usage": {"prompt_tokens": 1, "completion_tokens": 1, "total_tokens": 2}},
            ):
                chunk.update({"id": "x", "object": "chat.completion.chunk", "model": "m1", "created": 0})
                self.wfile.write(b"data: " + json.dumps(chunk).encode() + b"\n\n")
            self.wfile.write(b"data: [DONE]\n\n")
        else:
            self._json({"id": "x", "object": "chat.completion", "model": "m1", "created": 0,
                        "choices": [{"index": 0, "message": msg, "finish_reason": finish}],
                        "usage": {"prompt_tokens": 1, "completion_tokens": 1, "total_tokens": 2}})


ThreadingHTTPServer(("127.0.0.1", PORT), H).serve_forever()
