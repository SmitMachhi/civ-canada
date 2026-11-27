"""Division lenses: census-division figures spread to hexes by the people of each division in the
hex, with their metadata and caveats.

Helper module (no build()): lenses.py appends division_lenses() after its own lenses; divisions.py
reads division_metrics() so a lens and its divisions.json column agree.
"""

from __future__ import annotations

from collections import Counter

from ..core.store import load_interim
from .division_faith import categories, faith_figures
from .division_fields import division_figures
from .division_health import INDICATORS, convert, wellbeing
from .division_meta import FAITH_TRADITION, LENSES, OMITTED, wellbeing_description

SOURCES = ["profile_divisions", "education_divisions", "commute_divisions", "census_religion",
           "cchs_health", "health_regions_2023"]
ROUND = {"cad": 0, "pct": 3, "years": 1, "minutes": 1, "float": 1}


def division_metrics(cduids: list[str]) -> tuple[dict, dict, list]:
    """cduid -> every L6 figure; the wellbeing stats; the faith categories."""
    src = {s: load_interim(s) for s in SOURCES}
    figs = division_figures(cduids, src["profile_divisions"], src["education_divisions"],
                            src["commute_divisions"])
    health = convert(src["cchs_health"], src["health_regions_2023"], cduids)
    index, stats = wellbeing(health)
    faith = faith_figures(src["census_religion"], cduids)
    for c in cduids:
        figs[c].update({**health[c], **faith[c], "wellbeing": index[c]})
    return figs, stats, categories(src["census_religion"], cduids)


def mixes(world: dict, pops: list, small: dict) -> list:
    """Per cell: {division index: people of that division in the cell}, or None."""
    samples = world["division_samples"]
    hits = Counter(k for s in samples for k in s if k >= 0)
    out = [None] * len(samples)
    for i, s in enumerate(samples):
        w = {k: pops[k] * n / hits[k] for k, n in Counter(x for x in s if x >= 0).items()
             if pops[k]}
        for k in small.get(i, []):
            w[k] = w.get(k, 0) + pops[k]
        out[i] = w or None
    return out


def spread(mix: list, vals: list, nd: int) -> list:
    """Population-weighted mean of the cell's divisions with a value."""
    out = []
    for w in mix:
        known = [(vals[k], p) for k, p in (w or {}).items() if vals[k] is not None]
        tot = sum(p for _, p in known)
        v = round(sum(v * p for v, p in known) / tot, nd) if tot else None
        out.append(int(v) if v is not None and nd == 0 else v)
    return out


def spread_category(mix: list, pops: list, counts: list, cats: list[str]) -> list:
    """The category with the most people after splitting each division's counts like its people."""
    out = []
    for w in mix:
        tally = Counter()
        for k, p in (w or {}).items():
            for j, c in enumerate(cats):
                tally[j] += (counts[k][c] or 0) * p / pops[k]
        best = max(tally, key=tally.get, default=None)
        out.append(best if best is not None and tally[best] > 0 else None)
    return out


def division_lenses(world: dict, pops: list, small: dict) -> tuple[list, list]:
    """The L6 lenses in LENSES order, and the omitted upstream lenses."""
    cduids = world["divisions"]
    religion = load_interim("census_religion")
    figs, stats, cats = division_metrics(cduids)
    mix = mixes(world, pops, small)
    out = []
    for meta in LENSES:
        lens = {**meta}
        key = lens.pop("column")
        if lens["format"] == "category":
            ids = [c["id"] for c in cats]
            counts = [religion["divisions"][c] for c in cduids]
            lens.update(FAITH_TRADITION(cats), values=spread_category(mix, pops, counts, ids))
        else:
            vals = [figs[c][key] for c in cduids]
            lens["values"] = spread(mix, vals, ROUND[lens["format"]])
        if lens["id"] == "wellbeing":
            period = load_interim("cchs_health")["period"]
            lens["description"] = wellbeing_description(stats, period)
            lens["estimate"] = ["health_regions", "division_spread"]
        out.append(lens)
    assert set(INDICATORS) <= set(figs[cduids[0]])
    return out, OMITTED
