"""Where each census division's residents are, hex by hex: the even spread.

Each Canadian land hex is sampled at 7 points (see ownership.py). A division's 2021 Census
population is spread over the hexes in proportion to how many of all its sample points fall in each
hex, so every division's people are counted exactly once. A division that no sample point hits goes
in full to the Canadian land hex of its province nearest the area-weighted centroid of its largest
ring.

Helper module (no build()): world.py picks each hex's division from it (ownership.pick_division),
lenses.py's density lens sums it.
"""

from __future__ import annotations

from collections import Counter

from .placement import nearest_land


def centroid(ring: list) -> tuple[float, float]:
    """Area-weighted centroid of one ring (shoelace)."""
    a = cx = cy = 0.0
    for (x0, y0), (x1, y1) in zip(ring, ring[1:] + ring[:1]):
        k = x0 * y1 - x1 * y0
        a, cx, cy = a + k, cx + (x0 + x1) * k, cy + (y0 + y1) * k
    return (cx / (3 * a), cy / (3 * a)) if a else ring[0]


def division_point(proj, rings: list) -> tuple[float, float]:
    """The area-weighted centroid of a division's largest ring, in map km."""
    projected = [[proj(lon, lat) for lon, lat in r] for r in rings]
    biggest = max(projected, key=lambda r: abs(sum(x0 * y1 - x1 * y0 for (x0, y0), (x1, y1)
                                                   in zip(r, r[1:] + r[:1]))))
    return centroid(biggest)


def unsampled_cells(world, proj, grid, rings_of: dict, hits: Counter, pops: list) -> dict:
    """cell -> [division index] for divisions with people that no sample point hits.

    `world` needs owner, provinces (pruids) and divisions (cduids)."""
    out: dict[int, list[int]] = {}
    index = {p: i for i, p in enumerate(world["provinces"])}
    for k, cduid in enumerate(world["divisions"]):
        if hits[k] or not pops[k]:
            continue
        x, y = division_point(proj, rings_of[cduid])
        start = max(grid.cell_at(x, y), 0)
        cell = nearest_land(grid, world["owner"], start, x, y, index[cduid[:2]])
        assert cell >= 0, f"division {cduid}: no Canadian land within 8 rings of its centroid"
        out.setdefault(cell, []).append(k)
    return out


def spread(world, proj, grid, rings_of: dict, pops: list) -> list[dict[int, float]]:
    """Per cell: {division index: residents of that division in the cell} (empty off land).

    `world` needs division_samples besides what unsampled_cells needs; pops[k] may be None."""
    samples = world["division_samples"]
    hits = Counter(k for s in samples for k in s if k >= 0)
    small = unsampled_cells(world, proj, grid, rings_of, hits, pops)
    out: list[dict[int, float]] = []
    for i, s in enumerate(samples):
        mix = Counter(x for x in s if x >= 0)
        part = {k: pops[k] * n / hits[k] for k, n in mix.items() if pops[k]}
        part.update({k: float(pops[k]) for k in small.get(i, [])})
        out.append(part)
    return out
