"""divisions.json against docs/DATA_CONTRACTS.md, with the share of divisions that have each value.

Helper module (no build()): divisions.py exposes check_divisions as its check(web_dir).
"""

from __future__ import annotations

from ..checks.report import is_int, is_num
from .resource_check import load

DENSEST = 3  # the most densely peopled divisions are cities: each must be mostly built-up
COVER = ("forest", "crop", "developed")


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


def cover_errors(doc: dict) -> list[str]:
    """Land cover is the division's own (division_cover.py): its shares fit in its land, the
    densest divisions are mostly built-up, Nunavut has no cropland and the Prairies have a
    division that is mostly cropland."""
    col = {c: j for j, c in enumerate(doc["columns"])}
    rows = [r for r in doc["rows"] if r[col["forest"]] is not None]
    out = []
    over = [r[0] for r in rows if sum(r[col[k]] for k in COVER) > 1.0015]
    if over:
        out.append(f"forest + crop + developed above 1 in {over[:3]}")
    dense = sorted((r for r in doc["rows"] if r[col["density"]] is not None),
                   key=lambda r: -r[col["density"]])[:DENSEST]
    if any(r[col["developed"]] is None or r[col["developed"]] <= 0.5 for r in dense):
        out.append(f"the {DENSEST} densest divisions must be mostly built-up, got "
                   f"{[(r[1], r[col['developed']]) for r in dense]}")
    if any(r[col["crop"]] for r in rows if r[2] == "62"):
        out.append("a Nunavut division has cropland")
    sask = [r[col["crop"]] for r in rows if r[2] == "47"]
    if sask and max(sask) <= 0.5:
        out.append("no Saskatchewan division is mostly cropland")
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
    out += [("FAIL", f"divisions.json land cover: {e}") for e in cover_errors(doc)]
    if out:
        return out
    n = len(doc["rows"])
    have = {c: sum(1 for r in doc["rows"] if r[j] is not None)
            for j, c in enumerate(doc["columns"])}
    partial = {c: k for c, k in have.items() if k < n}
    return [("PASS", f"divisions.json: {n} divisions, {len(doc['columns'])} columns"),
            ("NOTE", f"divisions.json: columns with nulls (divisions with a value of {n}): "
                     f"{partial}")]
