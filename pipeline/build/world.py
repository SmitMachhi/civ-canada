"""The map itself: hex grid, land/water, relief, land cover, provinces, divisions, rivers.

Also saves interim "_world" (grid + projection + per-cell province/division/water/cover) so the
other builders can drop their data onto the same hexes.
"""

from __future__ import annotations

from ..core.geo import CANADA_ALBERS, Albers, MapProjection, Shape, ShapeIndex
from ..core.hexgrid import HexGrid
from ..core.store import load_interim, load_interim_payload, save_interim, write_web
from . import landcover, ownership, postal, relief, residents, rivers
from .ownership import COAST, HEX_RADIUS_KM, LAKE, LAND, OCEAN, WATER

REQUIRES = ["statcan_boundaries", "sgc_2021", "natural_earth", "etopo", "landcover_2020",
            "census_population"]
PRODUCES = ["_world", "world.json"]

MARGIN_KM = 200.0
WATER_TABLE = [
    {"id": LAND, "name": "Land", "rule": "At least 4 of the hex's 7 sample points (centre + 6) "
     "fall on StatCan province or territory or Natural Earth country outlines, unless the centre "
     "is sea and the ETOPO1 mean is at or below sea level, or at least half its ETOPO1 samples "
     "are."},
    {"id": OCEAN, "name": "Ocean", "color": "#1b4266",
     "rule": "Sea deeper than 200 m and not next to land."},
    {"id": COAST, "name": "Coast", "color": "#2d6d97",
     "rule": "Sea next to a land hex, or shallower than 200 m (ETOPO1 mean)."},
    {"id": LAKE, "name": "Lake", "color": "#3a80b0", "rule": "Water hex (most of its 7 sample "
     "points off land) with Natural Earth 1:50m lake points that outnumber sea points, or above "
     "sea level. Lakes are tested first, so Lake Winnipeg and Great Slave Lake are water although "
     "StatCan counts them inside the province."},
]
WATER_NOTE = (
    "StatCan's generalised outlines and Natural Earth 1:50m country and lake outlines don't meet "
    "exactly. A sea hex whose ETOPO1 mean is above sea level (and under half of its samples below "
    "it) becomes land when at least 4 of its 6 neighbours are land, or when it touches both "
    "Canadian and foreign land; it takes the neighbours' majority owner. Tidal bays stay water "
    "when the hex centre is sea and its ETOPO1 mean is at or below sea level or at least half of "
    "its ETOPO1 samples are. A sea hex's elevation is the mean of its ETOPO1 samples below sea "
    "level (its water depth). There is no sea ice: the sea is drawn by depth only."
)


def frame(provinces: list[dict]) -> tuple[MapProjection, float, float]:
    """The projection whose frame is the box of every province vertex plus MARGIN_KM."""
    albers = Albers(**CANADA_ALBERS)
    pts = [albers(lon, lat) for p in provinces for r in p["rings"] for lon, lat in r]
    min_x, max_x = min(x for x, _ in pts), max(x for x, _ in pts)
    min_y, max_y = min(y for _, y in pts), max(y for _, y in pts)
    proj = MapProjection(min_x, max_y, MARGIN_KM, **CANADA_ALBERS)
    return proj, max_x - min_x + 2 * MARGIN_KM, max_y - min_y + 2 * MARGIN_KM


def index(proj, items: list[dict], cell_km: float = 100.0) -> ShapeIndex:
    shapes = [Shape([[proj(lon, lat) for lon, lat in r] for r in it["rings"]]) for it in items]
    return ShapeIndex(shapes, cell_km=cell_km)


def in_frame(proj, item: dict, width: float, height: float) -> bool:
    """True if any vertex of the item projects inside the map frame."""
    return any(0 <= x <= width and 0 <= y <= height
               for r in item["rings"] for x, y in (proj(lon, lat) for lon, lat in r))


