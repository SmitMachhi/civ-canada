"""Tile resources: Canada's real power plants, wind and solar farms, mines and oil and gas fields,
placed on the hex map.

Power plants are NACEI's 2017 snapshot (plants of 100 MW or more); wind is the Canadian Wind
Turbine Database (to 2025), summed per hex; mines and oil and gas fields are every point of NRCan
Map 900A (2025), unranked because no public file sizes them. Every item carries its own vintage.
Selection rules are stored in the file (`rules`) and in each type's description.
"""

from __future__ import annotations

import json
from collections import Counter

from ..core.paths import WEB_DATA
from ..core.store import load_interim, write_web
from .resource_check import check_resources
from .resource_mines import fields, mines
from .resource_place import Placer, cma_of, settle, summarize
from .resource_power import plants, solar, wind
from .resource_types import MAP_SRC, PLANTS_SRC, RANK, RULES, TYPES, WIND_SRC

REQUIRES = ["_world", "statcan_boundaries", PLANTS_SRC, WIND_SRC, MAP_SRC, "cities.json"]
PRODUCES = ["resources.json"]


def collect(place: Placer) -> tuple[list[dict], dict]:
    """Every item, and the build log."""
    nacei, turbines = load_interim(PLANTS_SRC), load_interim(WIND_SRC)
    map900a = load_interim(MAP_SRC)
    power, lost_plants = plants(nacei, place)
    winds, lost_wind = wind(turbines, place)
    mine_items, lost_mines = mines(map900a, place)
    field_items, offshore = fields(map900a, place)
    assert not lost_mines, f"mines off the map: {lost_mines}"
    log = {"plants off the map": lost_plants, "wind projects off the map": lost_wind,
           "offshore fields": offshore}
    inputs = {"mines": len(map900a["mines"]), "fields": len(map900a["fields"])}
    return power + winds + solar(nacei, place) + mine_items + field_items, log | inputs


def build() -> None:
    world = load_interim("_world")
    cities = json.loads((WEB_DATA / "cities.json").read_text(encoding="utf-8"))
    names = {p["pruid"]: p["name"] for p in load_interim("statcan_boundaries")["provinces"]}
    place = Placer(world, names)
    items, log = collect(place)
    items.sort(key=lambda it: (RANK[it["type"]], -(it["value"] or 0), it["name"]))
    moved = settle(items, place.grid)
    cma = cma_of(cities)
    for it in items:
        # a field shown on the coast hex (beyond the map's edge) belongs to no city
        it["cma"] = None if it.pop("_coast", False) else cma.get(it["cell"])
    present = {it["type"] for it in items}
    types = [t for t in TYPES if t["id"] in present]
    vintages = {"plants": "NACEI 2017 release (reference periods 2000 to 2017-08)",
                "wind": f"Canadian Wind Turbine Database, saved "
                        f"{load_interim(WIND_SRC)['as_of']['saved']}",
                "mines": load_interim(MAP_SRC)["edition"]}
    write_web("resources.json", {
        "version": 1, "vintage": vintages, "sources": [PLANTS_SRC, WIND_SRC, MAP_SRC],
        "rules": RULES, "inputs": {"mines": log.pop("mines"), "fields": log.pop("fields")},
        "types": types, "items": items, "summary": summarize(items, types)})
    counts = Counter(it["type"] for it in items)
    print("    " + ", ".join(f"{t['id']} {counts[t['id']]}" for t in types))
    print(f"    {len(items)} items; {moved} moved to their cell's centre; {log}")


def check(web_dir) -> list[tuple[str, str]]:
    return check_resources(web_dir)
