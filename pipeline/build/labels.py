"""Where a province's name goes on the hex map.

The anchor is the province's "pole of inaccessibility" on the hex map (the hex farthest from the
border, by hex steps, or one nearly as deep that fits a bigger name), turned along the province's
long axis when that helps, and sized to fit the run of the province's own hexes through the anchor.
`size` assumes ~0.6 em per character; for very small provinces (PEI) the 14 km minimum can exceed
the province, so the frontend clamps or hides those labels.

Helper module (no build()): used by provinces.py.
"""

from __future__ import annotations

import math
from collections import deque

from ..core.hexgrid import HexGrid

MIN_LABEL_KM, MAX_LABEL_KM = 14.0, 110.0  # suggested font height range, map km


def depth(grid: HexGrid, owner: list[int], s: int, cells: list[int]) -> dict[int, int]:
    """Hex steps from the border, for every cell of province index `s` (multi-source BFS)."""
    dist, queue = {}, deque()
    for c in cells:
        nb = grid.neighbours(c)
        if len(nb) < 6 or any(owner[n] != s for n in nb):
            dist[c] = 0
            queue.append(c)
    while queue:
        c = queue.popleft()
        for n in grid.neighbours(c):
            if owner[n] == s and n not in dist:
                dist[n] = dist[c] + 1
                queue.append(n)
    return dist


def fit(grid: HexGrid, owner: list[int], s: int, x: float, y: float, t: float, name: str) -> float:
    """Font height (km) for a label centred on (x, y) at angle t: ~0.6 em per character over 90% of
    the local run, no taller than 80% of the local breadth. The run is re-measured along the label's
    top and bottom edges (twice), so the whole box stays inside the province."""
    step = grid.radius / 4

    def reach(px, py, ux, uy):
        d = 0.0
        while True:
            c = grid.cell_at(px + (d + step) * ux, py + (d + step) * uy)
            if c < 0 or owner[c] != s:
                return d + step / 2
            d += step

    ux, uy = math.cos(t), math.sin(t)
    h, offsets = 0.8 * 2 * min(reach(x, y, -uy, ux), reach(x, y, uy, -ux)), [0.0]
    for _ in range(3):
        along = min(2 * min(reach(x - o * uy, y + o * ux, ux, uy),
                            reach(x - o * uy, y + o * ux, -ux, -uy)) for o in offsets)
        h = min(h, 0.9 * along / (0.6 * max(len(name), 4)))
        offsets = [0.0, h / 2, -h / 2]
    return h


def label_anchor(grid: HexGrid, owner: list[int], s: int, name: str) -> dict:
    """{x, y, angle, size} for province index `s`; angle in degrees, clockwise on screen."""
    cells = [i for i, o in enumerate(owner) if o == s]
    assert cells, f"province {s} owns no hex"
    dist = depth(grid, owner, s, cells)
    pts = {c: grid.center(*grid.col_row(c)) for c in cells}
    mx = sum(p[0] for p in pts.values()) / len(cells)
    my = sum(p[1] for p in pts.values()) / len(cells)
    # Labels stay horizontal unless tilting them along a clearly elongated province (at most 45°)
    # allows a much bigger name: a tilted label must be 25% bigger than a flat one.
    sxx = sum((p[0] - mx) ** 2 for p in pts.values())
    syy = sum((p[1] - my) ** 2 for p in pts.values())
    sxy = sum((p[0] - mx) * (p[1] - my) for p in pts.values())
    theta = 0.5 * math.atan2(2 * sxy, sxx - syy)
    angles = [0.0] + ([theta] if 1 <= abs(math.degrees(theta)) <= 45 else [])
    far, best = max(dist.values()), None
    for c in cells:
        if dist[c] < far - 1:
            continue
        for t in angles:
            size = fit(grid, owner, s, *pts[c], t, name) / (1.25 if t else 1.0)
            score = (round(size), -math.hypot(pts[c][0] - mx, pts[c][1] - my))
            if best is None or score > best[0]:
                best = (score, c, t, size * (1.25 if t else 1.0))
    _, pole, angle, size = best
    return {"x": round(pts[pole][0], 1), "y": round(pts[pole][1], 1),
            "angle": round(math.degrees(angle), 1),
            "size": round(max(MIN_LABEL_KM, min(MAX_LABEL_KM, size)), 1)}
