"""Province and territory figures with no site-level source, for provinces.json: mineral
shipments (Table 16-10-0022), crude oil production (Canada Energy Regulator) and the sponsored
research revenue of universities (Table 37-10-0026). They are never shared out to sites or cities.

Helper module (no build()): provinces.py adds the three fields; check() validates them.
"""

from __future__ import annotations

import json
from pathlib import Path

SOURCES = ["mineral_production", "crude_oil_production", "research_revenue"]
TOP = 6
# raw bitumen as produced, before upgrading (CER's "Raw Mined Bitumen" and
# "Raw In Situ Bitumen"); it counts the same oil again.
RAW_BITUMEN = {"Mined bitumen", "In situ bitumen"}
OIL_NAMES = {
    "Upgraded": "Upgraded bitumen (synthetic crude and distillates)",
    "Non-upgraded": "Non-upgraded bitumen",
}
MINERAL_NOTE = (
    "Value of shipments (not of production), Statistics Canada Table 16-10-0022, current "
    "dollars. The table nests its commodities; only one level is shown: its three groups and "
    "the commodities directly under them, never a group beside its parts. A suppressed figure "
    "is withheld, not zero.")
OIL_NOTE = (
    "Canada Energy Regulator estimates, the mean of the year's 12 monthly barrels-per-day "
    "figures. Alberta's bitumen is shown as CER reports it in its totals: upgraded bitumen "
    "(synthetic crude and distillates) and non-upgraded bitumen. CER also publishes Alberta's "
    "raw mined and raw in situ bitumen, the bitumen as produced before upgrading; that counts "
    "the same oil a second time, so it is left out here as it is from CER's Canada total.")
RESEARCH_NOTE = (
    "Revenue of the sponsored research fund of all universities, current dollars, Statistics "
    "Canada Table 37-10-0026 (financial information of universities).")


def figure(cell: dict | None) -> tuple[int | None, str]:
    """(value in dollars from thousands, status) of a mineral value cell; no row = (None, '')."""
    v = (cell or {}).get("value") or {}
    return (None if v.get("value") is None else v["value"] * 1000), v.get("status", "")


def minerals(data: dict, pruid: str) -> dict | None:
    rows = data["provinces"][pruid]
    if not rows:
        return None
    kids: dict = {}
    for c in data["commodities"]:
        kids.setdefault(c["parent"], []).append(c)
    root = kids[None][0]
    groups = kids[root["id"]]
    level = [(g, c) for g in groups for c in kids.get(g["id"], [])]
    total, status = figure(rows.get(root["id"]))

    def item(c, group=None):
        value, st = figure(rows.get(c["id"]))
        return {"id": c["id"], "name": c["name"], "value_cad": value, "status": st,
                **({"group": group} if group else {})}
    parts = [item(c, g["id"]) for g, c in level if c["id"] in rows]
    shown = sorted((p for p in parts if p["value_cad"]), key=lambda p: -p["value_cad"])
    symbols = {cell["value"]["symbol"] for cell in rows.values() if cell["value"]}
    return {"year": data["year"], "preliminary": "p" in symbols, "total_cad": total,
            "total_status": status, "groups": [item(g) for g in groups],
            "top": shown[:TOP], "withheld": sum(1 for p in parts if p["status"] == "x"),
            "note": MINERAL_NOTE}


def crude(data: dict, pruid: str) -> dict | None:
    types = data["provinces"].get(pruid)
    if not types:
        return None
    by_type = {OIL_NAMES.get(t, t): c["bpd"]
               for t, c in sorted(types.items(), key=lambda kv: -kv[1]["bpd"])
               if t not in RAW_BITUMEN}
    return {"year": data["year"], "unit": "barrels per day",
            "total_bpd": round(sum(by_type.values()), 1), "by_type": by_type, "note": OIL_NOTE}


def research(data: dict, pruid: str) -> dict | None:
    cell = data["provinces"][pruid]
    if cell is None:
        return None
    value = None if cell["value"] is None else cell["value"] * 1000
    return {"year": data["year"], "value_cad": value, "status": cell["status"],
            "note": RESEARCH_NOTE}


def fields(src: dict, pruid: str) -> dict:
    """The three provinces.json fields of one province or territory."""
    return {"minerals": minerals(src["mineral_production"], pruid),
            "crude_oil": crude(src["crude_oil_production"], pruid),
            "research": research(src["research_revenue"], pruid)}


def national_oil_ok(src: dict) -> bool:
    """The provinces' non-overlapping totals add up to CER's Canada total (to 1 b/d a type)."""
    data = src["crude_oil_production"]
    rows = [crude(data, p) for p in data["provinces"]]
    n = sum(len(r["by_type"]) for r in rows)
    return abs(sum(r["total_bpd"] for r in rows) - data["nation"]["Total"]["bpd"]) <= n


def row_errors(p: dict) -> list[str]:
    out, m, o, r = [], p.get("minerals"), p.get("crude_oil"), p.get("research")
    cad = (lambda v: v is None or (isinstance(v, int) and v >= 0))
    if m is not None:
        vals = [m["total_cad"]] + [x["value_cad"] for x in m["groups"] + m["top"]]
        if not all(cad(v) for v in vals) or any(x["value_cad"] is None for x in m["top"]):
            out.append("minerals: values must be whole dollars or null, top ones published")
        known = [g["value_cad"] for g in m["groups"]]
        if m["total_cad"] is not None and None not in known \
                and abs(sum(known) - m["total_cad"]) > 1000 * len(known):
            out.append("minerals: groups do not add up to the total")
    off = o is not None and abs(sum(o["by_type"].values()) - o["total_bpd"]) > 0.1 * len(
        o["by_type"])
    if off or (o is not None and RAW_BITUMEN & set(o["by_type"])):
        out.append("crude_oil: total must be the sum of non-overlapping types")
    if r is not None and not cad(r["value_cad"]):
        out.append("research: value_cad must be whole dollars or null")
    return out


def check(web_dir) -> list[tuple[str, str]]:
    p = Path(web_dir) / "provinces.json"
    rows = json.loads(p.read_text(encoding="utf-8")) if p.exists() else []
    if not any("minerals" in r for r in rows):
        return [("NOTE", "provinces.json: no mineral, oil or research figures built")]
    out = [("FAIL", f"provinces.json {r['abbr']} {e}") for r in rows for e in row_errors(r)]
    if out:
        return out
    oil = [r["abbr"] for r in rows if r["crude_oil"]]
    nores = [r["abbr"] for r in rows if r["research"] is None]
    mins = sum(1 for r in rows if r["minerals"])
    return [("PASS", f"provinces.json: mineral shipments for {mins}, crude oil for {oil}, "
                     f"research revenue for all but {nores}")]
