"""Per-division figures from the 2021 Census, shared by the division lenses and divisions.json.

Helper module (no build()): used by division_lenses.py and divisions.py. Formulas:
docs/DATA_CONTRACTS.md "Division lenses (L6)". A null input makes the figure null.
"""

from __future__ import annotations

FRENCH = ("383", "705", "707", "708")   # French alone, or with English and/or other languages
BACHELORS = "Bachelor's degree or higher"
EDU_TOTAL = "Total - Highest certificate, diploma or degree"
ALL_MODES = "Total - Main mode of commuting"


def share(part, whole, nd: int = 4) -> float | None:
    return None if part is None or not whole else round(part / whole, nd)


def summed(vals) -> int | None:
    vals = list(vals)
    return None if None in vals else sum(vals)


def profile_figures(p: dict) -> dict:
    """The Census Profile figures of one division (codes of profile_divisions)."""
    low = p["331"]
    return {"land_km2": p["7"], "income": p["229"], "home_value": p["1474"],
            "low_income": None if low is None else round(low / 100, 4),
            "median_age": p["40"], "immigrants": share(p["1515"], p["1513"]),
            "french": share(summed(p[c] for c in FRENCH), p["379"]),
            "indigenous": share(p["1389"], p["1388"]),
            "homeownership": share(p["1401"], p["1400"])}


def bachelors(area: dict) -> float | None:
    """Adults 25+ (the table's 25-64 and 65+ groups) with a bachelor's degree or higher."""
    return share(summed(a[BACHELORS] for a in area.values()),
                 summed(a[EDU_TOTAL] for a in area.values()))


def division_figures(cduids: list[str], profile: dict, education: dict, commute: dict) -> dict:
    """cduid -> {key: value} for the census figures (faith and health are added elsewhere)."""
    out = {}
    for c in cduids:
        out[c] = {**profile_figures(profile["divisions"][c]),
                  "bachelors": bachelors(education["divisions"][c]),
                  "commute": commute["divisions"][c]["average_minutes"][ALL_MODES]}
    return out
