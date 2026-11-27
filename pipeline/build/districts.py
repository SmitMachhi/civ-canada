"""Districts: industry specialisation of each city's employed residents (2021 Census, NAICS 2017
down to 4-digit groups) as strategy-game districts, the city-type badge, the same rule per census
division, and the Encampment tier from military.json.

People are counted where they live, not where they work. Location quotients compare a city's
share of workers in an industry with Canada's. The rule and every threshold are stored in the file
(district_catalog.rule()). A fill city (a census subdivision) has no 4-digit counts: null.
"""

from __future__ import annotations

import json
from collections import defaultdict

from ..core.paths import WEB_DATA
from ..core.store import load_interim, write_web
from .district_catalog import CATALOG, rule
from .district_check import check_districts
from .district_rule import badge, encampment, evaluate, top_industries, wet_cities

REQUIRES = ["_world", "industry_metros", "industry_divisions", "cities.json", "world.json",
            "military.json"]
PRODUCES = ["districts.json"]
SOURCES = ["industry_metros", "industry_divisions", "census_military", "dfrp"]


def read(name: str):
    return json.loads((WEB_DATA / name).read_text(encoding="utf-8"))


def city_rows(cities, metros, wet) -> dict:
    nat, out = metros["nation"], {}
    for c in cities:
        area = metros["cities"].get(c["id"])
        if area is None:
            out[c["id"]] = None
            continue
        dists = evaluate(area, nat, c["id"] in wet)
        out[c["id"]] = {"emp": area["all"], "top": top_industries(area, nat),
                        "districts": dists,
                        "badge": badge(dists, c["capital"], bool(c.get("seat")))}
    return out


def encampments(cities, military) -> dict:
    props = defaultdict(list)
    for it in military["installations"]:
        if it["cma"]:
            props[it["cma"]].append(it)
    out = {}
    for c in cities:
        camp = encampment(military["cities"][c["id"]], props[c["id"]])
        if camp:
            out[c["id"]] = camp
    return out


def industries(metros, rows) -> dict:
    used = {code for d in CATALOG for code in (*d["naics"], *d["sub"])}
    used |= {t["naics"] for r in rows.values() if r for t in r["top"]}
    return {code: {"title": metros["industries"][code], "emp": metros["nation"][code]}
            for code in sorted(used)}


def build() -> None:
    metros, divs = load_interim("industry_metros"), load_interim("industry_divisions")
    for code in {c for d in CATALOG for c in (*d["naics"], *d["sub"])}:
        assert code in metros["industries"] and code in divs["industries"], code
    cities, world = read("cities.json"), read("world.json")
    wet = wet_cities(cities, load_interim("_world"), world["rivers"])
    rows = city_rows(cities, metros, wet)
    div_rows = {}
    for d in world["divisions"]:
        area = divs["divisions"][d["cduid"]]
        div_rows[d["cduid"]] = {"emp": area["all"], "districts": [
            [r["id"], r["lq"], r["emp"]] for r in evaluate(area, divs["nation"])]}
    camps = encampments(cities, read("military.json"))
    write_web("districts.json", {
        "version": 1, "vintage": "2021 Census", "year": metros["year"], "sources": SOURCES,
        "rule": rule(), "catalog": CATALOG, "industries": industries(metros, rows),
        "national": {"emp": metros["nation"]["all"]}, "cities": rows, "divisions": div_rows,
        "encampments": camps})
    badges = sum(1 for r in rows.values() if r and r["badge"])
    print(f"    {sum(1 for r in rows.values() if r)} cities with districts, {badges} badges, "
          f"{len(camps)} encampments")


def check(web_dir) -> list[tuple[str, str]]:
    return check_districts(web_dir)
