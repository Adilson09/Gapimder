"""Read a rendered system config on stdin; print it with its model provider aimed at a local mock.

Azure: the real `azure` provider gets a baseURL override, so its Entra ID token injection is
exercised. Vertex cannot be redirected, so for GCP a `mock` OpenAI-compatible provider is added and
allowed; the shared tool policies are what that run tests.
Usage: render.py ... | python3 -I point_at_mock.py <port>
"""
import json
import sys

port = sys.argv[1]
d = json.load(sys.stdin)
pid = next(iter(d["providers"]))
if pid == "azure":
    d["providers"]["azure"]["settings"]["baseURL"] = f"http://127.0.0.1:{port}/v1"
    d["providers"]["azure"]["models"] = {"m1": {}}
else:
    d["providers"]["mock"] = {
        "package": "@opencode/ai/providers/openai-compatible",
        "settings": {"baseURL": f"http://127.0.0.1:{port}/v1", "apiKey": "x"},
        "models": {"m1": {}},
    }
    d["policies"].append({"action": "provider.use", "resource": "mock", "effect": "allow"})
json.dump(d, sys.stdout, indent=1)
