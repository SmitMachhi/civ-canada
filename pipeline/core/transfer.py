"""One HTTP download attempt, written to a temp file.

core.fetch owns caching, retries, --offline and the manifest; this module only
talks to the server. A body shorter than the declared Content-Length (connection
cut mid-transfer) raises ConnectionError, so core.fetch retries it instead of
caching it. A 200 answer that is an HTML page instead of the expected file
raises UnexpectedContentError.
"""

from __future__ import annotations

import hashlib
import http.client
import urllib.error
import urllib.request
from pathlib import Path

USER_AGENT = "civ-canada/0.1 (open data pipeline)"


class UnexpectedContentError(RuntimeError):
    """The server answered 200 but with an HTML page instead of the expected file."""


def request(url: str, method: str = "GET", headers: dict | None = None) -> urllib.request.Request:
    headers = {"User-Agent": USER_AGENT, **(headers or {})}
    return urllib.request.Request(url, method=method, headers=headers)


def retryable(exc: BaseException) -> bool:
    """True for transient failures: HTTP 5xx, connection problems and timeouts (not 4xx)."""
    if isinstance(exc, urllib.error.HTTPError):
        return exc.code >= 500
    transient = (urllib.error.URLError, TimeoutError, ConnectionError, http.client.HTTPException)
    return isinstance(exc, transient)


def short_read(length: str | None, identity: bool, received: int) -> bool:
    """True when an identity-encoded body declared a Content-Length it did not deliver."""
    return bool(length and identity and length.strip().isdigit() and received != int(length))


def fetch_to(
    url: str, tmp: Path, timeout: int, headers: dict | None, allow_html: bool
) -> tuple[str, int]:
    """One download attempt into `tmp`. Returns (sha256 hex, size)."""
    digest = hashlib.sha256()
    size = 0
    with urllib.request.urlopen(request(url, headers=headers), timeout=timeout) as resp:
        ctype = (resp.headers.get("Content-Type") or "").lower()
        length = resp.headers.get("Content-Length")
        identity = not resp.headers.get("Content-Encoding")
        if not allow_html and ctype.startswith("text/html"):
            raise UnexpectedContentError(
                f"{url} returned an HTML page (Content-Type {ctype!r}), not a data file")
        with open(tmp, "wb") as out:
            while chunk := resp.read(1 << 20):
                out.write(chunk)
                digest.update(chunk)
                size += len(chunk)
    if short_read(length, identity, size):
        raise ConnectionError(f"short read: got {size} of {length} bytes from {url}")
    return digest.hexdigest(), size

