"""cities.json `ranks` and `peers`, and the GDP rank rule nation.json carries.

Helper module (no build()): used by cities.py. A city whose GDP is an estimate (row flag
`estimates.gdp`, docs/DATA_CONTRACTS.md "Estimates") is shown with its mark but never ranked on
GDP or anything derived from it: those ranks are among the cities with a published figure only,
and the estimated cities' ranks are null.
"""

from __future__ import annotations

import math

PEERS = 5
GDP_KEYS = ["gdp", "gdp_per_capita", "gold"]  # ranks on GDP or derived from it
GDP_RANKS = {"keys": GDP_KEYS, "unranked": "not ranked: estimate"}
GDP_RANK_RULE = (
    "GDP ranks: every rank, medal, leaderboard, top list, peer comparison and table order on GDP "
    "or on anything derived from it (GDP per person, share of Canada's GDP, the Gold yield) is "
    "among the cities with a published GDP only. A city whose GDP is an estimate shows the value "
    f"with its estimate mark but has no rank (\"{GDP_RANKS['unranked']}\"); in a table sorted by "
    "such a measure it comes after the ranked cities.")


def value(c: dict, key: str):
    if key == "gdp_per_capita":
        return c["gdp"] / c["population"] if c["gdp"] is not None else None
    if key in ("population", "gdp", "growth"):
        return c[key]
    return c["yields"][key]


def add_ranks(cities: list[dict], keys: list[str]) -> None:
    """ranks: 1 = highest, null where the value is null and, for GDP_KEYS, where the GDP is an
    estimate. Equal values keep population order. peers: the PEERS closest in population."""
    for c in cities:
        c["ranks"] = {}
    for key in keys:
        def ranked(c):
            return value(c, key) is not None and not (
                key in GDP_KEYS and (c.get("estimates") or {}).get("gdp"))
        have = [c for c in cities if ranked(c)]
        have.sort(key=lambda c: -value(c, key))  # stable: ties keep population order
        for r, c in enumerate(have, 1):
            c["ranks"][key] = r
        for c in cities:
            c["ranks"].setdefault(key, None)
    for i, c in enumerate(cities):
        lp = math.log(c["population"])
        near = sorted((abs(math.log(o["population"]) - lp), j)
                      for j, o in enumerate(cities) if j != i)
        c["peers"] = [cities[j]["id"] for _, j in near[:PEERS]]
