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
from .trade_flows import MODES, aggregate, national_domestic, plus, route_fields, scaled
from .trade_zones import WHY_NOT_DRAWN, build_zones

REQUIRES = ["statcan_boundaries", "cfaf", "cities.json"]
PRODUCES = ["trade.json"]

TOP_N, LISTED, PARTNERS = 30, 12, 5
MIN_KM = 150  # anchors closer than ~3.5 hex steps make an arc hidden under the city banners
RULE = (f"The {TOP_N} largest freight flows in 2017 among drawable pairs, by the value of their "
        "published cells: two CFAF zones that are each a CMA (drawn at its city) or a whole "
        "province or territory (drawn at its most populous city), with anchors at least "
        f"{MIN_KM} km apart. Both directions are summed; air, rail and for-hire truck only. "
        + WHY_NOT_DRAWN + " Flows touching one, and pairs closer than the cut, are listed, not "
        "drawn. Where Statistics Canada suppresses a cell (mostly air), the flow's total, "
        "weight, tonne-km and mode shares are withheld, its rank uses the published cells only, "
        "and its largest mode and commodity group are those of the published cells.")
PATH_NOTE = ("CFAF gives a shipment's start and end zones, not its route: the arc between the two "
             "cities is a drawing aid, not the way the goods travel.")
SCOPE = ("Statistics Canada's Canadian Freight Analysis Framework, 2017: air, rail and for-hire "
         "truck only (no marine, pipeline or own-account trucking). Most air cells are "
         "suppressed: a total that would include a suppressed cell is withheld, never a partial "
         "sum.")


def candidates(pairs: dict, zones: dict) -> tuple[list, list]:
    """(drawable [(value, dist, a, b)], listed [(value, a, b, reason)]) by value, desc."""
    drawn, listed = [], []
    for (a, b), acc in pairs.items():
        value = acc["published"]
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


def total(values) -> float | None:
    """Million CAD of a sum, or null when any part is withheld."""
    out = 0.0
    for v in values:
        out = plus(out, v)
    return scaled(out, 1e6)


def add_partners(zones: dict, pairs: dict, totals: dict) -> None:
    """Each zone's PARTNERS largest domestic partners by published value ([zone, value_mcad or
    null when a cell is suppressed, top mode]) and its totals (null when one includes a
    suppressed cell)."""
    foreign = [k for k in {o for _, o in totals} if k != "within" and k not in zones]
    for zid, z in zones.items():
        ps = [(-acc["published"], str(b if a == zid else a), route_fields(acc))
              for (a, b), acc in pairs.items()
              if zid in (a, b) and a in zones and b in zones and acc["published"]]
        z["partners"] = [[other, f["value_mcad"], f["top_mode"]]
                         for _, other, f in sorted(ps, key=lambda p: p[:2])[:PARTNERS]]
        z["totals_mcad"] = {
            "within": total([totals.get((zid, "within"), 0.0)]),
            "other_zones": total(v for (o, d), v in totals.items() if o == zid and d in zones),
            "foreign": total(totals.get((zid, f), 0.0) for f in foreign)}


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
    national = {"domestic": national_domestic(cfaf, year, zones)}
    write_web("trade.json", {
        "version": 1, "vintage": f"Canadian Freight Analysis Framework, {year}", "year": year,
        "sources": ["cfaf"], "rule": RULE, "path_note": PATH_NOTE, "scope": SCOPE,
        "units": {"value_mcad": "million current Canadian dollars", "tonnes_k": "thousand tonnes",
                  "tkm_m": "million tonne-kilometres"},
        "national_mcad": national,
        "modes": MODES,
        "commodities": {str(k): c["name"] for k, c in enumerate(cfaf["commodities"])},
        "zones": sorted(zones.values(), key=lambda z: int(z["id"])),
        "routes": routes, "listed": listed})
    top = routes[0]
    print(f"    {len(zones)} zones, {len(drawn)} drawable pairs, {len(routes)} routes; top "
          f"{zones[int(top['a'])]['short']} - {zones[int(top['b'])]['short']} "
          f"{top['published_mcad'] / 1e3:.1f} B$ published; largest listed "
          f"{listed[0]['published_mcad'] / 1e3:.1f} B$; "
          f"{sum(r['value_mcad'] is None for r in routes)} routes with a withheld total")
    dom = national["domestic"]
    print(f"    national domestic: {dom['published_mcad']:,.1f} M$ published, "
          f"{dom['suppressed']} suppressed cells, value {dom['value_mcad']}")


def check(web_dir) -> list[tuple[str, str]]:
    return check_trade(web_dir)
