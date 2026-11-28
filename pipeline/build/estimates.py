"""estimates.json: every estimate method the app shows (docs/DATA_CONTRACTS.md "Estimates"), and
the check that estimates are flagged both ways.

MODELLED is the single registry of modelled fields: a field listed there must carry an `estimate`
flag, and every flag must name a method defined here with its label, method text, inputs and
vintage. Row level: a city's GDP is an estimate exactly when the city is not one of the table's
CMAs (`metro`), and then its row carries `"estimates": {"gdp": ["gdp_share"]}`.
"""

from __future__ import annotations

import json
from pathlib import Path

from ..core.paths import WEB_DATA
from ..core.store import load_interim, load_interim_payload, write_web
from . import division_provider, gdp_shares
from .ranking import ESTIMATE_RULE, UNRANKED

REQUIRES = ["census_population", "statcan_boundaries", "cchs_health", "health_regions_2023",
            "census_profile", "metro_gdp", "cities.json", "health_provider", "world.json",
            "health_regions_2015"]
PRODUCES = ["estimates.json"]
SPREAD_INPUTS = ["census_population", "statcan_boundaries"]

# (file, where, key): "lens" = a lenses.json lens id, "field" = a divisions.json fields[j] key
# A published census division figure shown on its own division's hexes is real, not modelled.
MODELLED = [("lenses.json", "lens", "density"), ("lenses.json", "lens", "wellbeing")]
MODELLED += [("divisions.json", "field", k) for k in (
    "wellbeing", "health_fair_poor", "mental_fair_poor", "mood_disorder", "provider")]
MODELLED += [("lenses.json", "lens", "provider")]


def gdp_method(test: dict, totals: dict, gdp_year: int) -> dict:
    return {
        "label": "Shared out from the province's GDP outside its metro areas",
        "method": f"Statistics Canada publishes GDP ({gdp_year}) for the 41 census metropolitan "
        "areas and, for each province, one figure for everywhere else (P.E.I. and the "
        "territories: their whole GDP). That figure is shared among the province's other "
        "cities and its countryside in proportion to employed residents (2021 Census, counted "
        "where people live, not where they work); a city across a provincial border gets a "
        "share in each. Tested the same way on the "
        f"{test['n']} metro areas with a published figure, it is off by a median of "
        f"{test['median_abs_error']:.0%}, and by {test['p90_abs_error']:.0%} or more for one "
        "in ten: commuter towns come out too high. "
        f"GDP is for {gdp_year}, employment for 2021.",
        "inputs": ["metro_gdp", "census_profile"],
        "vintage": f"GDP at basic prices, {gdp_year}; 2021 Census",
        "test": test, "totals": totals}


def methods(period: str) -> dict:
    return {
        "even_spread": {
            "label": "Spread evenly over the division",
            "method": "Each census division's 2021 Census population is spread evenly over its "
            "area: a hex gets the share of the division it covers. Density is those people ÷ "
            "the hex's land area; where people really live inside the division is not known.",
            "inputs": SPREAD_INPUTS, "vintage": "2021 Census"},
        "health_regions": {
            "label": "Converted from health regions",
            "method": "The survey publishes these shares by health region, not census division. "
            "A division takes its health regions' values weighted by its 2021 population in "
            "each; regions without a value are left out, and a division whose regions with a "
            "value hold under half its people has none.",
            "inputs": ["cchs_health", "health_regions_2023"],
            "vintage": f"Canadian Community Health Survey {period}; 2021 Census populations"},
    }


def build() -> None:
    period = load_interim("cchs_health")["period"]
    assert load_interim_payload("census_population")["vintage"]
    cities = json.loads((WEB_DATA / "cities.json").read_text(encoding="utf-8"))
    geos, gdp = load_interim("census_profile")["geos"], load_interim("metro_gdp")
    _, totals = gdp_shares.shares(cities, geos, gdp)
    test = gdp_shares.back_test(cities, geos, gdp)
    assert test["median_abs_error"] <= 0.2, f"back-test too far off: {test}"
    world = json.loads((WEB_DATA / "world.json").read_text(encoding="utf-8"))
    abbr = {p["pruid"]: p["abbr"] for p in world["provinces"]}
    provider = division_provider.method(load_interim("health_provider"),
                                        load_interim("health_regions_2023"),
                                        load_interim("health_regions_2015"), abbr)
    all_methods = {**methods(period), gdp_shares.METHOD: gdp_method(test, totals, gdp["year"]),
                   "provider_regions": provider}
    write_web("estimates.json", {"version": 1,
                                 "ranks": {"unranked": UNRANKED, "rule": ESTIMATE_RULE},
                                 "methods": all_methods})


