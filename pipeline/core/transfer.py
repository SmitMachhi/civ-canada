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
import itertools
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
    url: str, tmp: Path, timeout: int, headers: dict | None, expect_binary: bool
) -> tuple[str, int]:
    """One download attempt into `tmp`. Returns (sha256 hex, size)."""
    digest = hashlib.sha256()
    size = 0
    with urllib.request.urlopen(request(url, headers=headers), timeout=timeout) as resp:
        ctype = (resp.headers.get("Content-Type") or "").lower()
        length = resp.headers.get("Content-Length")
        identity = not resp.headers.get("Content-Encoding")
        if expect_binary and ctype.startswith("text/html"):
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


def stream_prefix(
    url: str, tmp: Path, prefix: bytes, header_start: bytes, timeout: int
) -> tuple[str, int, int]:
    """One attempt of fetch.download_prefix(). Returns (sha256 hex, bytes, matching rows).

    The block is known to be complete only when a non-matching line follows it. If the stream
    ends first, it must be the true end of the body: with a declared Content-Length (identity
    encoding) a shorter read raises ConnectionError so the attempt is retried, not cached.
    (http.client's readline() returns b"" on a dropped connection instead of raising.)
    """
    digest, size, rows, inside, past_block, received = hashlib.sha256(), 0, 0, False, False, 0
    with urllib.request.urlopen(request(url), timeout=timeout) as resp, open(tmp, "wb") as out:
        length = resp.headers.get("Content-Length")
        identity = not resp.headers.get("Content-Encoding")
        header = resp.readline()
        received += len(header)
        if not header.startswith(header_start):
            raise UnexpectedContentError(
                f"{url}: unexpected first line {header[:80]!r} (wanted {header_start!r}…)")
        for line in itertools.chain([header], iter(resp.readline, b"")):  # lazily: stop early
            if line is not header:
                received += len(line)
            is_match = line.startswith(prefix)
            if inside and not is_match:
                past_block = True
                break  # past the block: the rest of the file isn't needed
            inside = inside or is_match
            rows += is_match
            out.write(line)
            digest.update(line)
            size += len(line)
    # Reached EOF: make sure it was the real end of the body. (A chunked body cut short
    # raises IncompleteRead inside http.client: retried as well.)
    if not past_block and short_read(length, identity, received):
        raise ConnectionError(
            f"short read: stream ended after {received} of {length} bytes from {url}")
    if not rows:
        raise UnexpectedContentError(f"{url}: no rows starting with {prefix!r}")
    return digest.hexdigest(), size, rows
