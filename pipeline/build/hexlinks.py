"""Lines on the hex grid: a polyline becomes links between neighbouring cells.

Helper module (no build()): used by infrastructure.py. A line is sampled every SAMPLE_KM, each
sample is mapped to its cell, repeats in a row are dropped, a cell whose neighbours on the line
already touch is dropped (the line only clipped its corner, so a road along a row boundary does
not zigzag), and every step between two cells becomes a link (a step that skips cells is filled
with a hex line walk).
"""

from __future__ import annotations

import math

from ..core.hexgrid import HexGrid

SAMPLE_KM = 4.0


def axial(grid: HexGrid, cell: int) -> tuple[int, int]:
    col, row = grid.col_row(cell)
    return col - (row - (row & 1)) // 2, row


def from_axial(grid: HexGrid, q: int, r: int) -> int:
    col = q + (r - (r & 1)) // 2
    if 0 <= col < grid.cols and 0 <= r < grid.rows:
        return grid.index(col, r)
    return -1


def hex_distance(grid: HexGrid, a: int, b: int) -> int:
    (q1, r1), (q2, r2) = axial(grid, a), axial(grid, b)
    return (abs(q1 - q2) + abs(r1 - r2) + abs((q1 + r1) - (q2 + r2))) // 2


def cube_round(x: float, z: float) -> tuple[int, int]:
    y = -x - z
    rx, ry, rz = round(x), round(y), round(z)
    dx, dy, dz = abs(rx - x), abs(ry - y), abs(rz - z)
    if dx > dy and dx > dz:
        rx = -ry - rz
    elif dy <= dz:
        rz = -rx - ry
    return rx, rz


def hex_walk(grid: HexGrid, a: int, b: int) -> list[int]:
    """Cells on the hex line from a to b, both included (cube lerp, nudged to break ties)."""
    n = hex_distance(grid, a, b)
    if n <= 1:
        return [a, b] if a != b else [a]
    (q1, r1), (q2, r2) = axial(grid, a), axial(grid, b)
    out = []
    for i in range(n + 1):
        t = i / n
        c = from_axial(grid, *cube_round(q1 + (q2 - q1) * t + 1e-6, r1 + (r2 - r1) * t + 1e-6))
        if c >= 0 and (not out or out[-1] != c):
            out.append(c)
    return out


def sample_cells(grid: HexGrid, pts: list[tuple[float, float]]) -> list[int]:
    """Distinct consecutive cells along a projected line, sampled every SAMPLE_KM."""
    run: list[int] = []

    def add(x, y):
        c = grid.cell_at(x, y)
        if c >= 0 and (not run or run[-1] != c):
            run.append(c)

    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        steps = max(1, math.ceil(math.hypot(x1 - x0, y1 - y0) / SAMPLE_KM))
        for i in range(steps):
            add(x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps)
    if pts:
        add(*pts[-1])
    return run


def straighten(grid: HexGrid, run: list[int]) -> list[int]:
    """Drop detour cells: where the cells before and after a cell are neighbours themselves."""
    out: list[int] = []
    for c in run:
        while len(out) >= 2 and c in grid.neighbours(out[-2]):
            out.pop()
        if not out or out[-1] != c:
            out.append(c)
    return out


def path_of(grid: HexGrid, run: list[int]) -> list[int]:
    """The run as a chain of neighbouring cells: gaps walked, corner clips dropped."""
    if len(run) < 2:
        return list(run)
    filled = [run[0]] + [c for a, b in zip(run, run[1:]) for c in hex_walk(grid, a, b)[1:]]
    cells = straighten(grid, filled)
    return [cells[0]] + [c for a, b in zip(cells, cells[1:]) for c in hex_walk(grid, a, b)[1:]]


def links_of(grid: HexGrid, run: list[int]) -> list[tuple[int, int]]:
    """Neighbour links (a < b) along a run of cells."""
    path = path_of(grid, run)
    return [(min(u, v), max(u, v)) for u, v in zip(path, path[1:]) if u != v]


def line_links(grid: HexGrid, proj, line: list) -> list[tuple[int, int]]:
    """Links of one lon/lat polyline."""
    return links_of(grid, sample_cells(grid, [proj(lon, lat) for lon, lat in line]))
