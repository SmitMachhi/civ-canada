"""Seats of government: which city holds each provincial or territorial capital, from Natural
Earth's populated places (Admin-1 capitals, and Ottawa as the Admin-0 capital).

Helper module (no build()): cities.py sets each city's `seat`. A place takes the province or
territory whose 2021 boundary holds its point (never Natural Earth's own `adm1name` spelling),
then the nearest city point of that province or territory within SEAT_KM. No name is a key.
"""

from __future__ import annotations

import json
import math
from pathlib import Path

SEAT_KM = 30.0
RULE = (
    "A city is the seat of government of a province or territory when its point is the nearest "
    "city point, within {km:g} km, to that province's or territory's capital in Natural Earth's "
    "populated places (feature class 'Admin-1 capital'), among the cities of the province or "
    "territory whose 2021 boundary holds the capital's point. Ottawa, Natural Earth's 'Admin-0 "
    "capital', is the national capital.").format(km=SEAT_KM)


def inside(rings: list, lon: float, lat: float) -> bool:
    """Even-odd test of a point against all rings (holes cut out)."""
    hit = False
    for ring in rings:
        for (x0, y0), (x1, y1) in zip(ring, ring[1:] + ring[:1]):
            if (y0 > lat) != (y1 > lat) and lon < x0 + (lat - y0) * (x1 - x0) / (y1 - y0):
                hit = not hit
    return hit


def province_of(provinces: list, lon: float, lat: float) -> str:
    found = [p["pruid"] for p in provinces if inside(p["rings"], lon, lat)]
    assert len(found) == 1, f"capital at {lon}, {lat}: in {found}"
    return found[0]


def nearest_city(cities: list, proj, pruid: str, lon: float, lat: float) -> tuple[dict, float]:
    x, y = proj(lon, lat)
    best = min((c for c in cities if pruid in c["provinces"]),
               key=lambda c: math.hypot(c["x"] - x, c["y"] - y))
    return best, math.hypot(best["x"] - x, best["y"] - y)


def seats(cities: list, places: list, provinces: list, proj) -> dict:
    """city id -> the pruid whose seat it holds; asserts the national capital lands on the
    city marked `capital`. Prints each join and its distance."""
    out = {}
    for p in places:
        pruid = province_of(provinces, p["lon"], p["lat"])
        city, km = nearest_city(cities, proj, pruid, p["lon"], p["lat"])
        assert km <= SEAT_KM, f"{p['name']}: nearest city {city['name']} is {km:.0f} km away"
        print(f"    seat {p['featurecla']} {p['name']} ({pruid}) -> {city['name']}, {km:.1f} km")
        if p["featurecla"] == "Admin-0 capital":
            assert city["capital"], f"the national capital joins {city['name']}"
            continue
        assert city["id"] not in out, f"{city['name']} holds two seats"
        out[city["id"]] = pruid
    return out


def check(web_dir) -> list[tuple[str, str]]:
    """13 seats, one per province and territory, each on a city of that province or territory,
    and the national capital apart."""
    p, w = Path(web_dir) / "cities.json", Path(web_dir) / "world.json"
    cities = json.loads(p.read_text(encoding="utf-8")) if p.exists() else []
    if not any("seat" in c for c in cities):
        return [("NOTE", "cities.json: no seats of government built")]
    pruids = [x["pruid"] for x in json.loads(w.read_text(encoding="utf-8"))["provinces"]]
    held = [(c["name"], c.get("seat"), c["provinces"]) for c in cities if c.get("seat")]
    out = []
    if any("seat" not in c for c in cities):
        out.append(("FAIL", "cities.json: every city needs `seat` (a pruid or null)"))
    if sorted(s for _, s, _ in held) != sorted(pruids):
        out.append(("FAIL", f"cities.json: seats must be one per province and territory, got "
                            f"{sorted(s for _, s, _ in held)}"))
    wrong = [n for n, s, provs in held if s not in provs]
    if wrong:
        out.append(("FAIL", f"cities.json: a seat outside its city's provinces: {wrong}"))
    capital = [c["name"] for c in cities if c.get("capital")]
    if len(capital) != 1:
        out.append(("FAIL", f"cities.json: one national capital expected, got {capital}"))
    if not out:
        out.append(("PASS", f"cities.json: {len(held)} seats of government and the national "
                            f"capital {capital[0]}: {', '.join(n for n, _, _ in held)}"))
    return out
