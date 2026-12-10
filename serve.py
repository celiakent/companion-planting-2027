"""Local preview server for this site:  python3 serve.py   then open http://localhost:8123

- Pages reload by themselves whenever a file in the site changes.
- Nothing is cached, so you always see the latest version.
- Supports video seeking (byte ranges), which Safari needs to play the homepage painting.

Only for previewing on your computer. It isn't needed to host the site.
"""
import io
import os
import re
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.abspath(__file__))
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8123
SKIP = {"art-source", "node_modules"}

# Added to every page: ask the server every 0.8 s whether anything changed, and reload if it did.
RELOAD = b"""<script>/* added by serve.py: auto-reload while previewing */
(function () { var v = null; function tick() {
  fetch("/__version", { cache: "no-store" }).then(function (r) { return r.text(); }).then(function (t) {
    if (v !== null && t !== v) { location.reload(); return; } v = t; setTimeout(tick, 800);
  }).catch(function () { setTimeout(tick, 1500); });
} tick(); })();
</script>"""


def version():
    """A fingerprint of the site's files: changes when any file is edited, added or removed."""
    newest, count = 0, 0
    for dirpath, dirnames, filenames in os.walk(ROOT):
        dirnames[:] = [d for d in dirnames if not d.startswith(".") and d not in SKIP]
        for name in filenames:
            if name.startswith("."):
                continue
            try:
                newest = max(newest, os.stat(os.path.join(dirpath, name)).st_mtime_ns)
                count += 1
            except OSError:
                pass
    return f"{newest}-{count}"


class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, fmt, *args):
        if not self.path.startswith("/__version"):
            super().log_message(fmt, *args)

    def _send(self, body, ctype, status=200, extra=()):
        self.send_response(status)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        for k, v in extra:
            self.send_header(k, v)
        self.end_headers()
        return io.BytesIO(body)

    def send_head(self):
        url_path = self.path.split("?", 1)[0].split("#", 1)[0]
        if url_path == "/__version":
            return self._send(version().encode(), "text/plain")

        path = self.translate_path(self.path)
        if os.path.isdir(path) and url_path.endswith("/") and os.path.isfile(os.path.join(path, "index.html")):
            path = os.path.join(path, "index.html")

        # pages: add the auto-reload script
        if os.path.isfile(path) and path.endswith((".html", ".htm")):
            with open(path, "rb") as f:
                html = f.read()
            i = html.lower().rfind(b"</body>")
            html = html[:i] + RELOAD + html[i:] if i >= 0 else html + RELOAD
            return self._send(html, "text/html; charset=utf-8")

        # byte ranges (video)
        rng = self.headers.get("Range")
        if rng and os.path.isfile(path):
            m = re.fullmatch(r"bytes=(\d*)-(\d*)", rng.strip())
            size = os.path.getsize(path)
            if m and (m.group(1) or m.group(2)):
                if m.group(1):
                    start = int(m.group(1))
                    end = min(int(m.group(2)), size - 1) if m.group(2) else size - 1
                else:
                    start, end = max(0, size - int(m.group(2))), size - 1
                if start > end or start >= size:
                    self.send_response(416)
                    self.send_header("Content-Range", f"bytes */{size}")
                    self.send_header("Content-Length", "0")
                    self.end_headers()
                    return None
                with open(path, "rb") as f:
                    f.seek(start)
                    body = f.read(end - start + 1)
                return self._send(body, self.guess_type(path), 206,
                                  [("Content-Range", f"bytes {start}-{end}/{size}"), ("Accept-Ranges", "bytes")])

        return super().send_head()


if __name__ == "__main__":
    server = ThreadingHTTPServer(("", PORT), partial(Handler, directory=ROOT))
    print(f"Serving the site at http://localhost:{PORT}  (sketch design: http://localhost:{PORT}/sketch/)")
    print("Pages reload by themselves when files change. Press Ctrl+C to stop.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
