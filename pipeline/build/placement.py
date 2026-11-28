"""Where a city's banner goes and which hexes it covers.

Helper module (no build()): used by cities.py.
"""

from __future__ import annotations

import math

from ..core.hexgrid import HexGrid
from .ownership import HEX_RADIUS_KM, OFFSETS

FOOTPRINT_MAJORITY = 4  # of a cell's 7 sample points
FREE_RINGS = 2  # how far a city looks for a banner before widening its search
SNAP_RINGS = 8  # how far it reaches when no near hex is in its principal province


def ring_search(grid: HexGrid, start: int, max_rings: int):
    """Yield (ring, cell) for every cell within `max_rings` steps of `start`, nearest first."""
    seen = {start}
    frontier = [start]
    yield 0, start
    for ring in range(1, max_rings + 1):
        nxt = []
        for c in frontier:
            for n in grid.neighbours(c):
                if n not in seen:
                    seen.add(n)
                    nxt.append(n)
                    yield ring, n
        frontier = nxt


def nearest_land(grid: HexGrid, owner: list[int], cell: int, x: float, y: float, prov: int,
                 max_rings=8) -> int:
    """Nearest Canadian land cell to (x, y), preferring province `prov`: the first ring with land,
    plus one more."""
    found_ring, best = None, None
    for ring, c in ring_search(grid, cell, max_rings):
        if found_ring is not None and ring > found_ring + 1:
            break
        if owner[c] < 0:
            continue
        found_ring = ring if found_ring is None else found_ring
        cx, cy = grid.center(*grid.col_row(c))
        score = (owner[c] != prov, math.hypot(cx - x, cy - y))
        if best is None or score < best[0]:
            best = (score, c)
    return best[1] if best else -1


def city_rank(grid: HexGrid, owner: list, division: list, city: dict, home, areas: dict):
    """A closure ranking cells for one city (lower is better): in its principal CSD's province
    first; then, when some hex of the city's area (city_area) in that province shows the
    principal CSD's division, a hex showing that division; then distance to the city's point;
    then the cell index, so the order is stable."""
    prov, div = home(city)
    x, y = city["x"], city["y"]
    own = any(owner[k] == prov and division[k] == div for k in city_area(grid, areas, city))

    def rank(k):
        cx, cy = grid.center(*grid.col_row(k))
        return (owner[k] != prov, own and division[k] != div, math.hypot(cx - x, cy - y), k)
    return rank


def pool_for(grid: HexGrid, owner: list, start: int, prov: int):
    """Land cells within FREE_RINGS of `start`, widened to SNAP_RINGS if none is in `prov`.

    Returns (pool in ring-search order, widened)."""
    pool = [k for _, k in ring_search(grid, start, FREE_RINGS) if owner[k] >= 0]
    if any(owner[k] == prov for k in pool):
        return pool, False
    return [k for _, k in ring_search(grid, start, SNAP_RINGS) if owner[k] >= 0], True


def would_swap(grid, owner, division, home, holder, city, held: int, free: int) -> bool:
    """True when `holder` (bigger, on `held`) and `city` (smaller, given `free`) should trade:
    neither then stands outside its principal CSD's province or off a hex showing its division
    that it stood on, the holder's new hex centre stays within one hex radius of its point, and
    their summed distances to their points fall."""
    def kind(c, k):
        prov, div = home(c)
        return (owner[k] != prov, division[k] != div)

    def km(c, k):
        cx, cy = grid.center(*grid.col_row(k))
        return math.hypot(cx - c["x"], cy - c["y"])
    return (kind(holder, free) <= kind(holder, held) and kind(city, held) <= kind(city, free)
            and km(holder, free) <= HEX_RADIUS_KM
            and km(holder, free) + km(city, held) < km(holder, held) + km(city, free))


def city_area(grid: HexGrid, areas: dict, city: dict) -> set[int]:
    """The hexes the "cell" rule counts as the city's area: those touching its CMA or CA boundary
    (`areas`: any of a hex's 7 sample points inside), plus the hex under its point."""
    start = max(grid.cell_at(city["x"], city["y"]), 0)
    return areas.get(city["id"], set()) | {start}


def displaced(grid: HexGrid, owner: list, division: list, city: dict, best: int, pool: list,
              rank, taken: set, placed: dict, home, log) -> None:
    """Give `city` the best free cell of its pool when `best` is taken (none: it shares `best`),
    then trade with the bigger city holding `best` when would_swap says so."""
    free = [k for k in pool if k not in taken]
    if not free:
        city["cell"] = best
        log["shared"].append(city["name"])
        return
    f = min(free, key=rank)
    taken.add(f)
    placed[f] = city
    city["cell"] = f
    log["moved"].append(city["name"])
    holder = placed.get(best)
    if holder is not None and would_swap(grid, owner, division, home, holder, city, best, f):
        holder["cell"], city["cell"] = f, best
        placed[f], placed[best] = holder, city
        log["swapped"].append(f"{holder['name']} <-> {city['name']}")


def banner_cells(grid: HexGrid, owner: list, division: list, cities: list[dict], home, areas
                 ) -> dict[str, list]:
    """Give each city (biggest first) a Canadian land cell by the "cell" rule (metros.RULES).

    `home(city)` is the (province index, division index) of its principal CSD; `areas` maps a city
    id to the cells touching its CMA or CA boundary (may be missing). Returns {what happened:
    [city names]} for the build log."""
    taken: set[int] = set()
    placed: dict[int, dict] = {}
    log: dict[str, list] = {"snapped": [], "far": [], "moved": [], "swapped": [], "shared": []}
    for c in cities:
        start = grid.cell_at(c["x"], c["y"])
        if start < 0 or owner[start] < 0:
            log["snapped"].append(c["name"])
        start = max(start, 0)
        pool, widened = pool_for(grid, owner, start, home(c)[0])
        if widened:
            log["far"].append(c["name"])
        if not pool:
            c["cell"] = start
            log["shared"].append(c["name"])
            continue
        rank = city_rank(grid, owner, division, c, home, areas)
        best = min(pool, key=rank)
        if best not in taken:
            taken.add(best)
            placed[best] = c
            c["cell"] = best
        else:
            displaced(grid, owner, division, c, best, pool, rank, taken, placed, home, log)
    return log


def footprints(grid: HexGrid, owner: list, shapes: dict,
               need: int = FOOTPRINT_MAJORITY) -> dict[str, set[int]]:
    """CMAUID -> Canadian land cells with at least `need` of their 7 points in its shape."""
    out: dict[str, set[int]] = {}
    for cell in range(grid.size):
        if owner[cell] < 0:
            continue
        cx, cy = grid.center(*grid.col_row(cell))
        for code, shape in shapes.items():
            x0, y0, x1, y1 = shape.bbox
            if not (x0 - 25 <= cx <= x1 + 25 and y0 - 25 <= cy <= y1 + 25):
                continue
            n = sum(shape.contains(cx + dx, cy + dy) for dx, dy in OFFSETS)
            if n >= need:
                out.setdefault(code, set()).add(cell)
    return out
