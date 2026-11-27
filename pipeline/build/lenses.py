"""Lenses = per-hex map overlays: population density from census divisions, and land cover.

Each Canadian land hex is sampled at 7 points (see ownership.py). A division's population is spread
over the hexes in proportion to how many of all its sample points fall in each hex, so every
division's people are counted exactly once. A division that no sample point hits goes in full to the
Canadian land hex nearest the area-weighted centroid of its largest ring. Density = people ÷ the
hex's land area (its share of samples in a division).
"""

from __future__ import annotations

import math
from collections import Counter

from ..core.geo import MapProjection
from ..core.hexgrid import HexGrid
from ..core import lensfiles
from ..core.paths import WEB_DATA
from ..core.store import load_interim, load_interim_payload, write_web
from .division_lenses import SOURCES as DIVISION_SOURCES, division_lenses
from .placement import nearest_land

REQUIRES = ["_world", "statcan_boundaries", "census_population", *DIVISION_SOURCES]
PRODUCES = ["lenses.json"]

GROUPS = [{"id": "people", "name": "People"}, {"id": "prosperity", "name": "Prosperity"},
          {"id": "knowledge", "name": "Knowledge"}, {"id": "life", "name": "Daily life"},
          {"id": "faith", "name": "Faith"}, {"id": "land", "name": "Land"}]
DOMAIN_NOTE = (" Colours span the 2nd–98th percentile of hexes; values beyond are drawn at the end "
               "colours.")
LAND_LENSES = {  # id -> (world pct keys, metadata)
    "forest": (["forest"], {
        "name": "Forest", "icon": "l-forest", "emoji": "🌲",
        "ramp": ["#0b1f0f", "#14401c", "#1f6b2b", "#3a9443", "#7fc07a", "#d5efcd"],
        "description": "Share of the hex's land covered by needleleaf, broadleaf or mixed forest "
        "(2020 Land Cover of Canada classes 1, 2, 5 and 6).",
        "note": "Satellite land cover of 2020 at 30 m, sampled every 2 km."}),
    "farmland": (["crop"], {
        "name": "Farmland", "icon": "l-farmland", "emoji": "🚜",
        "ramp": ["#141d05", "#2f4510", "#557019", "#84a02a", "#b8cf55", "#eef7b8"],
        "description": "Share of the hex's land in cropland (2020 Land Cover of Canada class 15). "
        "Pasture is not included: the land cover has no pasture class.",
        "note": "Cropland only: the 2020 land cover has no pasture class."}),
    "developed": (["developed"], {
        "name": "Built-up", "icon": "l-developed", "emoji": "🏙️",
        "ramp": ["#121218", "#2c2c3c", "#4b4b66", "#727294", "#a3a3c2", "#e2e2f0"],
        "description": "Share of the hex's land that is urban and built-up (2020 Land Cover of "
        "Canada class 17).",
        "note": "Satellite land cover of 2020; small towns can fall below one sample."}),
}


def nice(v: float, up: bool) -> float:
    """v rounded outward (up or down) to 2 significant digits."""
    if v == 0:
        return 0
    mag = 10 ** (math.floor(math.log10(abs(v))) - 1)
    return round((math.ceil if up else math.floor)(v / mag) * mag, 10)


def percentile_domain(values: list, log: bool) -> list[float] | None:
    """[2nd, 98th] percentile of the non-null hex values, rounded outward; positive only on log."""
    vals = sorted(v for v in values if v is not None and (v > 0 or not log))
    if not vals:
        return None
    lo, hi = vals[int(0.02 * (len(vals) - 1))], vals[int(0.98 * (len(vals) - 1))]
    lo, hi = nice(lo, False), nice(hi, True)
    return [lo, hi] if hi > lo else [lo, nice(vals[-1], True)]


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
    """cell -> [division index] for divisions with people that no sample point hits."""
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
        print(f"    division {cduid} is hit by no sample: placed in hex {cell}")
    return out


def density(world, grid, pops: list, hits: Counter, small: dict) -> tuple[list, list]:
    """(people per km² of land, people) per cell, from the even spread of each division."""
    samples = world["division_samples"]
    hex_area = 1.5 * math.sqrt(3) * grid.radius**2
    out, people = [None] * grid.size, [None] * grid.size
    for i, s in enumerate(samples):
        if not s:
            continue
        mix = Counter(x for x in s if x >= 0)
        parts = [pops[k] * n / hits[k] for k, n in mix.items() if pops[k]]
        parts += [pops[k] for k in small.get(i, [])]
        land = sum(mix.values()) or 1  # a hex whose samples all miss still counts its centre
        if parts:
            out[i] = round(sum(parts) / (hex_area * land / len(s)), 2)
            people[i] = round(sum(parts))
    return out, people


def land_lenses(world: dict) -> list[dict]:
    pct, cover, owner = world["pct"], world["cover"], world["owner"]
    out = []
    for lid, (keys, meta) in LAND_LENSES.items():
        values = [round(sum(pct[k][i] for k in keys) / 100, 2) if owner[i] >= 0 and cover[i]
                  else None for i in range(len(owner))]
        out.append({"id": lid, "group": "land", **meta, "unit": "share of land", "format": "pct",
                    "scale": "linear", "higher_is": "neutral", "source": "landcover_2020",
                    "values": values})
    return out


def build() -> None:
    world = load_interim("_world")
    pop_payload = load_interim_payload("census_population")
    proj, grid = MapProjection(**world["projection"]), HexGrid(**world["grid"])
    rings_of = {d["cduid"]: d["rings"] for d in load_interim("statcan_boundaries")["divisions"]}
    pops = [pop_payload["data"]["divisions"].get(c) for c in world["divisions"]]
    hits = Counter(k for s in world["division_samples"] for k in s if k >= 0)
    small = unsampled_cells(world, proj, grid, rings_of, hits, pops)
    divs, omitted = division_lenses(world)
    values, residents = density(world, grid, pops, hits, small)
    lenses = [{
        "id": "density", "group": "people", "name": "Population", "icon": "l-people", "emoji": "👥",
        "unit": "people / km²", "format": "int", "scale": "log",
        "ramp": ["#1b1035", "#4b2377", "#9a3b8a", "#e0645e", "#f9b24a", "#fff3a8"],
        "higher_is": "neutral", "source": "census_population",
        "description": "Residents per km² of land. Each census division's 2021 Census population "
        "is spread over its hexes in proportion to how much of the division each hex covers.",
        "note": "2021 Census residents, counted where they live.",
        "estimate": ["even_spread"], "values": values, "residents": residents,
    }] + land_lenses(world) + divs
    for lens in lenses:
        if lens["format"] == "category":
            lens["domain"] = [0, len(lens["categories"]) - 1]
            continue
        lens["domain"] = percentile_domain(lens["values"], lens["scale"] == "log")
        lens["description"] += DOMAIN_NOTE
    files = lensfiles.split({"vintage": pop_payload["vintage"], "groups": GROUPS,
                             "lenses": lenses, "omitted": omitted})
    (WEB_DATA / lensfiles.DIR).mkdir(exist_ok=True)
    for old in (WEB_DATA / lensfiles.DIR).glob("*.json"):
        if f"{lensfiles.DIR}/{old.name}" not in files:
            old.unlink()
    for rel, part in files.items():
        write_web(rel, part)
