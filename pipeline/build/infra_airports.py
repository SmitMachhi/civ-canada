"""Airports of the StatCan traffic tables, placed on CanVec aerodromes by name within one
province or territory.

Helper module (no build()): used by infrastructure.py. Every aerodrome gets the province or
territory whose 2021 boundary holds its point (else the owner of the nearest land cell); then the
source's name rule (airport_traffic.place) runs once per province, so Deer Lake NL and Deer Lake
ON never compete and an aerodrome is claimed only within its own province. An airport the rule
still cannot place is listed in `unplaced`, never drawn at a guessed spot.
"""

from __future__ import annotations

from collections import Counter

from ..core.geo import Shape, ShapeIndex
from ..sources.airport_traffic import GENERIC, NOT_AIRPORTS, exactly, words
from ..sources.airport_traffic import place as match_names
from .placement import nearest_land
from .resource_place import fold

SITE_RINGS = 2
CLASS_CODE = {"National Airports System": "nas", "Regional-Local": "regional",
              "Arctic Airport": "arctic"}
RANK = {"National Airports System": 0, "Regional-Local": 1, "Arctic Airport": 2}  # policy classes
CLASSES = {"nas": "National Airports System", "regional": "Regional or local airport",
           "arctic": "Arctic airport", "other": "Other airport"}
ZOOM = {"nas": 10, "regional": 15, "arctic": 22, "other": 36}  # drawn from this hex radius (px)
ZOOM_RULE = ("Airports are drawn from a hex radius of " + ", ".join(
    f"{px} px ({CLASSES[k].lower()})" for k, px in ZOOM.items())
    + ", so small fields appear only close in.")
RULE = ("Every airport of Statistics Canada's passenger and cargo tables (a passenger row and "
        "a cargo row whose names match once folded, in one province, are one airport), placed "
        "on a CanVec 1:1M aerodrome by name, compared after folding accents and apostrophe, "
        "dash and slash variants: each aerodrome takes the province or territory whose 2021 "
        "boundary holds it, and an airport matches only aerodromes of its own province (same "
        "words once 'airport', 'aéroport', 'regional', 'municipal' and 'aerodrome' are dropped, "
        "else all of its distinctive words in the aerodrome's name and "
        "community, and no other airport claiming it). Failing that, each part of its name split "
        "at '/' is tried the same way; among several aerodromes the one named exactly so wins, "
        "else the one of the highest CanVec policy class (National Airports System, regional, "
        "Arctic) if it is alone, and only if no other unmatched airport wants it. Airports still "
        "unmatched are listed, not drawn. A count with no published figure is null and says "
        "why: withheld (suppressed by Statistics Canada), another Statistics Canada symbol "
        "(not available, not applicable, too unreliable), or no row in that year's table, "
        "with the last year that had a published figure.")
COUNTS = ("enplaned", "enplaned_prev", "passengers", "cargo_t")  # the counts infrastructure.json
# ships; a null one has an entry in `missing` (pipeline/sources/airport_cells.py)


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
        claimed = {key(h) for h in hits.values() if isinstance(h, dict)}
        second = {geo: by_parts(geo.rsplit(", ", 1)[0], local, claimed)
                  for geo, hit in hits.items() if isinstance(hit, str)}
        wanted = Counter(key(h) for h in second.values() if h)
        for geo, hit in hits.items():
            alt = second.get(geo)
            if alt and wanted[key(alt)] == 1:
                hit = {**alt, "placed_by": "name part"}
            elif alt:
                hit = f"another unmatched airport also wants {alt['name']}"
            out[(geo.rsplit(", ", 1)[0], pruid)] = hit
    return out


def key(a: dict) -> tuple:
    return a["name"], a["lat"], a["lon"]


def by_parts(name: str, local: list[dict], claimed: set) -> dict | None:
    """Second step for an airport the source's rule left unplaced: each part of its name split
    at '/' ("Halifax/Robert L Stanfield International" -> "Halifax") whose distinctive words all
    appear in an aerodrome's name and community; among several, those whose name has exactly
    those words, else those of the highest CanVec policy class (National Airports System,
    regional, Arctic; other and small airports are not ranked against each other). The single
    one left is its candidate; match() takes it only if no other airport wants it."""
    land = [a for a in local if a["cls"] not in NOT_AIRPORTS and key(a) not in claimed]
    found = []
    for part in name.split("/"):
        w = words(part)
        found += [a for a in land if w and w <= words(a["name"] + " " + (a["community"] or ""))]
    found = list({key(a): a for a in found}.values())
    exact = exactly(found, lambda a: a["name"], name.split("/"), GENERIC)
    top = min((RANK.get(a["cls"], 9) for a in found), default=9)
    ranked = [a for a in found if top < 9 and RANK.get(a["cls"]) == top]
    best = found if len(found) == 1 else exact or ranked
    return best[0] if len(best) == 1 else None


def site(a: dict, hit: dict, at: tuple, pruid: str, years: tuple) -> dict:
    x, y, cell = at
    num = (lambda v: None if v is None else round(v))
    return {"id": hit["icao"] or hit["name"], "name": a["name"], "names": a["names"],
            "aerodrome": hit["name"],
            "city": hit["community"], "class": CLASS_CODE.get(hit["cls"], "other"),
            "enplaned": num(a["enplaned"]), "enplaned_prev": num(a["enplaned_prev"]),
            "passengers": num(a["passengers"]), "cargo_t": num(a["cargo_t"]),
            "missing": {k: v for k, v in a["missing"].items() if k in COUNTS},
            "year": years[0], "cargo_year": years[1], "x": round(x, 1), "y": round(y, 1),
            "cell": cell, "province": pruid, "placed_by": hit["placed_by"]}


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
            unplaced.append({"name": a["name"], "names": a["names"], "province": pruid,
                             "reason": reason,
                             "enplaned": None if a["enplaned"] is None else round(a["enplaned"]),
                             "missing": {k: v for k, v in a["missing"].items()
                                         if k == "enplaned"}})
        else:
            placed.append(site(a, hit, at, pruid, years))
    placed.sort(key=lambda s: (s["enplaned"] is None, -(s["enplaned"] or 0), s["name"]))
    unplaced.sort(key=lambda s: (s["enplaned"] is None, -(s["enplaned"] or 0), s["name"]))
    return placed, unplaced


def pruid_lookup(provinces: list[dict]):
    by_name = {fold(p["name"]): p["pruid"] for p in provinces}
    return lambda name: by_name[fold(name)]
