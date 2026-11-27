"""CFAF cells summed into zone pairs: value, weight and tonne-kilometres by mode and commodity
group for one year, both directions together, with a count of suppressed value cells.

Helper module (no build()): used by trade.py. A suppressed cell is skipped, so every sum is a
lower bound when `suppressed` > 0; a pair whose value cells are all suppressed has value null.
"""

from __future__ import annotations

from collections import defaultdict

MODE_IDS = {"Air": "air", "Rail": "rail", "Truck (for-hire)": "truck"}
MODES = [{"id": "air", "name": "Air"}, {"id": "rail", "name": "Rail"},
         {"id": "truck", "name": "For-hire truck"}]


def blank() -> dict:
    return {"value": None, "kg": 0.0, "tkm": 0.0, "suppressed": 0,
            "modes": defaultdict(float), "groups": defaultdict(float)}


def add(acc: dict, mode: str, group: int, value, kg, tkm) -> None:
    if value is None:
        acc["suppressed"] += 1
    else:
        acc["value"] = (acc["value"] or 0.0) + value
        acc["modes"][mode] += value
        acc["groups"][group] += value
    acc["kg"] += kg or 0.0
    acc["tkm"] += tkm or 0.0


def aggregate(cfaf: dict, year: int) -> tuple[dict, dict]:
    """({(a, b) a < b: pair sums}, {(zone, other or 'within'): value}) for domestic zone pairs;
    `other` is a zone id or a foreign zone id."""
    chars = cfaf["characteristics"]
    vi, wi, ti = chars.index("Value"), chars.index("Weight"), chars.index("Tonne-kilometres")
    modes = [MODE_IDS[m] for m in cfaf["modes"]]
    pairs: dict[tuple, dict] = defaultdict(blank)
    totals: dict[tuple, float] = defaultdict(float)
    for y, o, d, m, g, *vals in cfaf["flows"]:
        if y != year:
            continue
        v = vals[vi]
        totals[(o, "within" if o == d else d)] += v or 0.0
        if o != d:
            totals[(d, o)] += v or 0.0
            add(pairs[(min(o, d), max(o, d))], modes[m], g, v, vals[wi], vals[ti])
    return pairs, totals


def route_fields(acc: dict) -> dict:
    """The published numbers of one pair: million CAD, thousand tonnes, million tonne-km, value
    shares by mode, top commodity group index."""
    value = acc["value"]
    return {"value_mcad": None if value is None else round(value / 1e6, 1),
            "tonnes_k": round(acc["kg"] / 1e6, 1), "tkm_m": round(acc["tkm"] / 1e6, 1),
            "modes": {m["id"]: round(acc["modes"][m["id"]] / value, 4) if value else 0.0
                      for m in MODES},
            "top_mode": max(MODES, key=lambda m: acc["modes"][m["id"]])["id"],
            "top_commodity": max(acc["groups"], key=acc["groups"].get) if acc["groups"] else None,
            "suppressed": acc["suppressed"], "lower_bound": acc["suppressed"] > 0}
