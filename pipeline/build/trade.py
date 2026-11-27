"""Trade routes: the largest freight flows between Canadian Freight Analysis Framework zones, as
caravan arcs between cities.

CFAF (Statistics Canada, 2017, the last year published) gives freight by air, rail and for-hire
truck between 25 domestic zones: 12 CMAs, NL, PE, NB and the three territories as whole zones,
and the rest of seven provinces. A route joins two drawable zones (trade_zones.py); flows that
touch a rest-of-province zone, or join anchors too close to read as an arc, are listed instead.
CFAF records where freight starts and ends, not its route, so an arc is a drawing aid.
"""

from __future__ import annotations

import json
import math

from ..core.paths import WEB_DATA
from ..core.store import load_interim, load_interim_payload, write_web
from .resource_place import fold
from .trade_check import check_trade
from .trade_flows import MODES, aggregate, route_fields
from .trade_zones import WHY_NOT_DRAWN, build_zones

REQUIRES = ["statcan_boundaries", "cfaf", "cities.json"]
PRODUCES = ["trade.json"]

TOP_N, LISTED, PARTNERS = 30, 12, 5
MIN_KM = 150  # anchors closer than ~3.5 hex steps make an arc hidden under the city banners
RULE = (f"The {TOP_N} largest freight flows by value in 2017 among drawable pairs: two CFAF zones "
        "that are each a CMA (drawn at its city) or a whole province or territory (drawn at its "
        f"most populous city), with anchors at least {MIN_KM} km apart. Both directions are "
        "summed; air, rail and for-hire truck only. " + WHY_NOT_DRAWN + " Flows touching one, "
        "and pairs closer than the cut, are listed, not drawn.")
PATH_NOTE = ("CFAF gives a shipment's start and end zones, not its route: the arc between the two "
             "cities is a drawing aid, not the way the goods travel.")
SCOPE = ("Statistics Canada's Canadian Freight Analysis Framework, 2017: air, rail and for-hire "
         "truck only (no marine, pipeline or own-account trucking). Most air cells are "
         "suppressed, so air is understated and sums with suppressed cells are lower bounds.")


def candidates(pairs: dict, zones: dict) -> tuple[list, list]:
    """(drawable [(value, dist, a, b)], listed [(value, a, b, reason)]) by value, desc."""
    drawn, listed = [], []
    for (a, b), acc in pairs.items():
        value = acc["value"]
        if a not in zones or b not in zones or value is None:
            continue
        za, zb = zones[a]["anchor"], zones[b]["anchor"]
        if za is None or zb is None:
            listed.append((value, a, b, "a rest-of-province zone has no single point"))
            continue
        dist = math.dist((za["x"], za["y"]), (zb["x"], zb["y"]))
        if dist < MIN_KM:
            listed.append((value, a, b, f"anchors {dist:.0f} km apart, under {MIN_KM} km"))
        else:
            drawn.append((value, dist, a, b))
    drawn.sort(key=lambda t: (-t[0], t[2], t[3]))
    listed.sort(key=lambda t: (-t[0], t[1], t[2]))
    return drawn, listed


def add_partners(zones: dict, pairs: dict, totals: dict) -> None:
    for zid, z in zones.items():
        ps = [[str(b if a == zid else a), round(acc["value"] / 1e6, 1),
               route_fields(acc)["top_mode"]]
              for (a, b), acc in pairs.items()
              if zid in (a, b) and a in zones and b in zones and acc["value"]]
        z["partners"] = sorted(ps, key=lambda p: (-p[1], p[0]))[:PARTNERS]
        foreign = [k for k in {o for _, o in totals} if k != "within" and k not in zones]
        z["totals_mcad"] = {"within": round(totals[(zid, "within")] / 1e6, 1),
                            "other_zones": round(sum(v for (o, d), v in totals.items()
                                                     if o == zid and d in zones) / 1e6, 1),
                            "foreign": round(sum(totals[(zid, f)] for f in foreign) / 1e6, 1)}


def build() -> None:
    payload = load_interim_payload("cfaf")
    cfaf = payload["data"]
    year = max(cfaf["years"])
    cities = json.loads((WEB_DATA / "cities.json").read_text(encoding="utf-8"))
    provinces = load_interim("statcan_boundaries")["provinces"]
    pruid_of = {fold(p["name"]): p["pruid"] for p in provinces}
    zones = build_zones(cfaf, cities, pruid_of)
    pairs, totals = aggregate(cfaf, year)
    drawn, listed = candidates(pairs, zones)
    routes = [{"a": str(a), "b": str(b), "rank": k, **route_fields(pairs[(a, b)]),
               "dist_km": round(dist)} for k, (_, dist, a, b) in enumerate(drawn[:TOP_N], 1)]
    listed = [{"a": str(a), "b": str(b), **route_fields(pairs[(a, b)]), "reason": why}
              for _, a, b, why in listed[:LISTED]]
    add_partners(zones, pairs, totals)
    write_web("trade.json", {
        "version": 1, "vintage": f"Canadian Freight Analysis Framework, {year}", "year": year,
        "sources": ["cfaf"], "rule": RULE, "path_note": PATH_NOTE, "scope": SCOPE,
        "units": {"value_mcad": "million current Canadian dollars", "tonnes_k": "thousand tonnes",
                  "tkm_m": "million tonne-kilometres"},
        "modes": MODES,
        "commodities": {str(k): c["name"] for k, c in enumerate(cfaf["commodities"])},
        "zones": sorted(zones.values(), key=lambda z: int(z["id"])),
        "routes": routes, "listed": listed})
    top = routes[0]
    print(f"    {len(zones)} zones, {len(drawn)} drawable pairs, {len(routes)} routes; top "
          f"{zones[int(top['a'])]['short']} - {zones[int(top['b'])]['short']} "
          f"{top['value_mcad'] / 1e3:.1f} B$; largest listed "
          f"{listed[0]['value_mcad'] / 1e3:.1f} B$")


def check(web_dir) -> list[tuple[str, str]]:
    return check_trade(web_dir)