def method_error(m, known: set) -> str | None:
    keys = {"label", "method", "inputs", "vintage"}
    if not isinstance(m, dict) or not keys <= set(m) <= keys | {"test", "totals"}:
        return "keys must be label, method, inputs, vintage (and test, totals)"
    if not all(isinstance(m[k], str) and m[k].strip() for k in ("label", "method", "vintage")):
        return "empty label, method or vintage"
    if not m["inputs"] or any(s not in known for s in m["inputs"]):
        return f"inputs not in sources.json: {m['inputs']}"
    return None


def flags(web_dir: Path) -> dict:
    """{(file, where, key): estimate flag or None} of every lens and divisions.json field."""
    out = {}
    p = web_dir / "lenses.json"
    if p.exists():
        for lens in json.loads(p.read_text(encoding="utf-8")).get("lenses", []):
            out[("lenses.json", "lens", lens.get("id"))] = lens.get("estimate")
    p = web_dir / "divisions.json"
    if p.exists():
        for f in json.loads(p.read_text(encoding="utf-8")).get("fields", []):
            out[("divisions.json", "field", f.get("key"))] = f.get("estimate")
    return out


def row_errors(web_dir: Path, ms: dict) -> list[str]:
    """cities.json: GDP is flagged exactly on the cities that are not published CMAs, and the
    estimates with the rest add up to each province's published total."""
    p = web_dir / "cities.json"
    if not p.exists():
        return []
    out, est = [], 0
    for c in json.loads(p.read_text(encoding="utf-8")):
        flag = (c.get("estimates") or {}).get("gdp")
        if flag is not None and (not isinstance(flag, list) or not flag
                                 or any(i not in ms for i in flag)):
            out.append(f"cities.json {c.get('id')}: gdp estimate flag {flag} names no method")
        if c.get("metro") and flag:
            out.append(f"cities.json {c.get('id')}: a published CMA carries a GDP estimate flag")
        if not c.get("metro") and c.get("gdp") is not None and not flag:
            out.append(f"cities.json {c.get('id')}: GDP of a non-CMA city without a flag")
        est += (c.get("gdp") or 0) if flag else 0
    totals = (ms.get(gdp_shares.METHOD) or {}).get("totals") or {}
    off = [k for k, t in totals.items() if abs(t["cities"] + t["rest"] - t["published"]) > 1]
    if off or (totals and abs(est - sum(t["cities"] for t in totals.values())) > 200):
        out.append(f"{gdp_shares.METHOD}: estimates and rest do not add up to {off or 'totals'}")
    return out


def check(web_dir: Path) -> list[tuple[str, str]]:
    web_dir = Path(web_dir)
    p = web_dir / "estimates.json"
    if not p.exists():
        return [("NOTE", "estimates.json: not built")]
    doc = json.loads(p.read_text(encoding="utf-8"))
    ms = doc.get("methods", {})
    src = web_dir / "sources.json"
    known = set()
    if src.exists():
        known = {s["id"] for s in json.loads(src.read_text(encoding="utf-8"))}
    out = [("FAIL", f"estimates.json: method {k}: {e}") for k, m in ms.items()
           if (e := method_error(m, known))]
    ranks = doc.get("ranks")
    if not (isinstance(ranks, dict) and isinstance(ranks.get("unranked"), str)
            and ranks["unranked"] and isinstance(ranks.get("rule"), str) and ranks["rule"]):
        out.append(("FAIL", "estimates.json ranks: needs a non-empty unranked label and rule"))
    elif (nat := web_dir / "nation.json").exists():
        gdp = json.loads(nat.read_text(encoding="utf-8")).get("gdp_ranks") or {}
        if gdp.get("unranked") != ranks["unranked"]:
            out.append(("FAIL", "estimates.json ranks.unranked differs from nation.json "
                                "gdp_ranks.unranked: one label"))
    seen = flags(web_dir)
    for where, flag in seen.items():
        if flag is not None and (not isinstance(flag, list) or not flag
                                 or any(i not in ms for i in flag)):
            out.append(("FAIL", f"{where[0]} {where[2]}: estimate flag {flag} names no method"))
    for where in MODELLED:
        if where in seen and not seen[where]:
            out.append(("FAIL", f"{where[0]} {where[2]}: modelled but carries no estimate flag"))
    out += [("FAIL", e) for e in row_errors(web_dir, ms)]
    flagged = sum(1 for f in seen.values() if f)
    out.append(("PASS", f"estimates.json: {len(ms)} methods; {flagged} flagged fields"))
    return out

