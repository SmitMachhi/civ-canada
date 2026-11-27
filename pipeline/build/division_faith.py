"""Religion by census division (2021 Census, self-reported, private households): the share that
reports a religion, and the published religion group with the most people.

Helper module (no build()): used by division_lenses.py and divisions.py. The groups are the 23 of
census_religion below its total that are not the "christian" aggregate or "no religion".
"""

from __future__ import annotations

from .division_fields import share

NONE, TOTAL, AGGREGATE = "no_religion_and_secular_perspectives", "total", "christian"
# Category colours, given to the categories in the source's group order (a palette, not data).
PALETTE = ["#e3b23c", "#4f7cc0", "#c8643b", "#8a5bb5", "#2f9e95", "#6aa84f", "#d0508a", "#b0763a",
           "#5fa8e0", "#a5649c", "#7a8f3a", "#e07b54", "#3a6ad0", "#c9a45c", "#5f9a7a", "#9a6ac4",
           "#d4ce62", "#80201a", "#2a7fc1", "#7cc29a", "#c45a7a", "#8a9a5b", "#9a9aa8"]


def groups(religion: dict) -> list[dict]:
    return [g for g in religion["groups"] if g["id"] not in (TOTAL, AGGREGATE, NONE)]


def faith_share(row: dict) -> float | None:
    """Residents reporting a religion: 1 - no religion / total."""
    none = share(row[NONE], row[TOTAL])
    return None if none is None else round(1 - none, 4)


def largest(row: dict, ids: list[str]) -> str | None:
    """The group with the most people; null when a count is withheld or nobody reports one."""
    vals = [row[i] for i in ids]
    if None in vals or not any(vals):
        return None
    return ids[vals.index(max(vals))]


def categories(religion: dict, cduids: list[str]) -> list[dict]:
    """The groups that are largest in at least one division, in the source's order."""
    ids = [g["id"] for g in groups(religion)]
    winners = {largest(religion["divisions"][c], ids) for c in cduids}
    cats = [g for g in groups(religion) if g["id"] in winners]
    return [{"id": g["id"], "name": g["name"], "color": PALETTE[k]} for k, g in enumerate(cats)]


def faith_figures(religion: dict, cduids: list[str]) -> dict:
    """cduid -> {faith, faith_tradition}."""
    ids = [g["id"] for g in groups(religion)]
    return {c: {"faith": faith_share(religion["divisions"][c]),
                "faith_tradition": largest(religion["divisions"][c], ids)} for c in cduids}
