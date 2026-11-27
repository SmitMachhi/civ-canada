"""Where a city sits when its CGNDB point lies in no population centre: the "centre" rule of
docs/DATA_CONTRACTS.md, "Metro equivalent" (Wood Buffalo's municipal point is about 110 km from
Fort McMurray). Helper module (no build()): used by cities.py.
"""

from __future__ import annotations

import math

from ..core.geo import Shape
from .residents import centroid

PC_DGUID = "2021S0510"  # Census Profile prefix of a population centre, then its PCUID


def area(ring: list) -> float:
    return abs(sum(x0 * y1 - x1 * y0 for (x0, y0), (x1, y1) in zip(ring, ring[1:] + ring[:1])))


def centres(proj, rows: list[dict], profile: dict) -> list[dict]:
    """[{pcuid, name, population, x, y, shape}]: each population centre (all its parts) with the
    centroid of its largest ring in map km and its 2021 Census population (None if unpublished)."""
    rings: dict[str, list] = {}
    names = {}
    for r in rows:
        rings.setdefault(r["pcuid"], []).extend([proj(lon, lat) for lon, lat in ring]
                                                for ring in r["rings"])
        names[r["pcuid"]] = r["name"]
    out = []
    for code, rs in rings.items():
        x, y = centroid(max(rs, key=area))
        pop = profile.get(PC_DGUID + code, {}).get("1")
        out.append({"pcuid": code, "name": names[code], "population": pop, "x": x, "y": y,
                    "shape": Shape(rs)})
    return out


def recentre(cities: list[dict], pcs: list[dict], shapes: dict[str, Shape]) -> list[str]:
    """Move each city whose point is in no population centre to the most populous centre whose
    centroid is inside its CMA/CA shape (none: it stays). Returns log lines, one per move."""
    log = []
    for c in cities:
        if any(pc["shape"].contains(c["x"], c["y"]) for pc in pcs) or c["id"] not in shapes:
            continue
        shape = shapes[c["id"]]
        pool = [pc for pc in pcs if pc["population"] and shape.contains(pc["x"], pc["y"])]
        if not pool:
            continue
        best = max(pool, key=lambda pc: pc["population"])
        km = math.hypot(best["x"] - c["x"], best["y"] - c["y"])
        log.append(f"{c['name']} -> {best['name']} ({best['pcuid']}): {km:.1f} km")
        c["x"], c["y"] = round(best["x"], 1), round(best["y"], 1)
    return log
