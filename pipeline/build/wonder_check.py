"""wonders.json against docs/DATA_CONTRACTS.md, with counts by rule and by province.

Helper module (no build()): wonders.py exposes check_wonders as its check(web_dir).
"""

from __future__ import annotations

from collections import Counter

from ..checks.report import is_int, is_num
from .resource_check import load

KEYS = {"version", "vintage", "sources", "rules", "wonders", "unplaced", "not_reported",
        "unmatched", "unmatched_places"}
ITEM_KEYS = {"id", "name", "short", "kind", "rule", "rank", "metrics", "x", "y", "cell", "cells",
             "province", "division", "cma", "placed_by", "point_name"}
VALUE = {"national_park": "visits", "landmark": "visits", "research_university": "awards_cad"}


def item_error(it, rules: dict, world: dict, city_ids: set) -> str | None:
    if not isinstance(it, dict) or set(it) != ITEM_KEYS:
        return "keys"
    rule = rules.get(it["rule"])
    if rule is None or it["kind"] not in rule["kinds"]:
        return "rule or kind"
    owner = world["owner"]
    land = [it["cell"], *(it["cells"] or [])]
    if not all(is_int(c) and 0 <= c < len(owner) and owner[c] >= 0 for c in land):
        return "cells must be Canadian land"
    if it["cells"] is not None and it["rule"] != "national_park":
        return "only national parks carry protected land"
    if it["province"] not in world["pruids"] or not it["division"].startswith(it["province"]):
        return "province or division"
    if world["provinces"][owner[it["cell"]]]["pruid"] != it["province"]:
        return "cell must be in the wonder's stated province"
    if it["cma"] is not None and it["cma"] not in city_ids:
        return "cma"
    v = it["metrics"].get(VALUE[it["rule"]]) if isinstance(it["metrics"], dict) else None
    if not (is_num(v) and v > 0 and is_num(it["x"]) and is_num(it["y"]) and it["name"]):
        return "metric, x, y or name"
    return None


def order_errors(items: list[dict], rules: dict) -> list[str]:
    out = []
    for rid in VALUE:
        mine = [it for it in items if it["rule"] == rid]
        ranks = [it["rank"] for it in mine]
        values = [it["metrics"][VALUE[rid]] for it in mine]
        if ranks != sorted(ranks) or len(set(ranks)) != len(ranks) or \
                values != sorted(values, reverse=True):
            out.append(f"{rid}: ranks must rise as {VALUE[rid]} falls")
        if len(mine) > rules[rid]["count"]:
            out.append(f"{rid}: more than {rules[rid]['count']} wonders")
    return out


def check_wonders(web_dir) -> list[tuple[str, str]]:
    doc = load(web_dir, "wonders.json")
    if doc is None:
        return [("NOTE", "wonders.json not built")]
    if not isinstance(doc, dict) or set(doc) != KEYS:
        return [("FAIL", f"wonders.json: keys must be {sorted(KEYS)}")]
    world = load(web_dir, "world.json") or {"owner": [], "provinces": []}
    world["pruids"] = {p["pruid"] for p in world["provinces"]}
    city_ids = {c["id"] for c in load(web_dir, "cities.json") or []}
    rules = {r["id"]: r for r in doc["rules"]}
    if not set(VALUE) <= set(rules) or not all(r["text"] for r in doc["rules"]):
        return [("FAIL", "wonders.json: every rule needs its text")]
    items = doc["wonders"]
    bad = Counter(e for e in (item_error(it, rules, world, city_ids) for it in items) if e)
    out = [("FAIL", f"wonders.json: {n} wonders: {e}") for e, n in bad.items()]
    if not out:
        out += [("FAIL", f"wonders.json: {e}") for e in order_errors(items, rules)]
    if len({it["id"] for it in items}) != len(items):
        out.append(("FAIL", "wonders.json: ids must be unique"))
    if out:
        return out
    per = Counter(it["rule"] for it in items)
    provs = Counter(it["province"] for it in items)
    return [("PASS", f"wonders.json: {len(items)} wonders {dict(per)}; "
                     f"{len(doc['unplaced'])} unplaced, {len(doc['not_reported'])} not reported, "
                     f"{len(doc['unmatched'])} unmatched recipients"),
            ("NOTE", f"wonders.json: by province {dict(sorted(provs.items()))}"),
            ("NOTE", f"wonders.json: {len(doc['unmatched_places'])} attendance rows match no "
                     f"Parks Canada outline or property point: "
                     f"{'; '.join(doc['unmatched_places'])}")]
