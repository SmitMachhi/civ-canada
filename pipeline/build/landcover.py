"""Land cover of each Canadian land hex from the 2020 Land Cover of Canada (LCC classes).

Helper module (no build()): used by world.py. Cover ids are append-only (docs/DATA_CONTRACTS.md,
"Land cover"); id 6 (pasture) is retired: the LCC has no pasture class.
"""

from __future__ import annotations

from collections import Counter

from ..core.hexgrid import SQRT3
from ..core.lcc import CANADA_LCC, LambertConic
from .ownership import HEX_RADIUS_KM

STEP_KM = 2.0
URBAN_MIN_PCT = 30
NO_DATA, WATER_CLASS = 0, 18
# id, key, name, colour, LCC classes, rule
COVER = [
    (1, "forest_deciduous", "Deciduous forest", "#4f7a35", [5],
     "Forest (LCC 1, 2, 5, 6) is the largest group and broadleaf deciduous (5) its largest kind."),
    (2, "forest_evergreen", "Conifer forest", "#2f5a3a", [1, 2],
     "Forest is the largest group and needleleaf (1 temperate or sub-polar, 2 taiga) its "
     "largest kind."),
    (3, "forest_mixed", "Mixed forest", "#43703f", [6],
     "Forest is the largest group and mixed forest (6) its largest kind."),
    (4, "scrub", "Shrubland", "#8f8c5a", [8],
     "Temperate or sub-polar shrubland (8) is the largest group."),
    (5, "grassland", "Grassland", "#a9b35a", [10],
     "Temperate or sub-polar grassland (10) is the largest group."),
    (7, "cropland", "Cropland", "#c2b84e", [15], "Cropland (15) is the largest group."),
    (8, "wetland", "Wetland", "#4f8a6e", [14], "Wetland (14) is the largest group."),
    (9, "urban", "Urban", "#8a8378", [17],
     f"Urban and built-up (17) is ≥ {URBAN_MIN_PCT}% of the hex's land, whatever else is there."),
    (10, "barren", "Barren", "#bfae95", [13, 16],
     "Barren land (16) plus polar barren-lichen-moss (13) is the largest group."),
    (11, "ice", "Ice & snow", "#e8eef2", [19], "Snow and ice (19) is the largest group."),
    (12, "tundra", "Tundra", "#a3a58c", [11, 12],
     "Polar shrubland-lichen-moss (11) plus polar grassland-lichen-moss (12) is the largest "
     "group."),
]
COVER_NOTE = (
    "From the 2020 Land Cover of Canada (NRCan, 30 m classes read from the file's 1,920 m "
    "overview), sampled on a 2 km lattice inside each Canadian hex (about 400 points). Water (18) "
    "and no-data pixels are ignored; shares are of the remaining land points, rounded to whole "
    "percent, and the urban threshold is applied to the rounded built-up share. Ties go to "
    "forest, then shrubland, grassland, tundra, cropland, wetland, barren, ice. The map covers "
    "Canada only, so foreign hexes (the United States, Greenland) have cover 0 (none). There is "
    "no pasture class."
)
# Groups competing for the dominant cover, in tie order (urban is decided by its threshold first).
GROUPS = {"forest": (1, 2, 5, 6), "scrub": (8,), "grassland": (10,), "tundra": (11, 12),
          "cropland": (15,), "wetland": (14,), "barren": (13, 16), "ice": (19,)}
FOREST_KINDS = [((1, 2), 2), ((5,), 1), ((6,), 3)]  # (classes, cover id), tie order
GROUP_ID = {"scrub": 4, "grassland": 5, "tundra": 12, "cropland": 7, "wetland": 8, "barren": 10,
            "ice": 11}
URBAN_ID = 9
PCT = {"forest": (1, 2, 5, 6), "crop": (15,), "grass": (10,), "shrub": (8,), "wetland": (14,),
       "developed": (17,), "tundra": (11, 12)}


def dominant_cover(counts: Counter, land: int) -> int:
    """Cover id of a hex from its LCC class counts (land = points not water or no-data)."""
    if not land:
        return 0
    if round(100 * counts[17] / land) >= URBAN_MIN_PCT:  # same rounding as pct.developed
        return URBAN_ID
    best, best_n = None, 0
    for g, codes in GROUPS.items():  # dict order breaks ties
        n = sum(counts[c] for c in codes)
        if n > best_n:
            best, best_n = g, n
    if best is None:
        return 0  # only built-up land below the urban threshold
    if best == "forest":
        return max(FOREST_KINDS, key=lambda kind: sum(counts[c] for c in kind[0]))[1]
    return GROUP_ID[best]


def hex_lattice(radius: float, step: float) -> list[tuple[float, float]]:
    """Offsets of a square lattice (spacing `step`) that fall inside a pointy-top hex."""
    half_w = SQRT3 / 2 * radius
    n = int(radius // step) + 1
    out = []
    for iy in range(-n, n + 1):
        for ix in range(-n, n + 1):
            x, y = (ix + 0.5) * step, (iy + 0.5) * step
            if abs(x) <= half_w and abs(y) <= radius - abs(x) / SQRT3:
                out.append((x, y))
    return out


def cover_pass(grid, proj, owner: list, lc: dict):
    """(cover, pct, Canadian land cells without a land sample) from the landcover_2020 interim."""
    lcc = LambertConic(**CANADA_LCC)
    rows, legend = lc["rows"], lc["legend"]
    x0, dx, y0, dy, ncols = lc["x0"], lc["dx"], lc["y0"], lc["dy"], lc["cols"]
    lattice = hex_lattice(HEX_RADIUS_KM, STEP_KM)
    cover, pct, empty = [0] * grid.size, {k: [0] * grid.size for k in PCT}, []
    for i in range(grid.size):
        if owner[i] < 0:
            continue
        cx, cy = grid.center(*grid.col_row(i))
        counts: Counter = Counter()
        for ox, oy in lattice:
            ex, ey = lcc(*proj.inverse(cx + ox, cy + oy))
            c, r = round((ex - x0) / dx), round((ey - y0) / dy)
            if 0 <= c < ncols and 0 <= r < len(rows):
                counts[legend[rows[r][c]]] += 1
        land = sum(n for code, n in counts.items() if code not in (NO_DATA, WATER_CLASS))
        cover[i] = dominant_cover(counts, land)
        if not land:
            empty.append(i)
            continue
        for k, codes in PCT.items():
            pct[k][i] = round(100 * sum(counts[c] for c in codes) / land)
    return cover, pct, empty


def cover_table() -> list[dict]:
    none = {"id": 0, "key": "none", "name": "None",
            "rule": "Water, foreign land, or no land pixel of the 2020 Land Cover of Canada."}
    return [none] + [{"id": cid, "key": key, "name": name, "color": color, "lcc": codes,
                      "rule": rule} for cid, key, name, color, codes, rule in COVER]