def own(grid, proj, bounds, ne, ev, width, height):
    """owner and water per cell: 7-point majority, then the sliver fix."""
    prov_idx = index(proj, bounds["provinces"])
    countries = [c for c in ne["countries"] if in_frame(proj, c, width, height)]
    print(f"    foreign land: {', '.join(c['name'] for c in countries)}")
    foreign_idx = index(proj, countries, 200)
    lake_idx = index(proj, ne["lakes"])
    owner, water = [WATER] * grid.size, [OCEAN] * grid.size
    for i in range(grid.size):
        cx, cy = grid.center(*grid.col_row(i))
        kinds = ownership.sample_kinds(cx, cy, lake_idx, prov_idx, foreign_idx)
        owner[i], water[i] = ownership.classify(kinds, ev.mean_all(i), ev.sea_share(i))
    slivers = ownership.fix_slivers(grid, owner, water, ev.mean_all, ev.sea_share)
    print(f"    {len(slivers)} sliver water hexes turned into land: {slivers}")
    return owner, water


def divide(grid, proj, owner, divisions: list[dict], pruids: list[str]) -> tuple[list, list]:
    """(division per cell, its 7 division samples): the division of the hex's province where most
    of its residents live (2021 Census, spread evenly over each division's sample points)."""
    samples, borrowed = ownership.sample_divisions(grid, owner, index(proj, divisions, 60))
    cduids = [d["cduid"] for d in divisions]
    pop = load_interim_payload("census_population")["data"]["divisions"]
    where = {"owner": owner, "provinces": pruids, "divisions": cduids, "division_samples": samples}
    people = residents.spread(where, proj, grid, {d["cduid"]: d["rings"] for d in divisions},
                              [pop.get(c) for c in cduids])
    division, took = ownership.assign_divisions(grid, owner, samples, people,
                                                [d["pruid"] for d in divisions], pruids)
    print(f"    {len(borrowed) + len(took)} hexes borrowed a neighbour's division")
    return division, samples


def build() -> None:
    bounds = load_interim("statcan_boundaries")
    territory = {p["pruid"]: p["territory"] for p in load_interim("sgc_2021")["provinces"]}
    ne = load_interim("natural_earth")
    provinces, divisions = bounds["provinces"], bounds["divisions"]
    proj, width, height = frame(provinces)
    grid = HexGrid.covering(width, height, HEX_RADIUS_KM)
    print(f"    grid {grid.cols}×{grid.rows} = {grid.size} hexes of {HEX_RADIUS_KM:g} km")
    ev = relief.Elevation(grid, proj, load_interim("etopo"))
    owner, water = own(grid, proj, bounds, ne, ev, width, height)
    pruids = [p["pruid"] for p in provinces]
    division, samples = divide(grid, proj, owner, divisions, pruids)
    elev, rel, elev_max, eased, no_elev = relief.elevation_pass(grid, water, ev)
    print(f"    {no_elev} hexes without elevation samples; {eased} valley-floor hexes eased")
    cover, pct, empty = landcover.cover_pass(grid, proj, owner, load_interim("landcover_2020"))
    print(f"    {len(empty)} Canadian land hexes without a land-cover sample: {empty[:10]}")

    def on_land(pt):
        c = grid.cell_at(*pt)
        return c >= 0 and water[c] == LAND

    notes = {"water": WATER_NOTE, "relief": relief.RELIEF_NOTE, "cover": landcover.COVER_NOTE}
    tables = {"water": WATER_TABLE, "relief": relief.RELIEF_TABLE,
              "cover": landcover.cover_table(), "notes": notes}
    prov_out = [{"pruid": p["pruid"], "abbr": p["abbr"], "postal": postal.POSTAL[p["pruid"]],
                 "name": p["name"], "territory": territory[p["pruid"]]} for p in provinces]
    rules = {"postal": postal.RULE, "province": ownership.OWNER_RULE,
             "division": ownership.DIVISION_RULE}
    write_web("world.json", {
        "version": 3, "sources": REQUIRES, "grid": grid.to_dict(), "width": round(width, 1),
        "height": round(height, 1),
        "margin": MARGIN_KM, "owner": owner, "division": division, "elev": elev,
        "elev_max": elev_max, "water": water, "relief": rel, "cover": cover, "pct": pct,
        "tables": tables, "provinces": prov_out, "rules": rules,
        "divisions": [{"cduid": d["cduid"], "name": d["name"]} for d in divisions],
        "rivers": rivers.rivers(ne["rivers"], proj, width, height, on_land),
    })
    save_interim("_world", {
        "grid": grid.to_dict(), "projection": proj.to_dict(), "owner": owner, "division": division,
        "division_samples": samples, "provinces": pruids,
        "divisions": [d["cduid"] for d in divisions],
        "water": water, "cover": cover, "pct": pct,
    })
