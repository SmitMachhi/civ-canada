"""resources.json against docs/DATA_CONTRACTS.md, with a short data-quality summary.

Helper module (no build()): resources.py exposes check_resources as its check(web_dir).
"""

from __future__ import annotations

import json
from collections import Counter
from pathlib import Path

from ..checks.report import COLOR, is_int, is_num
from .resource_place import summarize

KEYS = ["version", "vintage", "sources", "rules", "inputs", "types", "items", "summary"]
TYPE_KEYS = {"id", "name", "category", "emoji", "icon", "color", "unit", "description", "source"}
ITEM_KEYS = {"type", "name", "x", "y", "cell", "value", "detail", "province", "cma", "vintage"}
CATEGORIES = {"energy", "mineral"}
RULE_KEYS = {"plants", "wind", "solar", "mines", "fields", "placement"}
MINE_TYPES = {"uranium", "diamonds", "precious_metals", "base_metals", "iron", "other_metals",
              "coal_mine", "industrial_minerals", "oil_sands_mine"}
FIELD_TYPES = {"bitumen_field", "oil_field", "oil_gas_field", "gas_field"}


def type_errors(types) -> list[str]:
    out = []
    for t in types:
        if not isinstance(t, dict) or set(t) != TYPE_KEYS:
            out.append(f"type {t!r:.80}: keys must be {sorted(TYPE_KEYS)}")
        elif t["category"] not in CATEGORIES or not COLOR.match(t["color"]) \
                or t["unit"] not in ("MW", None) or not t["description"]:
            out.append(f"type {t['id']}: category, #hex color, unit MW|null and description")
    ids = [t.get("id") for t in types if isinstance(t, dict)]
    if len(set(ids)) != len(ids):
        out.append("duplicate type ids")
    return out


def item_error(it, types: dict, world: dict, city_ids: set) -> str | None:
    if not isinstance(it, dict) or set(it) != ITEM_KEYS:
        return "keys"
    t = types.get(it["type"])
    cell, owner = it["cell"], world["owner"]
    if t is None:
        return "unknown type"
    if not (is_int(cell) and 0 <= cell < len(owner)) or owner[cell] == -2:
        return "cell"
    if owner[cell] < 0 and it["type"] not in FIELD_TYPES:
        return "water cell for a site that is not an oil or gas field"
    ok_value = is_num(it["value"]) and it["value"] > 0 if t["unit"] else it["value"] is None
    if not ok_value:
        return "value must be a positive number for MW types and null for unranked ones"
    if it["province"] not in world["pruids"] or (it["cma"] is not None
                                                 and it["cma"] not in city_ids):
        return "province or cma"
    if not (is_num(it["x"]) and is_num(it["y"]) and it["name"] and isinstance(it["detail"], str)
            and isinstance(it["vintage"], str) and it["vintage"]):
        return "x, y, name, detail or vintage"
    return None


def load(web_dir: Path, name: str):
    p = Path(web_dir) / name
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else None


def check_resources(web_dir) -> list[tuple[str, str]]:
    doc = load(web_dir, "resources.json")
    if doc is None:
        return [("NOTE", "resources.json not built")]
    if not isinstance(doc, dict) or not set(KEYS) <= set(doc):
        return [("FAIL", f"resources.json: needs keys {KEYS}")]
    world = load(web_dir, "world.json") or {"owner": [], "provinces": []}
    world["pruids"] = {p["pruid"] for p in world["provinces"]}
    city_ids = {c["id"] for c in load(web_dir, "cities.json") or []}
    out = [("FAIL", f"resources.json: {e}") for e in type_errors(doc["types"])]
    types = {t["id"]: t for t in doc["types"] if isinstance(t, dict) and "id" in t}
    bad = Counter(e for e in (item_error(it, types, world, city_ids) for it in doc["items"]) if e)
    out += [("FAIL", f"resources.json: {n} items: {e}") for e, n in bad.items()]
    if set(doc["rules"]) != RULE_KEYS or not all(doc["rules"].values()):
        out.append(("FAIL", f"resources.json: rules must state {sorted(RULE_KEYS)}"))
    if out:
        return out
    return out + summary_lines(doc, types, world["owner"])


def summary_lines(doc: dict, types: dict, owner: list) -> list[tuple[str, str]]:
    items = doc["items"]
    per = Counter(it["type"] for it in items)
    out = []
    if doc["summary"] != summarize(items, doc["types"]):
        out.append(("FAIL", "resources.json: summary does not match the items"))
    for key, group in (("mines", MINE_TYPES), ("fields", FIELD_TYPES)):
        n = sum(per[t] for t in group)
        if n != doc["inputs"][key]:
            out.append(("FAIL", f"resources.json: {n} {key} mapped of {doc['inputs'][key]}"))
    water = sum(1 for it in items if owner[it["cell"]] < 0)
    provs = Counter(it["province"] for it in items)
    mw = sum(it["value"] for it in items if types[it["type"]]["unit"])
    out.append(("PASS", f"resources.json: {len(types)} types, {len(items)} items "
                        f"({', '.join(f'{k} {v}' for k, v in per.most_common())})"))
    out.append(("NOTE", f"resources.json: {mw:,.0f} MW mapped; {water} offshore fields on water; "
                        f"items by province {dict(sorted(provs.items()))}"))
    return out
