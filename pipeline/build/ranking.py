"""Standard competition ranking, shared by the city and province ranks.

Helper module (no build()). 1 = the highest value; equal values share a rank and the next rank
skips (1, 2, 2, 4). Census counts are randomly rounded to a multiple of 5, so ties are common;
values are compared exactly as stored.
"""

from __future__ import annotations

from bisect import bisect_right

RULE = ("Ranks: 1 = the highest value among the areas that have one. Equal values share a rank "
        "and the next rank skips (standard competition ranking: 1, 2, 2, 4). Census counts are "
        "randomly rounded to a multiple of 5, so ties are common.")

UNRANKED = "not ranked: estimate"
ESTIMATE_RULE = (
    "Estimates are not ranked: a value flagged as an estimate (a city's GDP outside the metro "
    "areas Statistics Canada publishes, and every measure derived from it; a census division "
    "figure converted from health regions; any field or row carrying an estimate mark) is shown "
    "with its mark but has no rank "
    f"(\"{UNRANKED}\"), takes no medal and tops no list; in a table sorted by it, it comes "
    "after the ranked rows.")


def competition(values: dict) -> dict:
    """{key: rank} for every key whose value is not None (1 = highest, ties share a rank)."""
    have = sorted(v for v in values.values() if v is not None)
    return {k: len(have) - bisect_right(have, v) + 1
            for k, v in values.items() if v is not None}
