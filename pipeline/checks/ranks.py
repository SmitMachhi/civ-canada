"""Standard competition ranks (nation.json rules.ranks), shared by the city and province checks."""

from __future__ import annotations

from bisect import bisect_right


def competition_errors(pairs: list[tuple]) -> list:
    """pairs: (rank, value, id) of the ranked rows. The ids whose rank is not 1 + the number of
    strictly greater values (1 = highest; equal values share a rank, the next one skips)."""
    have = sorted(v for _, v, _ in pairs)
    return [i for rk, v, i in pairs if rk != len(have) - bisect_right(have, v) + 1]
