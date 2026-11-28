"""wonders.json against docs/DATA_CONTRACTS.md, with counts by rule and by province.

Helper module (no build()): wonders.py exposes check_wonders as its check(web_dir).
"""

from __future__ import annotations

from collections import Counter

from ..checks.report import is_int, is_num
from .resource_check import load
from .wonder_unmatched import clusters, total

KEYS = {"version", "vintage", "sources", "rules", "wonders", "unplaced", "not_reported",
        "unmatched", "unmatched_places", "name_joins"}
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


def join_errors(joins) -> list[str]:
    out = []
    if not isinstance(joins, list):
        return ["must be a list"]
    for j in joins:
        if not isinstance(j, dict) or not isinstance(j.get("council"), str) \
                or not isinstance(j.get("name"), str):
            out.append("items need council and name")
            continue
        js = j.get("joins")
        if not isinstance(js, list) or not js:
            out.append("items need a non-empty joins list")
            continue
        for b in js:
            if not isinstance(b, dict) or not isinstance(b.get("council"), str) \
                    or not isinstance(b.get("name"), str):
                out.append("joins need council and name")
    return out


def join_note(joins) -> tuple[str, str]:
    parts = []
    for j in joins:
        for b in j["joins"]:
            parts.append(f"{j['council']} \"{j['name']}\" = "
                         f"{b['council']} \"{b['name']}\"")
    msg = f"wonders.json: {len(joins)} names joined by a council's own bracket"
    if parts:
        msg += ": " + "; ".join(parts)
    return "NOTE", msg


def line_for_unmatched(items, unplaced, count) -> float:
    """The #count line, 0 unless the placed and unplaced rows fill the rule's count."""
    rows = [it["metrics"]["awards_cad"] for it in items
            if it["rule"] == "research_university"]
    rows += [u["awards_cad"] for u in unplaced if u["rule"] == "research_university"]
    return min(rows) if len(rows) == count else 0


def unmatched_lines(unmatched, line, count) -> list[tuple[str, str]]:
    """FAIL for a group of unmatched recipients that may be one institution (wonder_unmatched)
    and together reach the #count line; NOTE the nearest groups and those set aside by type."""
    pool = [u for u in unmatched if u["postsecondary"] is not False]
    groups = sorted(clusters(pool), key=lambda g: -sum(map(total, g)))
    out = []
    for g in groups:
        names = " + ".join(f"\"{u['name']}\"" for u in g)
        if sum(map(total, g)) >= line:
            out.append(("FAIL", f"wonders.json: unmatched {names} (${sum(map(total, g)):,}) "
                                f"would rank inside the top {count}: one institution under "
                                "several names?"))
    near = "; ".join(f"{' + '.join(u['name'] for u in g)} ${sum(map(total, g)):,} "
                     f"(${line - sum(map(total, g)):,} short)" for g in groups[:5])
    set_aside = [u for u in unmatched if u["postsecondary"] is False]
    aside = Counter(u["type"] for u in set_aside)
    top = max(set_aside, key=total, default=None)
    biggest = (f" (largest {top['name']} ${total(top):,}, a {top['type']}, "
               f"${line - total(top):,} short)" if top else "")
    out.append(("NOTE", f"wonders.json: nearest unmatched recipients to the #{count} line "
                        f"(${line:,}): {near or 'none'}; set aside by CIHR type: "
                        f"{dict(sorted(aside.items()))}{biggest}"))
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
    out += [("FAIL", f"wonders.json: name_joins {e}") for e in join_errors(doc["name_joins"])]
    if out:
        return out
    rule = rules["research_university"]["count"]
    line = line_for_unmatched(items, doc["unplaced"], rule)
    found = unmatched_lines(doc["unmatched"], line, rule)
    out += [x for x in found if x[0] == "FAIL"]
    per = Counter(it["rule"] for it in items)
    provs = Counter(it["province"] for it in items)
    out.append(("PASS", f"wonders.json: {len(items)} wonders {dict(per)}; "
                        f"{len(doc['unplaced'])} unplaced, "
                        f"{len(doc['not_reported'])} not reported, "
                        f"{len(doc['unmatched'])} unmatched recipients"))
    out.append(("NOTE", f"wonders.json: by province {dict(sorted(provs.items()))}"))
    out.append(join_note(doc["name_joins"]))
    out += [x for x in found if x[0] == "NOTE"]
    out.append(("NOTE", f"wonders.json: {len(doc['unmatched_places'])} attendance rows match no "
                        f"Parks Canada outline or property point: "
                        f"{'; '.join(doc['unmatched_places'])}"))
    return out
