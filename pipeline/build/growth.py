"""Population growth between the 2016 and 2021 censuses, both counted on 2021 boundaries.

Helper module (no build()): used by cities.py and provinces.py.

growth = population(2021) / population(2016) - 1 over growth_years = [2016, 2021]. The Census
Profile publishes the 2016 count adjusted to the 2021 boundaries of every area, so there is no
border change between the two years. Growth is null (never a guess) when a count is missing, or
when |growth| > MAX_GROWTH, a sanity cap: no CMA, CA, province or territory gained or lost a
quarter of its people between the 2016 and 2021 censuses (the fastest, Squamish, grew 21.8%).
"""

from __future__ import annotations

MAX_GROWTH = 0.25
YEARS = [2016, 2021]


def rate(latest: float | None, earlier: float | None) -> float | None:
    """latest / earlier - 1, rounded; None if either is missing or |rate| > MAX_GROWTH."""
    if not latest or not earlier:
        return None
    g = latest / earlier - 1
    return round(g, 4) if abs(g) <= MAX_GROWTH else None


def growth(rec: dict) -> dict:
    """{growth, growth_years} of one Census Profile record."""
    return {"growth": rate(rec.get("1"), rec.get("2")), "growth_years": YEARS}
