"""One area's citizen rows: flat records from the source interims, category counts and shares,
icon figures by largest remainder, and the specialists against Canada.

Helper module (no build()): used by citizens.py. Rules: citizen_groups and the `rule` block.
"""

from __future__ import annotations

import math

from .citizen_groups import FIGURES, GROUPS, TOTALS

SPECIALIST_HIGH, SPECIALIST_LOW, MIN_SHARE = 1.5, 0.67, 0.01
MAX_HIGH, MAX_LOW = 4, 2
RULE = {"specialist_high": SPECIALIST_HIGH, "specialist_low": SPECIALIST_LOW,
        "min_share": MIN_SHARE, "max_high": MAX_HIGH, "max_low": MAX_LOW,
        "text": f"A specialist is a category whose share of the city is at least "
                f"{SPECIALIST_HIGH:g} times Canada's (up to {MAX_HIGH}, strongest first) or at "
                f"most {SPECIALIST_LOW:g} times (up to {MAX_LOW}); categories under "
                f"{MIN_SHARE:.0%} both in the city and in Canada are skipped."}


def largest_remainder(values: dict[str, float], n: int) -> dict[str, int]:
    """Whole counts summing exactly to n, proportional to `values` (Hamilton's method). Ties in
    the remainders go to the larger value, then to the earlier key."""
    keys = list(values)
    vals = [max(0.0, float(values[k])) for k in keys]
    total = sum(vals)
    if total <= 0:
        return {k: 0 for k in keys}
    quotas = [v * n / total for v in vals]
    base = [math.floor(q) for q in quotas]
    order = sorted(range(len(keys)), key=lambda i: (-(quotas[i] - base[i]), -vals[i], i))
    for i in order[:n - sum(base)]:
        base[i] += 1
    return dict(zip(keys, base))


def summed(rec: dict, keys: list[str]) -> int | None:
    vals = [rec[k] for k in keys]
    return None if None in vals else sum(vals)


def education(rec: dict) -> dict:
    """Adults 25 and over: the two published age groups added level by level."""
    groups = list(rec)
    return {lv: summed({a: rec[a][lv] for a in groups}, groups) for lv in rec[groups[0]]}


def commute(rec: dict, profile: dict) -> dict:
    home, modes = profile["2594"], rec["commuters"]
    total = modes["Total - Main mode of commuting"]
    return {**modes, "Worked at home": home, "total": None if home is None else total + home}


def row(name: str, rec: dict | None) -> dict | None:
    """Counts, shares and figures of one row; null when the area has no record or a member or
    the total is null."""
    if rec is None or not rec[TOTALS[name]]:
        return None
    total = rec[TOTALS[name]]
    counts = {}
    for g in GROUPS[name]:
        plus, minus = summed(rec, g["_plus"]), summed(rec, g["_minus"])
        if plus is None or minus is None:
            return None
        # The true difference, never clamped: a NOC broad category less its management (TEER 0)
        # major group, or born in Canada less born in this province. Both cells are randomly
        # rounded, so a small one could fall below 0; check_citizens lists any such case.
        counts[g["key"]] = plus - minus
    out = {"total": total, "counts": counts,
           "shares": {k: round(v / total, 3) for k, v in counts.items()}}
    if name in FIGURES:
        out["figures"] = largest_remainder(counts, FIGURES[name])
    return out


def specialists(rows: dict, nat: dict) -> list[dict]:
    hi, lo = [], []
    for name, r in rows.items():
        if not r or not nat[name]:
            continue
        b = nat[name]
        for k, n in r["counts"].items():
            s, ns = n / r["total"], b["counts"][k] / b["total"]
            if not ns or (s < MIN_SHARE and ns < MIN_SHARE):
                continue
            item = {"row": name, "key": k, "share": round(s, 3), "national": round(ns, 3),
                    "ratio": round(s / ns, 2)}
            if s / ns >= SPECIALIST_HIGH:
                hi.append(item)
            elif s / ns <= SPECIALIST_LOW:
                lo.append(item)
    hi.sort(key=lambda x: -x["ratio"])
    lo.sort(key=lambda x: x["ratio"])
    return hi[:MAX_HIGH] + lo[:MAX_LOW]


def area_rows(recs: dict, median: float | None) -> dict:
    """recs: row name -> flat record (or None). Adds each row's headline share."""
    rows = {name: row(name, recs[name]) for name in GROUPS}
    if rows["age"]:
        rows["age"]["median"] = median
    if rows["education"]:
        rows["education"]["bachelors_plus"] = round(
            recs["education"]["Bachelor's degree or higher"] / rows["education"]["total"], 4)
    for name, key in (("origin", "immigrant"), ("birthplace", "born_in_province")):
        if rows[name]:
            rows[name][key] = rows[name]["shares"][key]
    return rows
