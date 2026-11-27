"""core.fetch against a local HTTP server: retries, atomic files, HTML guard, url_exists and
offline."""

import hashlib
import http.client
import http.server
import json
import os
import tempfile
import threading
import unittest
import urllib.error
from pathlib import Path
from unittest import mock

from pipeline.core import fetch, transfer

BODY = b"col_a,col_b\n1,2\n" * 100


class Handler(http.server.BaseHTTPRequestHandler):
    hits: dict = {}
    seen_headers: dict = {}

    def log_message(self, *args):
        pass

    def _send(self, code, body=b"", ctype="application/octet-stream"):
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def _route(self):
        path = self.path
        n = Handler.hits[path] = Handler.hits.get(path, 0) + 1
        Handler.seen_headers[path] = dict(self.headers)
        if path == "/ok":
            return self._send(200, BODY)
        if path == "/flaky":  # fails twice, then works
            return self._send(503) if n <= 2 else self._send(200, BODY)
        if path == "/down":
            return self._send(500)
        if path == "/missing":
            return self._send(404)
        if path == "/html":
            return self._send(200, b"<html>not found</html>", "text/html; charset=utf-8")
        if path in ("/short", "/short-once"):  # promise more bytes than sent, then hang up
            if path == "/short" or n == 1:
                self.send_response(200)
                self.send_header("Content-Length", str(len(BODY)))
                self.end_headers()
                self.wfile.write(BODY[:10])
                self.close_connection = True
                return
            return self._send(200, BODY)
        if path == "/nohead":  # like EIA: HEAD is refused, a ranged GET works
            if self.command == "HEAD":
                return self._send(503)
            return self._send(206 if "Range" in self.headers else 200, BODY[:1])
        self._send(404)

    do_GET = _route
    do_HEAD = _route


def setUpModule():
    os.environ["NO_PROXY"] = os.environ["no_proxy"] = "127.0.0.1,localhost"


class FetchTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        cls.base = f"http://127.0.0.1:{cls.server.server_address[1]}"
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()

    def setUp(self):
        Handler.hits.clear()
        self.tmp = tempfile.TemporaryDirectory()
        self.raw = Path(self.tmp.name)
        patches = [
            mock.patch.object(fetch, "RAW", self.raw),
            mock.patch.object(fetch, "BACKOFF", 0.0),
            mock.patch.object(fetch, "OFFLINE", False),
        ]
        for p in patches:
            p.start()
            self.addCleanup(p.stop)
        self.addCleanup(self.tmp.cleanup)

    def _dl(self, path, rel="f.csv", **kw):
        try:
            with mock.patch("builtins.print"):
                return fetch.download("src", self.base + path, rel, timeout=5, **kw)
        except urllib.error.HTTPError as exc:
            exc.close()
            raise

    def _leftovers(self):
        names = (p.name for p in (self.raw / "src").glob("*"))
        return sorted(n for n in names if n.endswith((".part", ".tmp")) or n.startswith("."))

    def test_download_records_manifest(self):
        dest = self._dl("/ok")
        self.assertEqual(dest.read_bytes(), BODY)
        m = fetch.read_manifest("src")["f.csv"]
        self.assertEqual(m["sha256"], hashlib.sha256(BODY).hexdigest())
        self.assertEqual(m["bytes"], len(BODY))
        self.assertEqual(m["url"], self.base + "/ok")
        self.assertEqual(self._leftovers(), [])

    def test_cached_file_is_not_refetched(self):
        self._dl("/ok")
        self._dl("/ok")
        self.assertEqual(Handler.hits["/ok"], 1)
        self._dl("/ok", force=True)
        self.assertEqual(Handler.hits["/ok"], 2)

    def test_reused_file_must_match_its_manifest(self):
        dest = self._dl("/ok")
        dest.write_bytes(BODY + b"edited")
        with self.assertRaises(fetch.CacheMismatchError):
            self._dl("/ok")
        with mock.patch.object(fetch, "OFFLINE", True), \
                self.assertRaises(fetch.CacheMismatchError):
            self._dl("/ok")
        (self.raw / "src" / "stray.csv").write_bytes(BODY)  # no manifest entry
        with self.assertRaises(fetch.CacheMismatchError):
            self._dl("/ok", "stray.csv")
        self.assertEqual(Handler.hits["/ok"], 1)
        self.assertEqual(self._dl("/ok", force=True).read_bytes(), BODY)

    def test_retries_transient_5xx(self):
        dest = self._dl("/flaky")
        self.assertEqual(dest.read_bytes(), BODY)
        self.assertEqual(Handler.hits["/flaky"], 3)

    def test_gives_up_after_retries_and_cleans_up(self):
        with self.assertRaises(urllib.error.HTTPError):
            self._dl("/down")
        self.assertEqual(Handler.hits["/down"], fetch.RETRIES)
        self.assertFalse((self.raw / "src" / "f.csv").exists())
        self.assertEqual(self._leftovers(), [])
        self.assertEqual(fetch.read_manifest("src"), {})

    def test_4xx_is_not_retried(self):
        with self.assertRaises(urllib.error.HTTPError):
            self._dl("/missing")
        self.assertEqual(Handler.hits["/missing"], 1)

    def test_failed_redownload_keeps_cached_file_and_manifest(self):
        self._dl("/ok")
        before = fetch.read_manifest("src")
        with self.assertRaises(urllib.error.HTTPError):
            self._dl("/down", force=True)
        self.assertEqual((self.raw / "src" / "f.csv").read_bytes(), BODY)
        self.assertEqual(fetch.read_manifest("src"), before)
        self.assertEqual(self._leftovers(), [])

    def test_truncated_body_is_retried_not_cached(self):
        with self.assertRaises(ConnectionError):
            self._dl("/short", "f.bin")
        self.assertEqual(Handler.hits["/short"], fetch.RETRIES)
        self.assertFalse((self.raw / "src" / "f.bin").exists())
        self.assertEqual(self._leftovers(), [])
        self.assertEqual(fetch.read_manifest("src"), {})

    def test_truncated_body_then_full(self):
        self.assertEqual(self._dl("/short-once", "f.bin").read_bytes(), BODY)
        self.assertEqual(Handler.hits["/short-once"], 2)
        self.assertEqual(fetch.read_manifest("src")["f.bin"]["bytes"], len(BODY))

    def test_html_guard_is_the_default(self):
        with self.assertRaises(transfer.UnexpectedContentError):
            self._dl("/html", "x.zip")
        self.assertFalse((self.raw / "src" / "x.zip").exists())
        self.assertEqual(Handler.hits["/html"], 1)
        self.assertEqual(fetch.read_manifest("src"), {})
        self.assertTrue(self._dl("/html", "page.html", allow_html=True).exists())  # opted out

    def test_extra_headers_are_sent(self):
        self._dl("/ok", headers={"X-Test": "yes"})
        self.assertEqual(Handler.seen_headers["/ok"].get("X-Test"), "yes")
        self.assertNotIn("partial", fetch.read_manifest("src")["f.csv"])
        self.assertTrue(Handler.seen_headers["/ok"].get("User-Agent").startswith("civ-canada/"))

    def test_range_request_is_noted_as_partial(self):
        self._dl("/nohead", "head.bin", headers={"Range": "bytes=0-0"})
        self.assertEqual(Handler.seen_headers["/nohead"].get("Range"), "bytes=0-0")
        self.assertIn("bytes=0-0", fetch.read_manifest("src")["head.bin"]["partial"])

    def test_manifest_write_is_atomic_json(self):
        self._dl("/ok", "a.csv")
        self._dl("/ok", "b.csv")
        text = (self.raw / "src" / "manifest.json").read_text(encoding="utf-8")
        self.assertEqual(sorted(json.loads(text)), ["a.csv", "b.csv"])

    def test_url_exists(self):
        self.assertTrue(fetch.url_exists(self.base + "/ok", timeout=5))
        self.assertTrue(fetch.url_exists(self.base + "/nohead", timeout=5))
        self.assertEqual(Handler.seen_headers["/nohead"].get("Range"), "bytes=0-0")
        self.assertFalse(fetch.url_exists(self.base + "/missing", timeout=5))

    def test_offline(self):
        self._dl("/ok")
        with mock.patch.object(fetch, "OFFLINE", True):
            self.assertTrue(self._dl("/ok").exists())  # cached: fine
            with self.assertRaises(fetch.OfflineError):
                self._dl("/ok", "other.csv")
            with self.assertRaises(fetch.OfflineError):
                fetch.url_exists(self.base + "/ok")
        self.assertEqual(Handler.hits["/ok"], 1)

    def test_discard(self):
        self._dl("/ok", "a.csv")
        self._dl("/ok", "b.csv")
        fetch.discard("src", "a.csv")
        self.assertFalse((self.raw / "src" / "a.csv").exists())
        self.assertEqual(sorted(fetch.read_manifest("src")), ["b.csv"])
        fetch.discard("src", "never.csv")  # no-op
        self._dl("/ok", "a.csv")  # re-downloaded
        self.assertEqual(Handler.hits["/ok"], 3)

    def test_retryable_classification(self):
        for code, expect in ((503, True), (500, True), (404, False)):
            exc = urllib.error.HTTPError("u", code, "x", {}, None)
            self.addCleanup(exc.close)
            self.assertIs(transfer.retryable(exc), expect)
        self.assertTrue(transfer.retryable(urllib.error.URLError("refused")))
        self.assertTrue(transfer.retryable(TimeoutError()))
        self.assertTrue(transfer.retryable(http.client.IncompleteRead(b"x", 10)))
        self.assertTrue(transfer.retryable(ConnectionError("short read")))
        self.assertFalse(transfer.retryable(transfer.UnexpectedContentError("html")))
        self.assertFalse(transfer.retryable(KeyboardInterrupt()))


if __name__ == "__main__":
    unittest.main()
