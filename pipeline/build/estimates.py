"""estimates.json: every estimate method the app shows (docs/DATA_CONTRACTS.md "Estimates"), and
the check that estimates are flagged both ways.

MODELLED is the single registry of modelled fields: a field listed there must carry an `estimate`
flag, and every flag must name a method defined here with its label, method text, inputs and
vintage.
"""

from __future__ import annotations

import json
from pathlib import Path

from ..core.store import load_interim, load_interim_payload, write_web

REQUIRES = ["census_population", "statcan_boundaries", "cchs_health", "health_regions_2023",
            "profile_divisions"]
PRODUCES = ["estimates.json"]
SPREAD_INPUTS = ["census_population", "statcan_boundaries"]

# (file, where, key): "lens" = a lenses.json lens id, "field" = a divisions.json fields[j] key
MODELLED = [("lenses.json", "lens", "density")]
MODELLED += [("lenses.json", "lens", k) for k in (
    "income", "home", "low_income", "age", "immigrants", "french", "indigenous", "bachelors",
    "commute", "homeownership", "wellbeing", "faith", "faith_tradition")]
MODELLED += [("divisions.json", "field", k) for k in (
    "wellbeing", "health_fair_poor", "mental_fair_poor", "mood_disorder")]


def methods(period: str) -> dict:
    return {
        "even_spread": {
            "label": "Spread evenly over the division",
            "method": "Each census division's 2021 Census population is spread evenly over its "
            "area: a hex gets the share of the division it covers. Density is those people ÷ "
            "the hex's land area; where people really live inside the division is not known.",
            "inputs": SPREAD_INPUTS, "vintage": "2021 Census"},
        "division_spread": {
            "label": "A census division figure",
            "method": "No figure is published for a hex: it shows the figure of the census "
            "division it lies in. A hex on a division border takes the mean of its divisions "
            "weighted by the people of each in the hex (a division's people spread evenly over "
            "its area); for a category, the group with the most people after that split.",
            "inputs": SPREAD_INPUTS, "vintage": "2021 Census"},
        "health_regions": {
            "label": "Converted from health regions",
            "method": "The survey publishes these shares by health region, not census division. "
            "A division takes its health regions' values weighted by its 2021 population in "
            "each; regions without a value are left out, and a division whose regions with a "
            "value hold under half its people has none.",
            "inputs": ["cchs_health", "health_regions_2023"],
            "vintage": f"Canadian Community Health Survey {period}; 2021 Census populations"},
        "division_weighted": {
            "label": "Mean of the divisions",
            "method": "Not published for this area: the mean of its census divisions' rates "
            "weighted by each division's 2021 population. A rate's own base (people in private "
            "households with a known status) differs a little from the population.",
            "inputs": ["profile_divisions", "census_population"], "vintage": "2021 Census"},
    }


def build() -> None:
    period = load_interim("cchs_health")["period"]
    assert load_interim_payload("census_population")["vintage"]
    write_web("estimates.json", {"version": 1, "methods": methods(period)})


def method_error(m, known: set) -> str | None:
    if not isinstance(m, dict) or set(m) != {"label", "method", "inputs", "vintage"}:
        return "keys must be label, method, inputs, vintage"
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


def check(web_dir: Path) -> list[tuple[str, str]]:
    web_dir = Path(web_dir)
    p = web_dir / "estimates.json"
    if not p.exists():
        return [("NOTE", "estimates.json: not built")]
    ms = json.loads(p.read_text(encoding="utf-8")).get("methods", {})
    src = web_dir / "sources.json"
    known = set()
    if src.exists():
        known = {s["id"] for s in json.loads(src.read_text(encoding="utf-8"))}
    out = [("FAIL", f"estimates.json: method {k}: {e}") for k, m in ms.items()
           if (e := method_error(m, known))]
    seen = flags(web_dir)
    for where, flag in seen.items():
        if flag is not None and (not isinstance(flag, list) or not flag
                                 or any(i not in ms for i in flag)):
            out.append(("FAIL", f"{where[0]} {where[2]}: estimate flag {flag} names no method"))
    for where in MODELLED:
        if where in seen and not seen[where]:
            out.append(("FAIL", f"{where[0]} {where[2]}: modelled but carries no estimate flag"))
    flagged = sum(1 for f in seen.values() if f)
    out.append(("PASS", f"estimates.json: {len(ms)} methods; {flagged} flagged fields"))
    return out

