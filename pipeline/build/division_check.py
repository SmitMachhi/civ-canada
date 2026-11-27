"""divisions.json against docs/DATA_CONTRACTS.md, with the share of divisions that have each value.

Helper module (no build()): divisions.py exposes check_divisions as its check(web_dir).
"""

from __future__ import annotations

from ..checks.report import is_int, is_num
from .resource_check import load


def value_error(f: dict, v, ctx: dict) -> bool:
    """True when value v does not fit field f."""
    if v is None:
        return f["key"] in ("cduid", "name", "province", "cell")
    if f["format"] == "text":
        return not isinstance(v, str) or (f["key"] == "cma" and v not in ctx["cities"]) or (
            f["key"] == "faith_tradition" and v not in ctx["traditions"])
    if f["key"] == "cell":
        return not (is_int(v) and 0 <= v < len(ctx["owner"]) and ctx["owner"][v] >= 0)
    return not is_num(v) or (f["format"] == "pct" and not 0 <= v <= 1) or v < 0


def errors(doc: dict, ctx: dict) -> list[str]:
    out = []
    if [f["key"] for f in doc["fields"]] != doc["columns"]:
        out.append("fields must describe the columns in order")
    rows = doc["rows"]
    if [r[0] for r in rows] != ctx["divisions"]:
        out.append("rows must hold every world.json cduid in order")
    if any(len(r) != len(doc["columns"]) for r in rows):
        return out + ["every row needs one value per column"]
    if any(r[2] != r[0][:2] for r in rows):
        out.append("province must be the first two digits of the cduid")
    for j, f in enumerate(doc["fields"]):
        bad = [r[0] for r in rows if value_error(f, r[j], ctx)]
        if bad:
            out.append(f"column {f['key']}: {len(bad)} bad values, e.g. {bad[:3]}")
    return out


def check_divisions(web_dir) -> list[tuple[str, str]]:
    doc = load(web_dir, "divisions.json")
    if doc is None:
        return [("NOTE", "divisions.json not built")]
    if not isinstance(doc, dict) or set(doc) != {"vintage", "fields", "columns", "rows"}:
        return [("FAIL", "divisions.json: keys must be vintage, fields, columns, rows")]
    world = load(web_dir, "world.json") or {}
    lenses = load(web_dir, "lenses.json") or {"lenses": []}
    trad = next((lens for lens in lenses["lenses"] if lens["id"] == "faith_tradition"), {})
    ctx = {"owner": world.get("owner", []),
           "divisions": [d["cduid"] for d in world.get("divisions", [])],
           "cities": {c["id"] for c in load(web_dir, "cities.json") or []},
           "traditions": {c["id"] for c in trad.get("categories", [])}}
    out = [("FAIL", f"divisions.json: {e}") for e in errors(doc, ctx)]
    if out:
        return out
    n = len(doc["rows"])
    have = {c: sum(1 for r in doc["rows"] if r[j] is not None)
            for j, c in enumerate(doc["columns"])}
    partial = {c: k for c, k in have.items() if k < n}
    return [("PASS", f"divisions.json: {n} divisions, {len(doc['columns'])} columns"),
            ("NOTE", f"divisions.json: columns with nulls (divisions with a value of {n}): "
                     f"{partial}")]
