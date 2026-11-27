"""Disaster events per census division, from the Canadian Disaster Database (`cdd`): each event
counted once, in the division holding its published point, when its published place is that point.

Helper module (no build()): division_lenses.division_metrics adds the `disasters` figure and the
lens text comes from describe(). Rule (`where`): an event counts when (1) the database publishes it
as a POINT, not an area; (2) the point falls inside a division's 2021 boundary; (3) its PLACE text
names a CGNDB populated place (city, town, village, municipality, hamlet or unincorporated area;
accents and case folded, whole words) whose official point is within NEAR_KM of the published
point. Test (3) leaves out the database's regional points ("Prairie Provinces" at 105°W 50°N,
"Canada" in Toronto): their place names no place near them. Nothing is moved or guessed: an event
that fails a test is not counted. An event naming several places counts once, at its one point.
"""

from __future__ import annotations

import math
import re
import unicodedata
from collections import Counter

from ..core.geo import CANADA_ALBERS, Albers, Shape, ShapeIndex
from .ownership import HEX_RADIUS_KM

NEAR_KM = HEX_RADIUS_KM
REASONS = {"area": "published as an area", "outside": "whose point lies in no 2021 census "
           "division (abroad, offshore or on water)", "unnamed": "whose place names no populated "
           f"place within {NEAR_KM:g} km of its point (regional points such as one for the "
           "Prairie Provinces)"}


def fold(text: str) -> list[str]:
    plain = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", " ", plain).split()


def gazetteer(places: list[dict], proj) -> dict[str, list[tuple[float, float]]]:
    """Folded populated-place name -> its official points (km)."""
    out: dict[str, list] = {}
    for p in places:
        out.setdefault(" ".join(fold(p["name"])), []).append(proj(p["lon"], p["lat"]))
    return out


def named_near(place: str, pt: tuple[float, float], names: dict, longest: int) -> bool:
    """True when some run of whole words of `place` is a populated place within NEAR_KM of pt."""
    words = fold(place)
    runs = (" ".join(words[i:i + n]) for n in range(1, longest + 1)
            for i in range(len(words) - n + 1))
    return any(math.dist(q, pt) <= NEAR_KM for run in runs for q in names.get(run, ()))


def where(e: dict, idx: ShapeIndex, names: dict, longest: int, proj) -> int | str:
    """The index of the division the event counts in, or the REASONS key it does not."""
    if e["point"] is None:
        return "area"
    pt = proj(*e["point"])
    k = idx.locate(*pt)
    if k < 0:
        return "outside"
    return k if named_near(e["place"], pt, names, longest) else "unnamed"


def counts(events: list[dict], places: list[dict], rings_of: dict, cduids: list[str]):
    """({cduid: events counted there}, the summary describe() states)."""
    proj = Albers(**CANADA_ALBERS)
    idx = ShapeIndex([Shape([[proj(*p) for p in r] for r in rings_of[c]]) for c in cduids], 60)
    names = gazetteer(places, proj)
    longest = max(len(n.split()) for n in names)
    out, left, kept = dict.fromkeys(cduids, 0), Counter(), []
    for e in events:
        k = where(e, idx, names, longest, proj)
        if isinstance(k, str):
            left[k] += 1
        else:
            out[cduids[k]] += 1
            kept.append(e)
    starts = sorted(e["start"] for e in kept) or [None]
    return out, {"events": len(events), "counted": len(kept), "left": dict(left),
                 "first": starts[0], "last": starts[-1],
                 "groups": sorted({e["group"] for e in kept}),
                 "categories": sorted({e["category"] for e in kept})}


def describe(s: dict) -> tuple[str, str]:
    """(description, note) of the disasters lens, from counts()'s summary."""
    left = "; ".join(f"{s['left'][k]:,} {REASONS[k]}" for k in REASONS if s["left"].get(k))
    desc = (f"Events of the Canadian Disaster Database (Public Safety Canada) that started "
            f"between {s['first'][:4]} and {s['last']}, of every category "
            f"({', '.join(s['categories'])}) and group ({', '.join(s['groups'])}), each counted "
            "once in the census division holding the point the database publishes for it, when "
            "its published place names a populated place of the Canadian Geographical Names "
            f"Database within {NEAR_KM:g} km of that point. An event naming several places counts "
            f"once, at that one point. {s['counted']:,} of the {s['events']:,} events are "
            f"counted. Not counted: {left}. A 0 means no event located in the division. A count "
            "of published events, not an estimate.")
    note = (f"Located events only ({s['counted']:,} of {s['events']:,}); the database ends in "
            f"{s['last'][:4]}.")
    return desc, note
