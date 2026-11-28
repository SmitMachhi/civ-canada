"""Who owns each hex: a province or territory, foreign land, or water; and its census division.

Helper module (no build()): used by world.py, and by cities.py for the same seven sample points.
A hex's division is the one of its province where most of its residents live (residents.spread).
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
OWNER_RULE = ("A Canadian land hex belongs to the province or territory holding most of its 7 "
              "sample points (the centre and six points 60% of the way to its corners) that fall "
              "in a province or territory; on a tie, the one at its centre when it is among "
              "them.")  # classify() and majority(): world.json rules.province
# pick_division in words: world.json rules.division. Every division lens description states the
# same clause (division_meta.hex_rule); checks/world.py holds the two together.
DIVISION_PICK = (
    "of the divisions in the hex's province, the one where most of the hex's residents live, by "
    "the Population lens's even spread (each division's 2021 Census population spread evenly over "
    "its area); on a tie, or in a hex without residents, the one covering most of the hex's land "
    "(most of its 7 sample points, then the one at its centre). A division that has most of no "
    "hex's residents shows on no hex.")
DIVISION_RULE = ("A hex shows the figures of one census division, the one its tooltip names: "
                 + DIVISION_PICK)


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


def sample_divisions(grid, owner, divisions: ShapeIndex) -> tuple[list[list[int]], list[int]]:
    """(7 division samples per Canadian land cell, cells that borrowed a neighbour's)."""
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
    return samples, borrowed


def pick_division(smp: list[int], people: dict[int, float], mine) -> int:
    """The hex's division among those `mine` accepts (its province's): the one with the most
    residents in the hex; on a tie or with no residents, the one holding most of its sample points,
    then the centre sample, then the lowest index; -1 when no sample point is in one."""
    here = {k: n for k, n in people.items() if mine(k) and n > 0}
    top = max(here.values(), default=0)
    tied = [k for k, n in here.items() if n == top]
    if len(tied) == 1:
        return tied[0]
    counts = Counter(k for k in smp if k >= 0 and mine(k))
    most = max(counts.values(), default=0)
    land = [k for k, n in counts.items() if n == most]
    return -1 if not land else smp[0] if smp[0] in land else min(land)


def assign_divisions(grid, owner, samples: list[list[int]], people: list[dict[int, float]],
                     division_pr: list[str], pruids: list[str]) -> tuple[list[int], list[int]]:
    """(division per cell, cells that took a neighbour's), from the samples and each cell's
    residents per division (residents.spread)."""
    # The hex's division must lie in its owner province (pick_division). A hex with no
    # in-province sample (a sliver along a border) takes the most common division of its
    # same-province neighbours. The samples keep every point, so the density lens still spreads
    # people across province lines.
    division, borrowed = [-1] * grid.size, []
    for i, smp in enumerate(samples):
        if smp:
            division[i] = pick_division(smp, people[i],
                                        lambda k, p=pruids[owner[i]]: division_pr[k] == p)
    for i, smp in enumerate(samples):
        if smp and division[i] < 0:
            nb = [division[j] for j in grid.neighbours(i)
                  if owner[j] == owner[i] and division[j] >= 0]
            assert nb, f"hex {i}: no division in its province, nor in a neighbour of that province"
            division[i] = Counter(nb).most_common(1)[0][0]
            borrowed.append(i)
    return division, borrowed
