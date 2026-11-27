"""Where a city's banner goes and which hexes it covers.

Helper module (no build()): used by cities.py.
"""

from __future__ import annotations

import math

from ..core.hexgrid import HexGrid
from .ownership import OFFSETS

FOOTPRINT_MAJORITY = 4  # of a cell's 7 sample points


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


def free_cell(grid: HexGrid, owner, taken: set, cell: int, x: float, y: float, prov: int,
              max_rings=2):
    """Nearest untaken land cell within `max_rings`, preferring `prov`; None if there is none."""
    best = None
    for _, c in ring_search(grid, cell, max_rings):
        if owner[c] < 0 or c in taken:
            continue
        cx, cy = grid.center(*grid.col_row(c))
        score = (owner[c] != prov, math.hypot(cx - x, cy - y))
        if best is None or score < best[0]:
            best = (score, c)
    return best[1] if best else None


def banner_cells(grid: HexGrid, owner: list, cities: list[dict], prov_of) -> dict[str, list]:
    """Give each city (biggest first) a Canadian land cell, one city per cell where possible.
    `prov_of(city)` is (province index of the principal CSD, set of its province indices).
    Returns {what happened: [city names]} for the build log."""
    taken: set[int] = set()
    log: dict[str, list] = {"snapped": [], "pulled": [], "moved": [], "shared": []}
    for c in cities:
        prov, own = prov_of(c)
        cell = grid.cell_at(c["x"], c["y"])
        if cell < 0 or owner[cell] < 0:
            cell = nearest_land(grid, owner, max(cell, 0), c["x"], c["y"], prov)
            log["snapped"].append(c["name"])
        elif owner[cell] not in own:
            # A border city whose point falls just across the line: pull it back into its
            # province if that province has a free cell within 2 rings (the same reach as below).
            alt = free_cell(grid, owner, taken, cell, c["x"], c["y"], prov)
            if alt is not None and owner[alt] == prov:
                cell = alt
                log["pulled"].append(c["name"])
        if cell in taken:
            alt = free_cell(grid, owner, taken, cell, c["x"], c["y"], prov)
            if alt is None:
                log["shared"].append(c["name"])
            else:
                cell = alt
                log["moved"].append(c["name"])
        taken.add(cell)
        c["cell"] = cell
    return log


def footprints(grid: HexGrid, owner: list, shapes: dict) -> dict[str, set[int]]:
    """CMAUID -> Canadian land cells with at least FOOTPRINT_MAJORITY of 7 points in its shape."""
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
            if n >= FOOTPRINT_MAJORITY:
                out.setdefault(code, set()).add(cell)
    return out
