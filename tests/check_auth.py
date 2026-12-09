"""Exit 0 if every request in a mock_llm.py log carried the expected Authorization header and no API key.
Usage: python3 -I check_auth.py <log> "<expected Authorization value>"
"""
import json
import sys

rows = [json.loads(line) for line in open(sys.argv[1])]
ok = bool(rows) and all(r.get("authorization") == sys.argv[2] and not r.get("api_key") for r in rows)
for r in rows:
    print(r.get("path"), r.get("authorization"), r.get("api_key"))
sys.exit(0 if ok else 1)
