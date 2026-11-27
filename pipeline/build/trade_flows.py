"""CFAF cells summed into zone pairs: value, weight and tonne-kilometres by mode and commodity
group for one year, both directions together, with a count of suppressed value cells.

Helper module (no build()): used by trade.py. A suppressed cell is null, never 0: any total that
would include one (a pair's value, weight or tonne-km, a mode's value, every mode share, a zone
total) is null. `published_mcad` is the sum of the published value cells only: it equals
`value_mcad` when nothing is suppressed, else it is a lower bound, used only to rank and size
routes. A mode with no row in the table has no value (null), never 0.
"""

from __future__ import annotations

from collections import defaultdict

MODE_IDS = {"Air": "air", "Rail": "rail", "Truck (for-hire)": "truck"}
MODES = [{"id": "air", "name": "Air"}, {"id": "rail", "name": "Rail"},
         {"id": "truck", "name": "For-hire truck"}]


def blank() -> dict:
    return {"published": None, "kg": 0.0, "tkm": 0.0, "suppressed": 0, "withheld": set(),
            "modes": {}, "groups": defaultdict(float)}


def plus(total, v):
    """total + v, where a null on either side makes the result null."""
    return None if total is None or v is None else total + v


def add(acc: dict, mode: str, group: int, value, kg, tkm) -> None:
    if value is None:
        acc["suppressed"] += 1
        acc["withheld"].add(mode)
    else:
        acc["published"] = (acc["published"] or 0.0) + value
        acc["modes"][mode] = acc["modes"].get(mode, 0.0) + value
        acc["groups"][group] += value
    acc["kg"] = plus(acc["kg"], kg)
    acc["tkm"] = plus(acc["tkm"], tkm)


def aggregate(cfaf: dict, year: int) -> tuple[dict, dict]:
    """({(a, b) a < b: pair sums}, {(zone, other or 'within'): value or null}) for domestic zone
    pairs; `other` is a zone id or a foreign zone id. A zone total with a suppressed cell is
    null."""
    chars = cfaf["characteristics"]
    vi, wi, ti = chars.index("Value"), chars.index("Weight"), chars.index("Tonne-kilometres")
    modes = [MODE_IDS[m] for m in cfaf["modes"]]
    pairs: dict[tuple, dict] = defaultdict(blank)
    totals: dict[tuple, float | None] = {}
    for y, o, d, m, g, *vals in cfaf["flows"]:
        if y != year:
            continue
        v = vals[vi]
        keys = [(o, "within")] if o == d else [(o, d), (d, o)]
        for key in keys:
            totals[key] = plus(totals.get(key, 0.0), v)
        if o != d:
            add(pairs[(min(o, d), max(o, d))], modes[m], g, v, vals[wi], vals[ti])
    return pairs, totals


def scaled(v, k: float):
    return None if v is None else round(v / k, 1)


def national_domestic(cfaf: dict, year: int, zones: dict) -> dict:
    """The domestic national value total: every value cell whose origin and destination are both
    domestic zones, each cell once (within-zone flows included). Published cells are summed,
    suppressed value cells counted; the total is withheld when any is suppressed."""
    vi = cfaf["characteristics"].index("Value")
    published = 0.0
    suppressed = 0
    for y, o, d, m, g, *vals in cfaf["flows"]:
        if y != year or o not in zones or d not in zones:
            continue
        v = vals[vi]
        if v is None:
            suppressed += 1
        else:
            published += v
    return {"published_mcad": scaled(published, 1e6), "suppressed": suppressed,
            "value_mcad": None if suppressed else scaled(published, 1e6)}


def route_fields(acc: dict) -> dict:
    """The published numbers of one pair: million CAD, thousand tonnes, million tonne-km, value
    by mode and value shares by mode (null where a cell is suppressed or no row exists), the
    largest published mode and commodity group, and `withheld_modes`: the modes with a
    suppressed value cell (a null mode not listed there has no row in the table)."""
    pub = acc["published"]
    whole = None if acc["suppressed"] else pub
    by_mode = {m["id"]: None if m["id"] in acc["withheld"] else acc["modes"].get(m["id"])
               for m in MODES}
    shares = {k: None if whole is None or v is None else round(v / whole, 4)
              for k, v in by_mode.items()}
    published = [m["id"] for m in MODES if m["id"] in acc["modes"]]
    return {"value_mcad": scaled(whole, 1e6), "published_mcad": scaled(pub, 1e6),
            "tonnes_k": scaled(acc["kg"], 1e6), "tkm_m": scaled(acc["tkm"], 1e6),
            "mode_mcad": {k: scaled(v, 1e6) for k, v in by_mode.items()}, "modes": shares,
            "top_mode": max(published, key=acc["modes"].get) if published else None,
            "top_commodity": max(acc["groups"], key=acc["groups"].get) if acc["groups"] else None,
            "suppressed": acc["suppressed"], "lower_bound": acc["suppressed"] > 0,
            "withheld_modes": [m["id"] for m in MODES if m["id"] in acc["withheld"]]}
