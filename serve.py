#!/usr/bin/env python3
"""Serve the site locally and open it in a browser.

ES modules and WebGPU need http:// (not file://), so double-clicking index.html does not work.
Usage: python3 serve.py [port]       (default port 8000; Ctrl+C to stop)
"""
import functools
import http.server
import mimetypes
import pathlib
import socketserver
import sys
import threading
import webbrowser

ROOT = pathlib.Path(__file__).resolve().parent / "site"
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8000

# Some Python builds map these wrongly or not at all; browsers refuse modules served as text/plain.
for ext, kind in {".js": "text/javascript", ".mjs": "text/javascript", ".woff2": "font/woff2",
                  ".json": "application/json", ".csv": "text/csv", ".svg": "image/svg+xml"}.items():
    mimetypes.add_type(kind, ext)


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      ".js": "text/javascript", ".mjs": "text/javascript", ".woff2": "font/woff2"}

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def log_message(self, fmt, *args):  # quieter console
        if not str(args[1] if len(args) > 1 else "").startswith(("2", "3")):
            super().log_message(fmt, *args)


class Server(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def main():
    if not (ROOT / "index.html").exists():
        sys.exit(f"site/index.html not found next to {__file__}")
    with Server(("127.0.0.1", PORT), functools.partial(Handler, directory=str(ROOT))) as httpd:
        url = f"http://127.0.0.1:{PORT}/"
        print(f"Serving {ROOT} at {url}  (Ctrl+C to stop)")
        print(f"  Blueprint: {url}index.html   Fab: {url}fab.html   Game: {url}game.html")
        threading.Timer(0.5, lambda: webbrowser.open(url)).start()
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nStopped.")


if __name__ == "__main__":
    main()
