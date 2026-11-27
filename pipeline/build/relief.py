"""Elevation, water depth and relief of each hex from the ETOPO1 samples inside it.

Helper module (no build()): used by world.py.
"""

from __future__ import annotations

import math

from .ownership import COAST, LAKE, LAND, OCEAN

FLAT, HILLS, MOUNTAINS, PEAKS = range(4)
LAND_MIN_ALT_M = -100  # ETOPO samples below this inside a land hex are treated as sea floor
COAST_DEPTH_M = -200
RELIEF_TABLE = [
    {"id": FLAT, "name": "Flat", "rule": "Elevation standard deviation inside the hex under 85 m."},
    {"id": HILLS, "name": "Hills", "rule": "Elevation standard deviation ≥ 85 m."},
    {"id": MOUNTAINS, "name": "Mountains",
     "rule": "Elevation standard deviation ≥ 260 m, or mean elevation ≥ 2,300 m."},
    {"id": PEAKS, "name": "Peaks", "rule": "Mean elevation ≥ 2,700 m (alpine)."},
]
RELIEF_NOTE = (
    "From ETOPO1 Ice Surface samples (~9 km apart, about 20 per hex) with altitude ≥ -100 m, so "
    "bays and sea floor don't count; all samples are used if none qualify. Ice caps count at the "
    "height of their surface. Water hexes are always flat."
)


def classify_relief(mean: float, std: float) -> int:
    if mean >= 2700:
        return PEAKS
    if std >= 260 or mean >= 2300:
        return MOUNTAINS
    if std >= 85:
        return HILLS
    return FLAT


def is_valley_floor(samples: list) -> bool:
    """True when the lower 60% of a hex's land samples is flat lowland (within 60 m, under 400 m):
    the hex is mostly valley floor even if a range at its edge makes it look hilly."""
    if len(samples) < 6:
        return False
    v = sorted(samples)
    lo = v[: max(3, int(len(v) * 0.6))]
    return lo[-1] < 400 and lo[-1] - lo[0] < 60


class Elevation:
    """Per-hex ETOPO statistics: all samples, land samples (≥ LAND_MIN_ALT_M), and those below 0."""

    def __init__(self, grid, proj, etopo: dict):
        n = grid.size
        self.all = [[0, 0.0, 0.0] for _ in range(n)]
        self.land = [[0, 0.0, 0.0] for _ in range(n)]
        self.samples_land: list[list[float]] = [[] for _ in range(n)]
        self.below, self.below_sum = [0] * n, [0.0] * n
        for lat, lon, alt in zip(etopo["lat"], etopo["lon"], etopo["alt"]):
            i = grid.cell_at(*proj(lon, lat))
            if i < 0:
                continue
            if alt < 0:
                self.below[i] += 1
                self.below_sum[i] += alt
            for st in (self.all[i], self.land[i]) if alt >= LAND_MIN_ALT_M else (self.all[i],):
                st[0] += 1
                st[1] += alt
                st[2] += alt * alt
            if alt >= LAND_MIN_ALT_M:
                self.samples_land[i].append(alt)

    @staticmethod
    def mean_std(st):
        n, s1, s2 = st
        if not n:
            return None, None
        m = s1 / n
        return m, math.sqrt(max(0.0, s2 / n - m * m))

    def mean_all(self, i):
        return self.mean_std(self.all[i])[0]

    def sea_share(self, i):
        return self.below[i] / self.all[i][0] if self.all[i][0] else 0.0


def land_relief(ev: Elevation, i: int) -> tuple[int | None, int, int, bool]:
    """(elev or None, relief, elev_max, eased) of a land hex."""
    m, sd = ev.mean_std(ev.land[i])
    if m is None:
        m, sd = ev.mean_std(ev.all[i])
        m = None if m is None else max(m, 0.0)
    if m is None:
        return None, FLAT, 0, False
    relief = classify_relief(max(m, 0.0), sd)
    eased = relief in (HILLS, MOUNTAINS) and is_valley_floor(ev.samples_land[i])
    top = max(0, round(max(ev.samples_land[i]))) if ev.samples_land[i] else 0
    return round(m), relief - eased, top, eased


def elevation_pass(grid, water: list, ev: Elevation):
    """(elev, relief, elev_max, valley-floor count, cells without samples); water gets depth and
    ocean next to land or shallower than 200 m becomes coast (water is updated in place)."""
    elev, relief, elev_max = [0] * grid.size, [FLAT] * grid.size, [0] * grid.size
    eased_n, no_elev = 0, 0
    for i in range(grid.size):
        if water[i] == LAND:
            e, relief[i], elev_max[i], eased = land_relief(ev, i)
            eased_n += eased
            no_elev += e is None
            elev[i] = e or 0
            continue
        m = ev.mean_all(i)
        if m is None:
            no_elev += 1
            elev[i] = -4000  # outside the elevation window: assume deep ocean
        elif water[i] != LAKE and ev.below[i]:
            elev[i] = round(ev.below_sum[i] / ev.below[i])  # sea: mean depth of samples below 0
        else:
            elev[i] = min(round(m), 0)
        if water[i] == OCEAN:
            near_land = any(water[j] == LAND for j in grid.neighbours(i))
            water[i] = COAST if near_land or elev[i] > COAST_DEPTH_M else OCEAN
    return elev, relief, elev_max, eased_n, no_elev
