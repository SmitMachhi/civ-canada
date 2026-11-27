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


def competition(values: dict) -> dict:
    """{key: rank} for every key whose value is not None (1 = highest, ties share a rank)."""
    have = sorted(v for v in values.values() if v is not None)
    return {k: len(have) - bisect_right(have, v) + 1
            for k, v in values.items() if v is not None}
