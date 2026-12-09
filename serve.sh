#!/bin/sh
# Serve the site on http://127.0.0.1:8000 (or the port given) and open a browser.
cd "$(dirname "$0")" && exec python3 serve.py "$@"
