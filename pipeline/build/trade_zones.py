"""CFAF zones and where each is drawn: a CMA at its city, a whole province or territory at its
most populous city, a rest-of-province zone nowhere.

Helper module (no build()): used by trade.py.
"""

from __future__ import annotations

from .resource_place import fold

KINDS = {"cma": "cma", "province": "province", "rest_of_province": "rest_of_province"}
WHY_NOT_DRAWN = ("A rest-of-province zone is a whole province with its largest metros cut out, "
                 "so no single point stands for it.")


def short(z: dict) -> str:
    return z["name"].split(", ")[0]


def anchor(city: dict) -> dict:
    return {"cell": city["cell"], "x": city["x"], "y": city["y"], "city": city["id"]}


def build_zones(cfaf: dict, cities: list[dict], pruid_of: dict) -> dict[int, dict]:
    """Domestic zones by CFAF member id, each with its province, city and anchor (or null)."""
    by_id = {c["id"]: c for c in cities}
    biggest: dict[str, dict] = {}
    for c in sorted(cities, key=lambda c: -c["population"]):
        biggest.setdefault(c["provinces"][0], c)
    zones = {}
    for z in cfaf["zones"]:
        if z["kind"] == "foreign":
            continue
        pruid = pruid_of[fold(z["province"])]
        city = None
        if z["kind"] == "cma":
            city = by_id[z["code"]]
        elif z["kind"] == "province":
            assert z["code"] == pruid, z
            city = biggest[pruid]
        zones[z["id"]] = {"id": str(z["id"]), "name": z["name"], "short": short(z),
                          "kind": KINDS[z["kind"]], "province": pruid,
                          "city": city["id"] if city else None,
                          "anchor": anchor(city) if city else None}
    return zones
