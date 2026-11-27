"""Airports of the StatCan traffic tables, placed on CanVec aerodromes by name within one
province or territory.

Helper module (no build()): used by infrastructure.py. Every aerodrome gets the province or
territory whose 2021 boundary holds its point (else the owner of the nearest land cell); then the
source's name rule (airport_traffic.place) runs once per province, so Deer Lake NL and Deer Lake
ON never compete and an aerodrome is claimed only within its own province. An airport the rule
still cannot place is listed in `unplaced`, never drawn at a guessed spot.
"""

from __future__ import annotations

from ..core.geo import Shape, ShapeIndex
from ..sources.airport_traffic import NOT_AIRPORTS, words
from ..sources.airport_traffic import place as match_names
from .placement import nearest_land
from .resource_place import fold

SITE_RINGS = 2
CLASS_CODE = {"National Airports System": "nas", "Regional-Local": "regional",
              "Arctic Airport": "arctic"}
RANK = {"National Airports System": 0, "Regional-Local": 1, "Arctic Airport": 2,
        "Other Airport": 3, "Small Airport": 4}
CLASSES = {"nas": "National Airports System", "regional": "Regional or local airport",
           "arctic": "Arctic airport", "other": "Other airport"}
RULE = ("Every airport of Statistics Canada's passenger and cargo tables, placed on a CanVec 1:1M "
        "aerodrome by name: each aerodrome takes the province or territory whose 2021 boundary "
        "holds it, and an airport matches only aerodromes of its own province (same words once "
        "'airport' is dropped, else all of its distinctive words in the aerodrome's name and "
        "community, and no other airport claiming it). Failing that, each part of its name split "
        "at '/' is tried the same way; among several aerodromes the one named exactly so wins, "
        "else the one of the highest CanVec class (National Airports System first) if it is "
        "alone. Airports still unmatched are listed, not drawn. Counts StatCan suppresses are "
        "null and shown as withheld.")


def aerodrome_provinces(aeros, provinces, proj, grid, owner, pruids) -> list[str | None]:
    """pruid of each aerodrome: the boundary holding it, else the owner of the nearest land
    cell within SITE_RINGS, else None."""
    shapes = [Shape([[proj(lon, lat) for lon, lat in r] for r in p["rings"]]) for p in provinces]
    index = ShapeIndex(shapes, cell_km=100)
    out = []
    for a in aeros:
        x, y = proj(a["lon"], a["lat"])
        k = index.locate(x, y)
        if k >= 0:
            out.append(provinces[k]["pruid"])
            continue
        cell = grid.cell_at(x, y)
        land = nearest_land(grid, owner, cell, x, y, -1, SITE_RINGS) if cell >= 0 else -1
        out.append(pruids[owner[land]] if land >= 0 else None)
    return out


def match(traffic: dict, aeros: list[dict], aero_prov: list, pruid_of) -> dict:
    """{(name, pruid): aerodrome or reason} with the name rule run per province."""
    out = {}
    for pruid in sorted({pruid_of(a["province"]) for a in traffic["airports"]}):
        geos = [f"{a['name']}, {a['province']}" for a in traffic["airports"]
                if pruid_of(a["province"]) == pruid]
        local = [a for a, p in zip(aeros, aero_prov) if p == pruid]
        hits = match_names(geos, local)
        claimed = {h["name"] for h in hits.values() if isinstance(h, dict)}
        for geo, hit in hits.items():
            if isinstance(hit, str):
                hit = by_parts(geo.rsplit(", ", 1)[0], local, claimed) or hit
            out[(geo.rsplit(", ", 1)[0], pruid)] = hit
    return out


def by_parts(name: str, local: list[dict], claimed: set) -> dict | None:
    """Second step for an airport the source's rule left unplaced: each part of its name split
    at '/' ("Halifax/Robert L Stanfield International" -> "Halifax") whose distinctive words all
    appear in an aerodrome's name and community; among several, those whose name has exactly
    those words, else those of the highest CanVec class. Only a single unclaimed one is taken."""
    land = [a for a in local if a["cls"] not in NOT_AIRPORTS and a["name"] not in claimed]
    found = []
    for part in name.split("/"):
        w = words(part)
        found += [a for a in land if w and w <= words(a["name"] + " " + (a["community"] or ""))]
    found = list({a["name"]: a for a in found}.values())
    exact = [a for a in found if any(words(a["name"]) == words(p) for p in name.split("/"))]
    best = exact or [a for a in found if RANK.get(a["cls"], 9) == min(
        (RANK.get(b["cls"], 9) for b in found), default=9)]
    if len(best) != 1:
        return None
    claimed.add(best[0]["name"])
    return {**best[0], "placed_by": "name part"}


def site(a: dict, hit: dict, at: tuple, pruid: str, years: tuple) -> dict:
    x, y, cell = at
    num = (lambda v: None if v is None else round(v))
    return {"id": hit["icao"] or hit["name"], "name": a["name"], "aerodrome": hit["name"],
            "city": hit["community"], "class": CLASS_CODE.get(hit["cls"], "other"),
            "enplaned": num(a["enplaned"]), "enplaned_prev": num(a["enplaned_prev"]),
            "passengers": num(a["passengers"]), "cargo_t": num(a["cargo_t"]),
            "year": years[0], "cargo_year": years[1], "x": round(x, 1), "y": round(y, 1),
            "cell": cell, "province": pruid}


def build_airports(traffic, aeros, aero_prov, pruid_of, locate) -> tuple[list, list]:
    """(airports sorted by enplaned, desc; unplaced [{name, province, reason}])."""
    hits = match(traffic, aeros, aero_prov, pruid_of)
    years = (traffic["year"], traffic["cargo_year"])
    placed, unplaced = [], []
    for a in traffic["airports"]:
        pruid = pruid_of(a["province"])
        hit = hits[(a["name"], pruid)]
        at = None if isinstance(hit, str) else locate(hit["lon"], hit["lat"])
        if at is None:
            reason = hit if isinstance(hit, str) else "its aerodrome is off Canadian land"
            unplaced.append({"name": a["name"], "province": pruid, "reason": reason,
                             "enplaned": a["enplaned"] and round(a["enplaned"])})
        else:
            placed.append(site(a, hit, at, pruid, years))
    placed.sort(key=lambda s: (s["enplaned"] is None, -(s["enplaned"] or 0), s["name"]))
    unplaced.sort(key=lambda s: (s["enplaned"] is None, -(s["enplaned"] or 0), s["name"]))
    return placed, unplaced


def pruid_lookup(provinces: list[dict]):
    by_name = {fold(p["name"]): p["pruid"] for p in provinces}
    return lambda name: by_name[fold(name)]
