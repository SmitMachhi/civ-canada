"""Health survey shares (CCHS, by health region) converted to census divisions with the published
health-region correspondence, and the wellbeing index on them.

Helper module (no build()): used by division_lenses.py, divisions.py and division_provider.py.
Rule (by_division): a division takes the mean of its health regions' values weighted by its 2021
population in each; regions with no value are left out; a division whose regions with a value
hold less than half of its people is null.
"""

from __future__ import annotations

import statistics

# divisions.json column -> CCHS indicator id (all "higher is worse")
INDICATORS = {"health_fair_poor": "perceived_health_fair_or_poor",
              "mental_fair_poor": "perceived_mental_health_fair_or_poor",
              "mood_disorder": "mood_disorder"}


def region_value(cchs: dict, hruid: str, ind: str) -> float | None:
    row = cchs["regions"].get(hruid)
    pct = row and row["values"][ind]["pct"]
    return None if pct is None else pct / 100


def by_division(values: dict, corr: dict, cduids: list[str]) -> dict:
    """cduid -> share or None from {2023 hruid: share or None}, by the population-weighted rule
    over the published (health region, division) 2021 populations of `corr`."""
    parts: dict[str, list] = {c: [] for c in cduids}
    for hruid, cduid, pop in corr["divisions"]:
        if pop:
            parts[cduid].append((hruid, pop))
    out = {}
    for c in cduids:
        known = [(values.get(h), p) for h, p in parts[c]]
        known = [(v, p) for v, p in known if v is not None]
        weight = sum(p for _, p in known)
        enough = weight and weight >= sum(p for _, p in parts[c]) / 2
        out[c] = round(sum(v * p for v, p in known) / weight, 4) if enough else None
    return out


def convert(cchs: dict, corr: dict, cduids: list[str]) -> dict:
    """cduid -> {column: share or None} for the CCHS indicators."""
    out: dict = {c: {} for c in cduids}
    for col, ind in INDICATORS.items():
        values = {h: region_value(cchs, h, ind) for h in cchs["regions"]}
        for c, v in by_division(values, corr, cduids).items():
            out[c][col] = v
    return out


def coverage(cchs: dict) -> str:
    """Who the survey leaves out, as the table's own coverage note states it."""
    c = cchs["coverage"]
    return f"Table {c['table']}, note {c['note']}: {c['text']}"


def provider_coverage(hp: dict, cchs: dict) -> str:
    """The provider table's coverage note, or, as it states none, the survey's newer table's."""
    if hp.get("coverage"):
        return coverage(hp)
    return ("The provider table's own notes do not say who the survey leaves out. The same "
            f"survey's newer table states it, for {cchs['period']}: " + coverage(cchs))


def wellbeing(health: dict) -> tuple[dict, dict]:
    """cduid -> 100 - 10 * mean z over the three shares (z against the unweighted mean and SD of
    the divisions that have all three), and the {column: (mean, sd)} used."""
    full = [r for r in health.values() if None not in r.values()]
    stats = {col: (statistics.mean(r[col] for r in full), statistics.pstdev(r[col] for r in full))
             for col in INDICATORS}
    out = {}
    for c, r in health.items():
        if None in r.values():
            out[c] = None
            continue
        z = [(r[col] - m) / sd for col, (m, sd) in stats.items()]
        out[c] = round(100 - 10 * statistics.mean(z), 1)
    return out, stats
