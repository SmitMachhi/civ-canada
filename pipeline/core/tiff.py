"""A minimal reader for tiled, LZW-compressed, 8-bit (Big)TIFF files, standard library only.

read_ifds() lists the image file directories of a header block; tile() decodes one tile of
one of them. Enough for single-band class rasters such as the 2020 Land Cover of Canada.
"""

from __future__ import annotations

import struct

WIDTH, HEIGHT, COMPRESSION, PREDICTOR = 256, 257, 259, 317
TILE_W, TILE_H, TILE_OFFSETS, TILE_COUNTS = 322, 323, 324, 325
PIXEL_SCALE, TIEPOINT = 33550, 33922
LZW = 5
# TIFF field type -> (struct code, size in bytes)
TYPES = {1: ("B", 1), 2: ("c", 1), 3: ("H", 2), 4: ("I", 4), 7: ("B", 1), 11: ("f", 4),
         12: ("d", 8), 16: ("Q", 8), 17: ("q", 8)}


def _entry(b: bytes, e: bytes, end: str, big: bool):
    tag, typ = struct.unpack(end + "HH", e[:4])
    count = struct.unpack(end + ("Q" if big else "I"), e[4:12] if big else e[4:8])[0]
    code, size = TYPES.get(typ, ("B", 1))
    inline = e[12:20] if big else e[8:12]
    if size * count <= len(inline):
        raw = inline[: size * count]
    else:
        at = struct.unpack(end + ("Q" if big else "I"), inline)[0]
        assert at + size * count <= len(b), f"tag {tag}: values beyond the header block"
        raw = b[at : at + size * count]
    if typ == 2:
        return tag, raw.decode("latin-1").rstrip("\0")
    return tag, struct.unpack(end + code * count, raw)


def read_ifds(b: bytes) -> list[dict[int, tuple]]:
    """Every image file directory in `b` (a file's leading bytes), as {tag: values}."""
    end = {b"II": "<", b"MM": ">"}[b[:2]]
    big = struct.unpack(end + "H", b[2:4])[0] == 43
    off = struct.unpack(end + "Q", b[8:16])[0] if big else struct.unpack(end + "I", b[4:8])[0]
    head, size, link = (8, 20, "Q") if big else (2, 12, "I")
    out = []
    while off:
        n = struct.unpack(end + ("Q" if big else "H"), b[off : off + head])[0]
        p = off + head
        entries = (b[p + i * size : p + (i + 1) * size] for i in range(n))
        out.append(dict(_entry(b, e, end, big) for e in entries))
        p += n * size
        off = struct.unpack(end + link, b[p : p + struct.calcsize(link)])[0]
    return out


def lzw_decode(data: bytes) -> bytes:
    """TIFF LZW: MSB-first codes of 9..12 bits, clear 256, end 257, early change."""
    out = bytearray()
    table = [bytes([i]) for i in range(256)] + [b"", b""]
    bit, width, prev = 0, 9, None
    nbits = len(data) * 8
    while bit + width <= nbits:
        chunk = int.from_bytes(data[bit >> 3 : (bit >> 3) + 4].ljust(4, b"\0"), "big")
        code = (chunk >> (32 - (bit & 7) - width)) & ((1 << width) - 1)
        bit += width
        if code == 256:
            table, width, prev = table[:258], 9, None
            continue
        if code == 257:
            break
        if prev is None:
            entry = table[code]
        else:
            entry = table[code] if code < len(table) else prev + prev[:1]
            table.append(prev + entry[:1])
        out += entry
        prev = entry
        if len(table) + 1 >= (1 << width) and width < 12:
            width += 1
    return bytes(out)


def tile(b: bytes, ifd: dict, k: int) -> bytes:
    """Pixels of tile k of `ifd` (row-major, TILE_W x TILE_H bytes), from the file bytes `b`."""
    assert ifd[COMPRESSION] == (LZW,), "only LZW"
    assert ifd.get(PREDICTOR, (1,)) == (1,), "no predictor"
    start, n = ifd[TILE_OFFSETS][k], ifd[TILE_COUNTS][k]
    assert start + n <= len(b), f"tile {k} lies beyond the downloaded block"
    px = lzw_decode(b[start : start + n])
    assert len(px) == ifd[TILE_W][0] * ifd[TILE_H][0], f"tile {k}: {len(px)} pixels"
    return px
