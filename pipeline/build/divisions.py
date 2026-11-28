"""divisions.json: one row per census division (all 293), column-oriented, with the figures of the
division lenses, their health inputs, land shares, the division's city and a representative hex.

Loaded on demand by the City View and the advisors. Every figure is the lens's own per-division
value (division_lenses.division_metrics), so the table and the map agree.
"""

from __future__ import annotations

import json

from ..core.paths import WEB_DATA
from ..core.store import load_interim, load_interim_payload, write_web
from .division_check import check_divisions
from .division_columns import COLUMNS, FIELDS, cells, city_of
from .division_cover import cover_shares
from .division_health import INDICATORS, coverage
from .division_lenses import SOURCES as DIVISION_SOURCES, division_metrics

REQUIRES = ["_world", "statcan_boundaries", "census_population", "landcover_2020",
            *DIVISION_SOURCES, "cities.json"]
PRODUCES = ["divisions.json"]


def build() -> None:
    world = load_interim("_world")
    pop = load_interim_payload("census_population")
    boundaries = load_interim("statcan_boundaries")["divisions"]
    names = {d["cduid"]: d["name"] for d in boundaries}
    rings_of = {d["cduid"]: d["rings"] for d in boundaries}
    cities = json.loads((WEB_DATA / "cities.json").read_text(encoding="utf-8"))
    csd_city = {}
    for c in sorted(cities, key=lambda c: c["population"]):
        csd_city.update({csd: c["id"] for csd in c["csds"]})   # the most populous city wins
    figs = division_metrics(world["divisions"], rings_of)[0]
    land = cover_shares([rings_of[c] for c in world["divisions"]], load_interim("landcover_2020"))
    hexes = cells(world, rings_of)
    csd_pop, div_pop = pop["data"]["csds"], pop["data"]["divisions"]
    rows = []
    for k, c in enumerate(world["divisions"]):
        f = figs[c]
        people = div_pop.get(c)
        row = {"cduid": c, "name": names[c], "province": c[:2], "population": people,
               "density": round(people / f["land_km2"], 2) if people and f["land_km2"] else None,
               **f, **land[k], "cma": city_of(c, people, csd_pop, csd_city), "cell": hexes[k]}
        rows.append([row[col] for col in COLUMNS])
    note = coverage(load_interim("cchs_health"))
    fields = [{**f, "description": f"{f['description']} {note}"} if f["key"] in INDICATORS
              else f for f in FIELDS]
    write_web("divisions.json", {"vintage": pop["vintage"], "fields": fields, "columns": COLUMNS,
                                 "rows": rows})
    print(f"    {len(rows)} divisions, {sum(1 for r in rows if r[-2])} in a city")


def check(web_dir) -> list[tuple[str, str]]:
    return check_divisions(web_dir)
