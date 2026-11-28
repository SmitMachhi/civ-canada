"""Mineral shipments of one province or territory for provinces.json `minerals`, from Statistics
Canada Table 16-10-0022 (interim `mineral_production`), and the checks of that field.

Helper module (no build()): province_output.py adds the field and calls mineral_errors().

One level of the table's nesting is shown: its groups and the commodities directly under them.
A null figure keeps its status: "x" is withheld (suppressed), ".." is not available. Where a
group total is published and some of its commodities are not, the total minus its published
commodities (published zeros included) is those commodities together: plain arithmetic on
published cells, kept apart from `top`, which lists only published values.
"""

from __future__ import annotations

TOP = 6
MINERAL_NOTE = (
    "Value of shipments (not of production), Statistics Canada Table 16-10-0022, current "
    "dollars. The table nests its commodities; only one level is shown: its three groups and "
    "the commodities directly under them, never a group beside its parts. A suppressed figure "
    "is withheld, not zero. Where a group's total is published but some of its commodities "
    "are not, the total minus its published commodities is shown as those commodities "
    "together.")
# The list caption: every commodity published (False), some not (True), or some not and group
# remainders listed with them, by value (REST_CAPTION)
CAPTION = {True: "Largest published commodities", False: "Largest commodities"}
REST_CAPTION = "Largest figures: published commodities and group remainders"


def figure(cell: dict | None) -> tuple[int | None, str]:
    """(value in dollars from thousands, status) of a mineral value cell; no row = (None, '')."""
    v = (cell or {}).get("value") or {}
    return (None if v.get("value") is None else v["value"] * 1000), v.get("status", "")


def item(rows: dict, c: dict, group: str | None = None) -> dict:
    value, st = figure(rows.get(c["id"]))
    return {"id": c["id"], "name": c["name"], "value_cad": value, "status": st,
            **({"group": group} if group else {})}


def remainder_label(statuses: set) -> str:
    """What the null commodities of a group are, by their statuses."""
    if statuses == {"x"}:
        return "withheld commodities, together"
    if statuses == {".."}:
        return "commodities not available, together"
    return "withheld or unavailable commodities, together"


def group_row(rows: dict, g: dict, parts: list[dict]) -> dict:
    """A group with the sum of its published commodities and the count of its null ones."""
    mine = [p for p in parts if p["group"] == g["id"]]
    return {**item(rows, g),
            "parts_cad": sum(p["value_cad"] for p in mine if p["value_cad"] is not None),
            "parts_null": sum(1 for p in mine if p["value_cad"] is None)}


def unpublished(groups: list[dict], parts: list[dict]) -> list[dict]:
    """Per group with a published total and null commodities, the positive remainder."""
    out = []
    for g in groups:
        if g["value_cad"] is None or not g["parts_null"]:
            continue
        rest = g["value_cad"] - g["parts_cad"]
        if rest > 0:
            nulls = {p["status"] for p in parts if p["group"] == g["id"] and
                     p["value_cad"] is None}
            out.append({"group": g["id"], "name": g["name"], "value_cad": rest,
                        "label": remainder_label(nulls)})
    return sorted(out, key=lambda u: -u["value_cad"])


def minerals(data: dict, pruid: str) -> dict | None:
    rows = data["provinces"][pruid]
    if not rows:
        return None
    kids: dict = {}
    for c in data["commodities"]:
        kids.setdefault(c["parent"], []).append(c)
    root = kids[None][0]
    groups = kids[root["id"]]
    total, status = figure(rows.get(root["id"]))
    parts = [item(rows, c, g["id"]) for g in groups for c in kids.get(g["id"], [])
             if c["id"] in rows]
    shown = sorted((p for p in parts if p["value_cad"]), key=lambda p: -p["value_cad"])
    grows = [group_row(rows, g, parts) for g in groups]
    symbols = {cell["value"]["symbol"] for cell in rows.values() if cell["value"]}
    hidden = any(p["value_cad"] is None for p in parts)
    rest = unpublished(grows, parts)
    return {"year": data["year"], "preliminary": "p" in symbols, "total_cad": total,
            "total_status": status, "groups": grows,
            "top_caption": REST_CAPTION if rest else CAPTION[hidden],
            "top": shown[:TOP], "unpublished": rest,
            "withheld": sum(1 for p in parts if p["status"] == "x"),
            "not_available": sum(1 for p in parts if p["status"] == ".."),
            "note": MINERAL_NOTE}


def _cad(v) -> bool:
    return v is None or (isinstance(v, int) and not isinstance(v, bool) and v >= 0)


def _count(v) -> bool:
    return isinstance(v, int) and not isinstance(v, bool) and v >= 0


def group_errors(m: dict) -> list[str]:
    out, groups = [], m["groups"]
    if not all(_count(g.get("parts_cad")) and _count(g.get("parts_null")) for g in groups):
        return ["minerals: group parts_cad and parts_null must be whole numbers"]
    if any(g["value_cad"] is not None and not g["parts_null"] and g["value_cad"] != g["parts_cad"]
           for g in groups):
        out.append("minerals: a fully published group is not the sum of its commodities")
    known = [g["value_cad"] for g in groups]
    if m["total_cad"] is not None and None not in known \
            and abs(sum(known) - m["total_cad"]) > 1000 * len(known):
        out.append("minerals: groups do not add up to the total")
    return out


def unpublished_errors(m: dict) -> list[str]:
    by_id = {g["id"]: g for g in m["groups"]}
    for u in m.get("unpublished", []):
        g = by_id.get(u.get("group"))
        ok = g is not None and g["value_cad"] is not None and g["parts_null"] > 0 \
            and _count(u.get("value_cad")) and u["value_cad"] > 0 \
            and u["value_cad"] == g["value_cad"] - g["parts_cad"] and u.get("label")
        if not ok:
            return ["minerals: an unpublished line must be its published group total less "
                    "its published commodities, positive, with a label"]
    return []


def mineral_errors(m: dict) -> list[str]:
    """The FAILs of one provinces.json `minerals` field."""
    out = []
    vals = [m["total_cad"]] + [x["value_cad"] for x in m["groups"] + m["top"]]
    if not all(_cad(v) for v in vals) or any(x["value_cad"] is None for x in m["top"]):
        out.append("minerals: values must be whole dollars or null, top ones published")
    if not (_count(m.get("withheld")) and _count(m.get("not_available"))):
        return out + ["minerals: withheld and not_available must be counts"]
    want = {REST_CAPTION} if m.get("unpublished") else {CAPTION[True]} \
        if m["withheld"] + m["not_available"] else set(CAPTION.values())
    if m.get("top_caption") not in want:
        out.append("minerals: the caption must say what the list holds (published commodities, "
                   "and group remainders when there are any)")
    return out + group_errors(m) + unpublished_errors(m)
