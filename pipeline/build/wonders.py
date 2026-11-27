"""Wonders: the most-visited national parks and other Parks Canada places, and the universities
with the most federal research council awards, each picked by a rule stored in the file.

Parks come from Parks Canada's attendance file joined by name to its outlines and property
points; universities from the NSERC, SSHRC and CIHR award files joined by name to the
postsecondary lists (PSIS, ODEF, the B.C. locations file). Nothing is hand-picked.
"""

from __future__ import annotations

import json
from collections import Counter

from ..core.paths import WEB_DATA
from ..core.store import load_interim, load_interim_payload, write_web
from .resource_place import Placer, cma_of
from .wonder_check import check_wonders
from .wonder_parks import parks
from .wonder_rules import SOURCES, rules
from .wonder_univ import universities

REQUIRES = ["_world", "statcan_boundaries", *SOURCES, "cities.json"]
PRODUCES = ["wonders.json"]


def property_points(dfrp: dict) -> dict:
    """name key -> the largest Parks Canada property with a point."""
    out: dict = {}
    for p in sorted(dfrp["parks_canada"], key=lambda p: -(p["land_ha"] or 0)):
        if p["lat"] is not None and p["pruid"]:
            out.setdefault(p["key"], p)
    return out


def years() -> dict:
    return {"parks": load_interim("parks_attendance")["fiscal_year"],
            "nserc": f"FY{load_interim('nserc_awards')['fiscal_year']}",
            "sshrc": f"FY{load_interim('sshrc_awards')['fiscal_year']}",
            "cihr": load_interim("cihr_awards")["fiscal_year"]}


def locate_all(items: list[dict], world: dict, cities: list[dict]) -> None:
    cma = cma_of(cities)
    for it in items:
        cell = it["cell"]
        it["x"], it["y"] = round(it["x"], 1), round(it["y"], 1)
        it["province"] = it.get("province") or world["provinces"][world["owner"][cell]]
        it["division"] = world["divisions"][world["division"][cell]]
        it["cma"] = cma.get(cell)


def build() -> None:
    world = load_interim("_world")
    cities = json.loads((WEB_DATA / "cities.json").read_text(encoding="utf-8"))
    names = {p["pruid"]: p["name"] for p in load_interim("statcan_boundaries")["provinces"]}
    place = Placer(world, names)
    yrs = years()
    outlines = {o["baid"]: o for o in load_interim("parks_places")["places"]}
    park_items, park_lost, not_reported, park_unmatched = parks(
        load_interim("parks_attendance"), outlines,
        property_points(load_interim("dfrp")), place, names)
    docs = {name: load_interim(name) for name in SOURCES[3:]}
    univ, univ_lost, unmatched, joins = universities(docs, place, yrs)
    items = [w for r in ("national_park", "landmark") for w in park_items if w["rule"] == r]
    items += univ
    locate_all(items, world, cities)
    vintage = {k: load_interim_payload(k)["vintage"] for k in SOURCES}
    write_web("wonders.json", {
        "version": 1, "vintage": vintage, "sources": SOURCES, "rules": rules(yrs),
        "wonders": items, "unplaced": park_lost + univ_lost, "not_reported": not_reported,
        "unmatched": unmatched, "unmatched_places": park_unmatched, "name_joins": joins})
    print(f"    {dict(Counter(w['rule'] for w in items))}; unplaced "
          f"{[u['name'] for u in park_lost + univ_lost]}; {len(unmatched)} unmatched")


def check(web_dir) -> list[tuple[str, str]]:
    return check_wonders(web_dir)
