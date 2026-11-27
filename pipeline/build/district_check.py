"""districts.json against docs/DATA_CONTRACTS.md, with counts of districts, badges and
encampments.

Helper module (no build()): districts.py exposes check_districts as its check(web_dir).
"""

from __future__ import annotations

from collections import Counter

from ..checks.report import is_int, is_num
from .district_catalog import CAMP_TIERS, FORTRESS_SHARE, IDS, MAX_PER_CITY, rule
from .resource_check import load

KEYS = {"version", "vintage", "year", "sources", "rule", "catalog", "industries", "national",
        "cities", "divisions", "encampments"}
ROW_KEYS = {"emp", "top", "districts", "badge"}
DIST_KEYS = {"id", "lq", "emp", "share", "sub", "sub_lq", "sub_emp", "via", "strength"}
CAMP_KEYS = {"tier", "serving", "serving_share", "properties", "property_count"}


def city_error(row, industries: dict) -> str | None:
    if not isinstance(row, dict) or set(row) != ROW_KEYS or not (is_int(row["emp"])
                                                                 and row["emp"] > 0):
        return "keys or emp"
    dl = row["districts"]
    if len(dl) > MAX_PER_CITY or any(set(d) != DIST_KEYS or d["id"] not in IDS
                                     or d["via"] not in ("broad", "specialty")
                                     or not (is_int(d["emp"]) and d["emp"] > 0) for d in dl):
        return "districts"
    if [d["strength"] for d in dl] != sorted((d["strength"] for d in dl), reverse=True):
        return "districts not strongest first"
    if any(t["naics"] not in industries for t in row["top"]):
        return "top industry not in industries"
    b = row["badge"]
    if (b is None) != (not dl) or (b and b["district"] not in {d["id"] for d in dl}):
        return "badge must name one of its districts, and only be null without districts"
    return None


def camp_error(camp, mil_cities: dict, cid: str) -> bool:
    if set(camp) != CAMP_KEYS or camp["tier"] not in ("garrison", "fortress"):
        return True
    m = mil_cities.get(cid) or {}
    return (camp["serving"] != m.get("serving") or not is_num(camp["serving_share"])
            or (camp["tier"] == "fortress") != (camp["serving_share"] >= FORTRESS_SHARE)
            or camp["property_count"] < 1)


def errors(doc, cities: list, world: dict, mil: dict) -> list[str]:
    out = []
    if [d["id"] for d in doc["catalog"]] != IDS or doc["rule"] != rule():
        out.append(f"catalog ids must be {IDS} and rule the stored rule")
    if set(doc["cities"]) != {c["id"] for c in cities}:
        out.append("cities must have a row (or null) for every cities.json id")
    fill = {c["id"] for c in cities if len(c["id"]) == 7}
    nulls = {cid for cid, r in doc["cities"].items() if r is None}
    if nulls - fill:
        out.append(f"only a fill city may be null: {sorted(nulls - fill)}")
    bad = Counter(e for r in doc["cities"].values() if r
                  for e in [city_error(r, doc["industries"])] if e)
    out += [f"{n} cities: {e}" for e, n in bad.items()]
    if list(doc["divisions"]) != [d["cduid"] for d in world.get("divisions", [])]:
        out.append("divisions must hold every world.json cduid in order")
    if any(d[0] not in IDS for r in doc["divisions"].values() for d in r["districts"]):
        out.append("unknown district id in divisions")
    bad = [c for c, camp in doc["encampments"].items()
           if camp_error(camp, mil.get("cities", {}), c)]
    if bad:
        out.append(f"encampments do not follow the rule: {bad[:5]}")
    return out


def check_districts(web_dir) -> list[tuple[str, str]]:
    doc = load(web_dir, "districts.json")
    if doc is None:
        return [("NOTE", "districts.json not built")]
    if not isinstance(doc, dict) or set(doc) != KEYS:
        return [("FAIL", f"districts.json: keys must be {sorted(KEYS)}")]
    cities = load(web_dir, "cities.json") or []
    world = load(web_dir, "world.json") or {}
    mil = load(web_dir, "military.json") or {}
    out = [("FAIL", f"districts.json: {e}") for e in errors(doc, cities, world, mil)]
    if out:
        return out
    rows = [r for r in doc["cities"].values() if r]
    per = Counter(d["id"] for r in rows for d in r["districts"])
    badges = Counter(r["badge"]["label"] for r in rows if r["badge"])
    tiers = Counter(c["tier"] for c in doc["encampments"].values())
    return [("PASS", f"districts.json: {len(rows)} of {len(doc['cities'])} cities with industry "
                     f"counts, {sum(badges.values())} with a city type, {len(doc['divisions'])} "
                     f"divisions, {len(doc['encampments'])} encampments {dict(tiers)}"),
            ("NOTE", "districts.json: cities per district: "
                     + ", ".join(f"{k} {per[k]}" for k in IDS)),
            ("NOTE", f"districts.json: city types {dict(badges.most_common())}; Encampment needs "
                     f"a property of tier {' or '.join(CAMP_TIERS)}")]
