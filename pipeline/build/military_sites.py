"""Defence properties of the Directory of Federal Real Property as military.json installations.

Helper module (no build()): used by military.py. Rules: military_rules.RULES.
"""

from __future__ import annotations

from .military_rules import BASE_KM2, LARGE_KM2, MAJOR_KM2, TIERS


def tier(area_km2: float | None) -> str:
    """The size tier of a property's land area (an unknown area is a site)."""
    if area_km2 is not None and area_km2 >= MAJOR_KM2:
        return "major"
    if area_km2 is not None and area_km2 >= BASE_KM2:
        return "base"
    return "site"


def city_of_csd(cities: list[dict]) -> dict[str, str]:
    """csduid -> id of the most populous city whose csds hold it."""
    out: dict[str, str] = {}
    for c in sorted(cities, key=lambda c: -c["population"]):
        for csd in c["csds"]:
            out.setdefault(csd, c["id"])
    return out


def locate(p: dict, place, names: dict) -> tuple[float, float, int] | str:
    """(x, y, cell) on Canadian land, or the reason the property cannot be drawn."""
    if p["lat"] is None or p["lon"] is None:
        return "no point in the directory"
    x, y = place.proj(p["lon"], p["lat"])
    if place.grid.cell_at(x, y) < 0:
        return "its point is beyond the map's edge"
    x, y, cell = place(p["lon"], p["lat"], names[p["pruid"]])
    if cell < 0 or place.owner[cell] < 0:
        return "no land hex within 3 rings"
    return x, y, cell


def area(p: dict) -> float | None:
    return None if p["land_ha"] is None else round(p["land_ha"] / 100, 2)


def installations(defence: list[dict], place, names: dict, csd_names: dict, city_of: dict):
    """(installations sorted major -> site then by area, unplaced list). `names` is pruid ->
    province name, `csd_names` csduid -> name, `city_of` csduid -> city id."""
    items, unplaced = [], []
    for p in defence:
        km2 = area(p)
        where = locate(p, place, names)
        if isinstance(where, str):
            unplaced.append({"id": p["id"], "name": p["name"].strip(), "province": p["pruid"],
                             "area_km2": km2, "reason": where})
            continue
        x, y, cell = where
        csd = p["csduid"]
        items.append({"id": p["id"], "name": " ".join(p["name"].split()), "tier": tier(km2),
                      "area_km2": km2, "large": km2 is not None and km2 >= LARGE_KM2,
                      "parcels": p["parcels"], "csd": csd_names.get(csd),
                      "x": x, "y": y, "cell": cell, "province": p["pruid"],
                      "division": csd[:4], "cma": city_of.get(csd)})
    items.sort(key=lambda it: (TIERS.index(it["tier"]), -(it["area_km2"] or 0), it["id"]))
    unplaced.sort(key=lambda it: (-(it["area_km2"] or 0), it["id"]))
    return items, unplaced
