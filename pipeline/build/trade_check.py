"""trade.json against docs/DATA_CONTRACTS.md, with a short data-quality summary.

Helper module (no build()): trade.py exposes check_trade as its check().
"""

from __future__ import annotations

import json
from pathlib import Path

from ..checks.report import is_int, is_num
from .trade_withheld import withheld_errors

KEYS = ["version", "vintage", "year", "sources", "rule", "path_note", "scope", "units",
        "national_mcad", "modes", "commodities", "zones", "routes", "listed"]
FLOW_KEYS = {"a", "b", "value_mcad", "published_mcad", "tonnes_k", "tkm_m", "mode_mcad", "modes",
             "top_mode", "top_commodity", "suppressed", "lower_bound", "withheld_modes"}
KINDS = {"cma", "province", "rest_of_province"}


def flow_error(r, zones: dict, modes: set, commodities: dict) -> str | None:
    if not isinstance(r, dict) or not FLOW_KEYS <= set(r):
        return "keys"
    if r["a"] not in zones or r["b"] not in zones or r["a"] == r["b"]:
        return "zones"
    if not (is_num(r["published_mcad"]) and r["published_mcad"] > 0):
        return "published_mcad must be a positive number"
    if not is_int(r["suppressed"]) or r["lower_bound"] != (r["suppressed"] > 0):
        return "lower_bound must say whether any cell was suppressed"
    whole = r["suppressed"] == 0
    if whole != is_num(r["value_mcad"]) or (whole and r["value_mcad"] != r["published_mcad"]):
        return "value_mcad must equal published_mcad when no cell is suppressed, else be null"
    shares = r["modes"]
    known = [v for v in shares.values() if v is not None]
    if set(shares) != modes or set(r["mode_mcad"]) != modes or r["top_mode"] not in modes:
        return "modes and mode_mcad must cover the file's modes"
    wm = r["withheld_modes"]
    if not isinstance(wm, list) or any(m not in modes for m in wm) or len(set(wm)) != len(wm):
        return "withheld_modes must be a list of the file's modes"
    if bool(wm) != (r["suppressed"] > 0):
        return "withheld_modes must be non-empty exactly when suppressed > 0"
    if any(r["mode_mcad"][m] is not None for m in wm):
        return "a withheld mode must have a null mode_mcad"
    if (whole and abs(sum(known) - 1) > 0.01) or (not whole and known):
        return "mode shares must sum to 1 when no cell is suppressed, else be null"
    if r["top_commodity"] is not None and str(r["top_commodity"]) not in commodities:
        return "top_commodity"
    return None


def zone_error(z, cities: set) -> str | None:
    if z.get("kind") not in KINDS:
        return "kind"
    drawable = z["kind"] != "rest_of_province"
    if drawable != (z.get("anchor") is not None) or (drawable and z.get("city") not in cities):
        return "a CMA or whole province needs an anchor city; a rest-of-province zone has none"
    a = z.get("anchor")
    if a and (a.get("city") != z["city"] or not is_int(a.get("cell"))):
        return "anchor"
    return None


def national_error(doc: dict) -> str | None:
    national = doc["national_mcad"]
    dom = national.get("domestic") if isinstance(national, dict) else None
    if not isinstance(dom, dict) or not {"value_mcad", "published_mcad", "suppressed"} <= set(dom):
        return "keys"
    if not (is_num(dom["published_mcad"]) and dom["published_mcad"] > 0):
        return "published_mcad must be a positive number"
    if not is_int(dom["suppressed"]) or dom["suppressed"] < 0:
        return "suppressed must be a non-negative int"
    whole = dom["suppressed"] == 0
    if whole != is_num(dom["value_mcad"]) or (whole and dom["value_mcad"] != dom["published_mcad"]):
        return "value_mcad must equal published_mcad when no cell is suppressed, else be null"
    return None


def load(web_dir, name):
    p = Path(web_dir) / name
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else None


def check_trade(web_dir) -> list[tuple[str, str]]:
    doc = load(web_dir, "trade.json")
    if doc is None:
        return [("NOTE", "trade.json not built")]
    if not isinstance(doc, dict) or not set(KEYS) <= set(doc):
        return [("FAIL", f"trade.json: needs keys {KEYS}")]
    cities = {c["id"] for c in load(web_dir, "cities.json") or []}
    zones = {z["id"]: z for z in doc["zones"]}
    modes = {m["id"] for m in doc["modes"]}
    out = [("FAIL", "trade.json national: " + e)] if (e := national_error(doc)) is not None else []
    out += [("FAIL", f"trade.json zone {z.get('id')}: {e}") for z in doc["zones"]
            if (e := zone_error(z, cities))]
    out += [("FAIL", f"trade.json zone {z['id']}: partners must be domestic zones")
            for z in doc["zones"] if any(p[0] not in zones for p in z.get("partners", []))]
    for key in ("routes", "listed"):
        out += [("FAIL", f"trade.json {key} {r.get('a')}-{r.get('b')}: {e}") for r in doc[key]
                if (e := flow_error(r, zones, modes, doc["commodities"]))]
    routes = doc["routes"]
    if any(zones[r["a"]]["anchor"] is None or zones[r["b"]]["anchor"] is None for r in routes
           if r["a"] in zones and r["b"] in zones):
        out.append(("FAIL", "trade.json: a route touches a zone with no anchor"))
    values = [r["published_mcad"] for r in routes]
    if values != sorted(values, reverse=True) or [r.get("rank") for r in routes] != list(
            range(1, len(routes) + 1)):
        out.append(("FAIL", "trade.json routes: must be ranked 1..n by published value, desc"))
    out += withheld_errors(doc)
    if out:
        return out
    low = sum(r["value_mcad"] is None for r in routes)
    return [("PASS", f"trade.json: {len(zones)} zones, {len(routes)} routes, {len(doc['listed'])} "
                     f"listed flows ({doc['vintage']}); every suppressed source cell is null"),
            ("NOTE", f"trade.json: {low} of {len(routes)} routes have their total withheld "
                     f"(suppressed cells, mostly air); top {zones[routes[0]['a']]['short']} - "
                     f"{zones[routes[0]['b']]['short']} {routes[0]['published_mcad']:,.0f} M$")]
