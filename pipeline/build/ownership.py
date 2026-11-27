"""Who owns each hex: a province or territory, foreign land, or water; and its census division.

Helper module (no build()): used by world.py, and by cities.py for the same seven sample points.
"""

from __future__ import annotations

import math
from collections import Counter

from ..core.geo import ShapeIndex
from ..core.hexgrid import HexGrid

HEX_RADIUS_KM = 25.0
WATER, FOREIGN = -1, -2  # owner codes besides a province index >= 0
LAND, OCEAN, COAST, LAKE = range(4)
TIDAL_SEA_SHARE = 0.5  # share of ETOPO samples below 0 m that keeps a sea-centred hex as water
# The centre plus six points 60% of the way to each corner.
OFFSETS = [(0.0, 0.0)] + [
    (0.6 * HEX_RADIUS_KM * math.cos(math.radians(60 * k - 30)),
     0.6 * HEX_RADIUS_KM * math.sin(math.radians(60 * k - 30)))
    for k in range(6)
]


def majority(values: list, centre) -> object:
    """Most common value; ties go to `centre` if it is among the tied, else to the first seen."""
    counts = Counter(values)
    top = max(counts.values())
    tied = [v for v in counts if counts[v] == top]
    return centre if centre in tied else tied[0]


def sample_kinds(cx, cy, lakes: ShapeIndex, provinces: ShapeIndex, foreign: ShapeIndex) -> list:
    """Each sample point is "lake", a province index, FOREIGN or "sea" (lake is tested first)."""
    kinds = []
    for dx, dy in OFFSETS:
        x, y = cx + dx, cy + dy
        if lakes.locate(x, y) >= 0:
            kinds.append("lake")
        elif (p := provinces.locate(x, y)) >= 0:
            kinds.append(p)
        elif foreign.locate(x, y) >= 0:
            kinds.append(FOREIGN)
        else:
            kinds.append("sea")
    return kinds


def classify(kinds: list, mean_all: float | None, sea_share: float) -> tuple[int, int]:
    """(owner, water) of one hex from its sample kinds and its ETOPO mean / share below sea."""
    land = [k for k in kinds if not isinstance(k, str)]
    # Tidal bays narrower than half a hex stay water when the centre is sea and the hex is mostly at
    # or below sea level in ETOPO1.
    low = mean_all is not None and (mean_all <= 0 or sea_share >= TIDAL_SEA_SHARE)
    tidal = kinds[0] == "sea" and low
    if len(land) * 2 > len(kinds) and not tidal:
        ours = [k for k in land if k >= 0]
        n_foreign = len(land) - len(ours)
        if len(ours) > n_foreign or (len(ours) == n_foreign and kinds[0] != FOREIGN):
            return majority(ours, kinds[0]), LAND
        return FOREIGN, LAND
    wet = [k for k in kinds if isinstance(k, str)]
    # Points in neither the lake nor the land outlines are usually sea, but next to a lake they are
    # mostly gaps between the two datasets' shorelines, so a lake hex needs only be above sea level.
    above_sea = mean_all is not None and mean_all > 0
    centre = kinds[0] if kinds[0] in wet else "lake"
    lakeish = "lake" in wet and (above_sea or majority(wet, centre) == "lake")
    return WATER, LAKE if lakeish else OCEAN


def fix_slivers(grid: HexGrid, owner: list, water: list, mean_all, sea_share) -> list[int]:
    """Sea hexes above sea level between land become land (outlines of two datasets don't meet)."""
    slivers = []
    for i in range(grid.size):
        if water[i] != OCEAN:
            continue
        m = mean_all(i)
        land_nb = [owner[j] for j in grid.neighbours(i) if water[j] == LAND]
        border = FOREIGN in land_nb and any(o >= 0 for o in land_nb)
        dry = m is not None and m > 0 and sea_share(i) < TIDAL_SEA_SHARE
        if dry and (len(land_nb) >= 4 or border):
            slivers.append((i, Counter(land_nb).most_common(1)[0][0]))
    for i, o in slivers:
        owner[i], water[i] = o, LAND
    return [i for i, _ in slivers]


def assign_divisions(grid, owner, divisions: ShapeIndex, division_pr: list[str], pruids: list[str]):
    """(division per cell, 7 division samples per Canadian land cell, cells that borrowed one)."""
    samples: list[list[int]] = [[] for _ in range(grid.size)]
    for i in range(grid.size):
        if owner[i] >= 0:
            cx, cy = grid.center(*grid.col_row(i))
            samples[i] = [divisions.locate(cx + dx, cy + dy) for dx, dy in OFFSETS]
    # Hexes whose seven points all miss the division polygons (e.g. reclaimed slivers) borrow the
    # most common division of their same-province neighbours for the centre sample.
    borrowed = []
    for i, smp in enumerate(samples):
        if smp and max(smp) < 0:
            nb = [k for j in grid.neighbours(i) if owner[j] == owner[i]
                  for k in samples[j] if k >= 0]
            if nb:
                smp[0] = Counter(nb).most_common(1)[0][0]
                borrowed.append(i)
    # The hex's division must lie in its owner province: the centre if it does, else the most common
    # in-province sample. A hex with no in-province sample (a sliver along a border) takes the most
    # common division of its same-province neighbours. The samples keep every point, so lenses
    # still area-weight across province lines.
    division = [-1] * grid.size
    for i, smp in enumerate(samples):
        pool = [k for k in smp if k >= 0 and division_pr[k] == pruids[owner[i]]]
        if pool:
            division[i] = smp[0] if smp[0] in pool else Counter(pool).most_common(1)[0][0]
    for i, smp in enumerate(samples):
        if smp and division[i] < 0:
            nb = [division[j] for j in grid.neighbours(i)
                  if owner[j] == owner[i] and division[j] >= 0]
            assert nb, f"hex {i}: no division in its province, nor in a neighbour of that province"
            division[i] = Counter(nb).most_common(1)[0][0]
            borrowed.append(i)
    return division, samples, borrowed
