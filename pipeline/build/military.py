"""Military: National Defence properties as forts, and serving members, civilian employees and
the value added of defence services by province or territory.

Properties are the Directory of Federal Real Property's Defence rows (points and land area only:
no branch, outline or headcount); people come from the 2021 Census and the federal public
service count; money is GDP of Defence services, never spending. Rules are stored in the file.
"""

from __future__ import annotations

import json
from collections import Counter

from ..core.paths import WEB_DATA
from ..core.store import load_interim, load_interim_payload, write_web
from .military_check import check_military
from .military_people import cities_block, divisions_block, national_block, provinces_block
from .military_rules import CAVEATS, DEFENCE_CODE, RULES, SOURCES, ZOOM
from .military_sites import city_of_csd, installations
from .resource_place import Placer

REQUIRES = ["_world", "statcan_boundaries", "census_population", *SOURCES, "cities.json"]
PRODUCES = ["military.json"]


def vintages() -> dict:
    return {"properties": load_interim_payload("dfrp")["vintage"],
            "serving": load_interim_payload("census_military")["vintage"],
            "veterans": load_interim_payload("census_veterans")["vintage"],
            "civilians": load_interim_payload("defence_civilians")["vintage"],
            "value_added": load_interim_payload("defence_gdp")["vintage"],
            "defence_employed": load_interim_payload("industry_divisions")["vintage"]}


def build() -> None:
    world = load_interim("_world")
    cities = json.loads((WEB_DATA / "cities.json").read_text(encoding="utf-8"))
    names = {p["pruid"]: p["name"] for p in load_interim("statcan_boundaries")["provinces"]}
    place = Placer(world, names)
    defence = load_interim("dfrp")["defence"]
    census, civilians = load_interim("census_military"), load_interim("defence_civilians")
    vets = load_interim("census_veterans")
    gdp = load_interim("defence_gdp")
    csd_names = load_interim("census_population")["names"]
    items, unplaced = installations(defence, place, names, csd_names, city_of_csd(cities))
    ind = load_interim("industry_divisions")
    employed = {d: row[DEFENCE_CODE] for d, row in ind["divisions"].items()}
    national = {**national_block(census, vets, civilians, gdp, defence, items),
                "defence_employed": ind["nation"][DEFENCE_CODE]}
    for it in items:
        it["x"], it["y"] = round(it["x"], 1), round(it["y"], 1)
    write_web("military.json", {
        "version": 1, "vintage": vintages(), "sources": SOURCES, "rules": RULES, "zoom": ZOOM,
        "caveats": CAVEATS, "installations": items, "unplaced": unplaced,
        "provinces": provinces_block(world["provinces"], census, vets, civilians, gdp, defence),
        "national": national, "divisions": divisions_block(items, employed),
        "cities": cities_block(cities, census, vets, items)})
    tiers = Counter(it["tier"] for it in items)
    print(f"    {len(items)} properties placed {dict(tiers)}, "
          f"{sum(it['large'] for it in items)} large, {len(unplaced)} unplaced")


def check(web_dir) -> list[tuple[str, str]]:
    return check_military(web_dir)
