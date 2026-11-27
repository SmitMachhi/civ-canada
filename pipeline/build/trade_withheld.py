"""trade.json against the CFAF cells themselves: a figure that includes a suppressed source cell
must be null, never 0 or a partial sum.

Helper module (no build()): trade_check.py runs withheld_errors() inside check_trade(). It reads
the cfaf interim (the publisher's cells with suppression as null), not the builder's counters.
"""

from __future__ import annotations

from collections import defaultdict

from ..core.store import load_interim_payload
from .trade_flows import MODE_IDS

FIGURE = {"Value": "value_mcad", "Weight": "tonnes_k", "Tonne-kilometres": "tkm_m"}


def flagged(cfaf: dict, year: int) -> tuple[dict, dict]:
    """({(a, b) a < b: {route field or 'mode:<id>' with a suppressed cell}},
    {(zone, 'within' | other zone): True when a value cell is suppressed})."""
    chars = cfaf["characteristics"]
    vi = chars.index("Value")
    pairs: dict[tuple, set] = defaultdict(set)
    zones: dict[tuple, bool] = {}
    for y, o, d, m, _, *vals in cfaf["flows"]:
        if y != year:
            continue
        for key in ([(o, "within")] if o == d else [(o, d), (d, o)]):
            zones[key] = zones.get(key, False) or vals[vi] is None
        if o == d:
            continue
        hit = pairs[(min(o, d), max(o, d))]
        hit |= {FIGURE[c] for c, v in zip(chars, vals) if c in FIGURE and v is None}
        if vals[vi] is None:
            hit.add("mode:" + MODE_IDS[cfaf["modes"][m]])
    return pairs, zones


def flow_errors(r: dict, hit: set) -> list[str]:
    bad = [f for f in FIGURE.values() if f in hit and r[f] is not None]
    bad += [f"mode_mcad.{k}" for k in r["mode_mcad"] if f"mode:{k}" in hit
            and r["mode_mcad"][k] is not None]
    if "value_mcad" in hit and any(v is not None for v in r["modes"].values()):
        bad.append("modes")
    return bad


def zone_errors(z: dict, zones: dict, domestic: set) -> list[str]:
    zid, tot = int(z["id"]), z["totals_mcad"]
    parts = {"within": [k for k in zones if k == (zid, "within")],
             "other_zones": [k for k in zones if k[0] == zid and k[1] in domestic],
             "foreign": [k for k in zones if k[0] == zid and k[1] != "within"
                         and k[1] not in domestic]}
    return [f"totals_mcad.{k}" for k, keys in parts.items()
            if tot[k] is not None and any(zones[x] for x in keys)]


def national_errors(doc: dict, cfaf: dict, domestic: set) -> list[str]:
    """national_mcad.domestic against a recount of the domestic value cells."""
    vi = cfaf["characteristics"].index("Value")
    cells = [vals[vi] for y, o, d, _, _, *vals in cfaf["flows"]
             if y == doc["year"] and o in domestic and d in domestic]
    n = sum(v is None for v in cells)
    pub = sum(v for v in cells if v is not None) / 1e6
    dom = doc["national_mcad"]["domestic"]
    bad = [] if dom["suppressed"] == n else ["suppressed"]
    bad += [] if abs(dom["published_mcad"] - pub) <= 0.15 else ["published_mcad"]
    return bad + (["value_mcad"] if n and dom["value_mcad"] is not None else [])


def withheld_errors(doc: dict, cfaf: dict | None = None) -> list[tuple[str, str]]:
    """FAIL for every figure that includes a suppressed CFAF cell but is not null, and for a
    flow whose withheld_modes are not exactly its modes with a suppressed value cell (so a mode
    with no row is never called withheld)."""
    cfaf = cfaf or load_interim_payload("cfaf")["data"]
    pairs, zones = flagged(cfaf, doc["year"])
    domestic = {int(z["id"]) for z in doc["zones"]}
    out = []
    for key in ("routes", "listed"):
        for r in doc[key]:
            a, b = sorted((int(r["a"]), int(r["b"])))
            out += [("FAIL", f"trade.json {key} {r['a']}-{r['b']}: {f} includes a suppressed "
                             "cell but is not null") for f in flow_errors(r, pairs[(a, b)])]
            held = sorted(h[5:] for h in pairs[(a, b)] if h.startswith("mode:"))
            if sorted(r.get("withheld_modes", [])) != held:
                out.append(("FAIL", f"trade.json {key} {r['a']}-{r['b']}: withheld_modes "
                                    f"{r.get('withheld_modes')} but the suppressed modes are "
                                    f"{held}"))
    for z in doc["zones"]:
        out += [("FAIL", f"trade.json zone {z['id']}: {f} includes a suppressed cell but is "
                         "not null") for f in zone_errors(z, zones, domestic)]
    out += [("FAIL", f"trade.json national_mcad.domestic: {f} does not match the cells")
            for f in national_errors(doc, cfaf, domestic)]
    return out
