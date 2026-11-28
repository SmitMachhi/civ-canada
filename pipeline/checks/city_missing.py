"""The `missing` field of one city."""

from __future__ import annotations

from .report import Report, is_num


def check_missing(r: Report, what: str, c: dict) -> None:
    """missing: a dict; gdp_per_capita's reason exactly when GDP is present without GDP per
    person (the two sides of the same null)."""
    missing = c.get("missing")
    if not isinstance(missing, dict):
        r.fail(f"{what}: missing must be a dict, got {missing!r}"[:200])
        return
    reason = missing.get("gdp_per_capita")
    has_gdp, no_pc = is_num(c.get("gdp")), c.get("gdp_per_capita") is None
    if has_gdp and no_pc:
        if not (isinstance(reason, str) and reason.strip()):
            r.fail(f"{what}: missing.gdp_per_capita must be a non-empty reason when GDP is "
                   f"present without GDP per person, got {reason!r}"[:200])
    elif reason:
        r.fail(f"{what}: missing.gdp_per_capita must be empty unless GDP is present without "
               f"GDP per person, got {reason!r}"[:200])
