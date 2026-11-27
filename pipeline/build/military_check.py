"""military.json against docs/DATA_CONTRACTS.md, with counts by tier and by province.

Helper module (no build()): military.py exposes check_military as its check(web_dir).
"""

from __future__ import annotations

from collections import Counter

from ..checks.report import is_int, is_num
from .military_rules import LARGE_KM2, RULES, TIERS, ZOOM
from .military_sites import tier
from .resource_check import load

KEYS = {"version", "vintage", "sources", "rules", "zoom", "caveats", "installations", "unplaced",
        "provinces", "national", "divisions", "cities"}
ITEM_KEYS = {"id", "name", "tier", "area_km2", "large", "parcels", "csd", "x", "y", "cell",
             "province", "division", "cma"}
PROV_KEYS = {"serving", "persons_17plus", "serving_share", "veterans", "veterans_share",
             "civilians", "value_added_cad", "value_added_share", "properties", "area_km2"}
CITY_KEYS = {"serving", "persons_17plus", "serving_share", "veterans", "veterans_share",
             "properties", "property_count"}


def null_or(v, test) -> bool:
    return v is None or test(v)


def item_error(it, world: dict, city_ids: set) -> str | None:
    if not isinstance(it, dict) or set(it) != ITEM_KEYS:
        return "keys"
    cell, owner = it["cell"], world["owner"]
    if not (is_int(cell) and 0 <= cell < len(owner)) or owner[cell] < 0:
        return "cell must be Canadian land"
    if it["tier"] != tier(it["area_km2"]):
        return "tier does not follow the area rule"
    if it["large"] != (it["area_km2"] is not None and it["area_km2"] >= LARGE_KM2):
        return "large does not follow the area rule"
    if it["province"] not in world["pruids"] or not it["division"].startswith(it["province"]):
        return "province or division"
    if it["cma"] is not None and it["cma"] not in city_ids:
        return "cma"
    if not (is_num(it["x"]) and is_num(it["y"]) and it["name"] and it["id"]):
        return "x, y, name or id"
    return None


def row_error(row, keys: set) -> bool:
    return not (isinstance(row, dict) and set(row) == keys
                and all(null_or(row[k], is_num) and (row[k] is None or row[k] >= 0) for k in
                        ("serving", "persons_17plus", "serving_share", "veterans",
                         "veterans_share"))
                and null_or(row["serving_share"], lambda v: v <= 1)
                and null_or(row["veterans_share"], lambda v: v <= 1))


def people_errors(doc: dict, world: dict, city_ids: set) -> list[str]:
    out = []
    provs = doc["provinces"]
    if list(provs) != world["pruid_list"]:
        out.append("provinces must hold all 13 pruids in world order")
    bad = [p for p, r in provs.items() if row_error(r, PROV_KEYS)
           or not null_or(r["civilians"], is_int) or not null_or(r["value_added_cad"], is_num)]
    if bad:
        out.append(f"province rows malformed: {bad}")
    if set(doc["cities"]) != city_ids:
        out.append("cities must have a row (or null) for every cities.json id")
    bad = [c for c, r in doc["cities"].items() if r is not None and row_error(r, CITY_KEYS)]
    if bad:
        out.append(f"city rows malformed: {bad[:5]}")
    return out


def division_errors(doc: dict) -> list[str]:
    """One defence-employment row per division holding a property, its count matching."""
    count = Counter(it["division"] for it in doc["installations"])
    divs, out = doc["divisions"], []
    if set(divs) != set(count):
        out.append("divisions must have a row for exactly the divisions holding a property")
    bad = [d for d, r in divs.items() if not isinstance(r, dict)
           or set(r) != {"defence_employed", "properties"} or r["properties"] != count.get(d)
           or not null_or(r["defence_employed"], lambda v: is_int(v) and v >= 0)]
    if bad:
        out.append(f"division rows malformed: {bad[:5]}")
    nat = doc["national"].get("defence_employed")
    known = sum(r["defence_employed"] or 0 for r in divs.values() if isinstance(r, dict))
    if not (is_int(nat) and known <= nat):
        out.append("national defence_employed must be a count at least the divisions' sum")
    return out


def check_military(web_dir) -> list[tuple[str, str]]:
    doc = load(web_dir, "military.json")
    if doc is None:
        return [("NOTE", "military.json not built")]
    if not isinstance(doc, dict) or set(doc) != KEYS:
        return [("FAIL", f"military.json: keys must be {sorted(KEYS)}")]
    world = load(web_dir, "world.json") or {"owner": [], "provinces": []}
    world["pruid_list"] = [p["pruid"] for p in world["provinces"]]
    world["pruids"] = set(world["pruid_list"])
    city_ids = {c["id"] for c in load(web_dir, "cities.json") or []}
    items = doc["installations"]
    bad = Counter(e for e in (item_error(it, world, city_ids) for it in items) if e)
    out = [("FAIL", f"military.json: {n} installations: {e}") for e, n in bad.items()]
    out += [("FAIL", f"military.json: {e}") for e in people_errors(doc, world, city_ids)]
    out += [("FAIL", f"military.json: {e}") for e in division_errors(doc)]
    if set(doc["rules"]) != set(RULES) or not all(doc["rules"].values()) or doc["zoom"] != ZOOM:
        out.append(("FAIL", f"military.json: rules must state {sorted(RULES)} and zoom {ZOOM}"))
    if len({it["id"] for it in items} | {u["id"] for u in doc["unplaced"]}) \
            != len(items) + len(doc["unplaced"]):
        out.append(("FAIL", "military.json: property ids must be unique"))
    if out:
        return out
    tiers = Counter(it["tier"] for it in items)
    provs = Counter(it["province"] for it in items)
    return [("PASS", f"military.json: {len(items)} Defence properties placed "
                     f"({', '.join(f'{t} {tiers[t]}' for t in TIERS)}), "
                     f"{sum(it['large'] for it in items)} large, {len(doc['unplaced'])} unplaced"),
            ("NOTE", f"military.json: {len(doc['divisions'])} divisions hold a property; defence "
                     f"services employ {doc['national']['defence_employed']:,} in Canada"),
            ("NOTE", f"military.json: placed by province {dict(sorted(provs.items()))}; "
                     f"{sum(1 for r in doc['cities'].values() if r is None)} cities without a "
                     "census row")]
