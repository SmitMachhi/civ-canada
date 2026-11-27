"""Each census division's own land-cover shares: the 2020 Land Cover of Canada pixels whose
centres fall inside the division's 2021 boundary.

Helper module (no build()): used by divisions.py. The division's rings (lon/lat) are projected to
the raster's EPSG:3979 and filled by scanline (even-odd, so lakes cut out of a ring stay out);
each raster row is visited once per division, and only between the ring crossings. Water (18) and
no-data (0) pixels are left out, so the shares are of the division's land pixels, as for hexes.
"""

from __future__ import annotations

import math
from collections import Counter, defaultdict

from ..core.lcc import CANADA_LCC, LambertConic
from .landcover import NO_DATA, PCT, WATER_CLASS

COLUMNS = {"forest": PCT["forest"], "crop": PCT["crop"], "developed": PCT["developed"]}


def crossings(rings, raster: dict, proj) -> dict[int, list[float]]:
    """{raster row: sorted column positions where the rings cross that row's pixel centres}."""
    out: dict[int, list[float]] = defaultdict(list)
    x0, dx, y0, dy = raster["x0"], raster["dx"], raster["y0"], raster["dy"]
    for ring in rings:
        pts = [proj(lon, lat) for lon, lat in ring]
        pts = [((x - x0) / dx, (y - y0) / dy) for x, y in pts]
        for (ca, ra), (cb, rb) in zip(pts, pts[1:] + pts[:1]):
            if ra == rb:
                continue
            lo, hi = min(ra, rb), max(ra, rb)
            for r in range(max(math.ceil(lo), 0), min(math.ceil(hi), raster["rows_n"])):
                out[r].append(ca + (r - ra) * (cb - ca) / (rb - ra))
    for xs in out.values():
        xs.sort()
    return out


def pixel_counts(rings, raster: dict, proj) -> Counter:
    """Class counts of the raster pixels whose centres lie inside the rings."""
    counts: Counter = Counter()
    rows, cols = raster["rows"], raster["cols"]
    for r, xs in crossings(rings, raster, proj).items():
        line = rows[r]
        for xl, xr in zip(xs[::2], xs[1::2]):
            c0, c1 = max(math.ceil(xl), 0), min(math.ceil(xr), cols)
            if c0 < c1:
                counts.update(line[c0:c1])
    return Counter({ord(ch) - 65: n for ch, n in counts.items()})


def cover_shares(rings_by_division: list, raster: dict) -> list[dict]:
    """Per division, in order: {forest, crop, developed} as shares of its land pixels (3
    decimals), or nulls when no land pixel centre falls inside it."""
    proj = LambertConic(**CANADA_LCC)
    out = []
    for rings in rings_by_division:
        counts = pixel_counts(rings, raster, proj)
        land = sum(n for c, n in counts.items() if c not in (NO_DATA, WATER_CLASS))
        out.append({key: round(sum(counts[c] for c in codes) / land, 3) if land else None
                    for key, codes in COLUMNS.items()})
    return out
