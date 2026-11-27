"""Tile improvements: Canada's National Highway System, other highways and railways rasterised
onto hex links (CanVec 1:1M), plus airports with their StatCan passenger and cargo counts.

Lines are never shipped as polylines (hexlinks.py). There are no ports: no licensed public source
gives Canadian port locations or tonnage, so the file says so and ships none.
"""

from __future__ import annotations

import json
from collections import Counter

from ..core.geo import MapProjection
from ..core.hexgrid import HexGrid
from ..core.paths import WEB_DATA
from ..core.store import load_interim, load_interim_payload, write_web
from .infra_airports import CLASSES, RULE, SITE_RINGS, ZOOM, ZOOM_RULE, aerodrome_provinces
from .infra_airports import build_airports
from .infra_airports import pruid_lookup
from .infra_check import check_infrastructure
from .infra_network import RAIL_TIERS, ROAD_CLASSES, RULES, build_rail, build_roads
from .placement import nearest_land
from .resource_place import cma_of

REQUIRES = ["_world", "statcan_boundaries", "canvec_transport", "airport_traffic", "cities.json"]
PRODUCES = ["infrastructure.json"]

PORTS = ("Not available: no public source with an open licence gives Canadian port locations or "
         "tonnage (Transport Canada's port authority table states no licence), so the map shows "
         "no ports.")


def locator(world, grid, proj):
    """lon/lat -> (x, y, cell) on Canadian land within SITE_RINGS, or None."""
    owner = world["owner"]

    def locate(lon, lat):
        x, y = proj(lon, lat)
        cell = grid.cell_at(x, y)
        if cell < 0:
            return None
        if owner[cell] < 0:
            cell = nearest_land(grid, owner, cell, x, y, -1, SITE_RINGS)
        return None if cell < 0 else (x, y, cell)
    return locate


def build() -> None:
    world = load_interim("_world")
    grid, proj = HexGrid(**world["grid"]), MapProjection(**world["projection"])
    owner = world["owner"]
    canvec = load_interim_payload("canvec_transport")
    traffic = load_interim_payload("airport_traffic")
    provinces = load_interim("statcan_boundaries")["provinces"]
    cities = json.loads((WEB_DATA / "cities.json").read_text(encoding="utf-8"))
    cma = cma_of(cities)
    roads, road_ends = build_roads(grid, proj, owner, canvec["data"]["roads"])
    rail, rail_ends = build_rail(grid, proj, owner, canvec["data"]["rail"])
    aeros = canvec["data"]["aerodromes"]
    aero_prov = aerodrome_provinces(aeros, provinces, proj, grid, owner, world["provinces"])
    airports, unplaced = build_airports(traffic["data"], aeros, aero_prov,
                                        pruid_lookup(provinces), locator(world, grid, proj))
    for a in airports:
        d = world["division"][a["cell"]]
        a["division"] = world["divisions"][d] if d >= 0 else None
        a["cma"] = cma.get(a["cell"])
    rules = {k: v.format(as_of=canvec["data"]["as_of"]) for k, v in RULES.items()}
    write_web("infrastructure.json", {
        "version": 1,
        "vintage": {"roads": canvec["vintage"], "rail": canvec["vintage"], "ports": None,
                    "airports": traffic["vintage"]},
        "sources": ["canvec_transport", "airport_traffic"],
        "rules": {**rules, "ports": PORTS, "airports": RULE, "zoom": ZOOM_RULE}, "zoom": ZOOM,
        "road_classes": ROAD_CLASSES, "rail_tiers": RAIL_TIERS, "airport_classes": CLASSES,
        "roads": roads, "rail": rail, "water_ends": {"roads": road_ends, "rail": rail_ends},
        "ports": [], "airports": airports, "unplaced": unplaced})
    report(roads, rail, airports, unplaced, owner, len(aero_prov) - aero_prov.count(None))


def report(roads, rail, airports, unplaced, owner, aeros_in) -> None:
    land = sum(1 for o in owner if o >= 0)
    road_cells = {c for a, b, *_ in roads for c in (a, b) if owner[c] >= 0}
    n0 = sum(1 for r in roads if r[2] == 0)
    print(f"    roads: {n0} NHS or freeway + {len(roads) - n0} other links on "
          f"{len(road_cells)} of {land} land hexes; rail: {len(rail)} links; "
          f"{aeros_in} aerodromes in a province")
    known = [s for s in airports + unplaced if s["enplaned"] is not None]
    ranked = sorted(known, key=lambda s: -s["enplaned"])[:100]
    top = sum(1 for s in ranked if "cell" in s)
    print(f"    airports: {len(airports)} placed, {len(unplaced)} unplaced; {top} of the "
          f"{len(ranked)} busiest with a 2025 enplaned count are placed; by class "
          f"{dict(Counter(a['class'] for a in airports))}")


def check(web_dir) -> list[tuple[str, str]]:
    return check_infrastructure(web_dir)
