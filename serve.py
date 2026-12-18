#!/usr/bin/env python3
"""Serves the Tageswort site to the Cloudflare tunnel with security headers.

    python3 serve.py --port 8805 --directory "$HOME/Library/Application Support/Tageswort/site"

It differs from `python3 -m http.server` in four ways: every response carries
security headers, directories are never listed, files whose name starts with
a dot are never served, and the log leaves out query strings, which can hold
one-time sign-in codes.
"""
import argparse
import json
import os
from functools import partial
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlsplit

YEAR = 365 * 24 * 60 * 60
# Data files change with a release, a new reflection, or a news run. Ten minutes lets
# Cloudflare answer most requests while every change still arrives within ten minutes.
DATA = "public, max-age=600"


def account_origin(directory, cache={}):
    """The sign-in service named in api/account.json, which the page may contact."""
    path = os.path.join(directory, "api", "account.json")
    try:
        modified = os.stat(path).st_mtime
    except OSError:
        return ""
    if cache.get("modified") != modified:
        origin = ""
        try:
            with open(path, encoding="utf-8") as file:
                address = urlsplit(json.load(file).get("url") or "")
            local = address.hostname in ("localhost", "127.0.0.1")
            if address.scheme == "https" or (address.scheme == "http" and local):
                origin = f"{address.scheme}://{address.netloc}"
        except (OSError, ValueError, AttributeError):
            pass
        cache.update(modified=modified, origin=origin)
    return cache["origin"]


def cache_control(path, query, status):
    if status >= 400:
        return "no-store"
    if path.startswith("/assets/") and "v" in parse_qs(query):
        # Every release raises ?v=, so a versioned asset never changes.
        return f"public, max-age={YEAR}, immutable"
    if path.startswith(("/assets/", "/icons/", "/api/calendar/", "/bible/")):
        return "public, max-age=86400"
    if path.startswith("/api/reflections/"):
        return "public, max-age=3600"
    if path.endswith(".json"):
        return DATA
    # Pages always come fresh, so a release and a sign-in show the current page. They
    # also reach the reader unchanged: no scripts injected on the way, which the page's
    # content security policy would refuse anyway.
    return "no-cache, no-transform"


class Handler(SimpleHTTPRequestHandler):
    server_version = "Tageswort"
    sys_version = ""

    def send_head(self):
        path = urlsplit(self.path).path
        if any(part.startswith(".") for part in path.split("/")):
            self.send_error(HTTPStatus.NOT_FOUND)
            return None
        return super().send_head()

    def list_directory(self, path):
        self.send_error(HTTPStatus.NOT_FOUND)
        return None

    def send_response(self, code, message=None):
        self._status = int(code)
        super().send_response(code, message)

    def end_headers(self):
        address = urlsplit(self.path)
        connect = " ".join(filter(None, ["'self'", account_origin(self.directory)]))
        policy = "; ".join([
            "default-src 'none'",
            "script-src 'self'",
            "style-src 'self'",
            "img-src 'self'",
            f"connect-src {connect}",
            "manifest-src 'self'",
            "base-uri 'none'",
            "form-action 'self'",
            "frame-ancestors 'none'",
        ])
        headers = {
            "Content-Security-Policy": policy,
            "Strict-Transport-Security": f"max-age={YEAR}",
            "X-Content-Type-Options": "nosniff",
            "X-Frame-Options": "DENY",
            "Referrer-Policy": "strict-origin-when-cross-origin",
            "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
            "Cross-Origin-Opener-Policy": "same-origin",
            "Cache-Control": cache_control(address.path, address.query, getattr(self, "_status", 200)),
        }
        for name, value in headers.items():
            self.send_header(name, value)
        super().end_headers()

    def log_request(self, code="-", size="-"):
        path = urlsplit(self.path).path if hasattr(self, "path") else "-"
        self.log_message('"%s %s" %s', getattr(self, "command", "-"), path, int(code) if str(code).isdigit() else code)


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--port", type=int, default=8805)
    parser.add_argument("--bind", default="127.0.0.1")
    parser.add_argument("--directory", default=os.path.join(os.path.dirname(os.path.abspath(__file__)), "public"))
    options = parser.parse_args()
    handler = partial(Handler, directory=options.directory)
    with ThreadingHTTPServer((options.bind, options.port), handler) as server:
        server.serve_forever()


if __name__ == "__main__":
    main()
