"""Disaster events per census division, from the Canadian Disaster Database (`cdd`): each event
counted once, in the division holding its published point, when its published place is that point.

Helper module (no build()): division_lenses.division_metrics adds the `disasters` figure and the
lens text comes from describe(). Rule (`where`): an event counts when (1) the database publishes it
as a POINT, not an area; (2) the point falls inside a division's 2021 boundary; (3) its PLACE text
names a CGNDB populated place (city, town, village, municipality, hamlet or unincorporated area;
accents and case folded, whole words) whose official point is within NEAR_KM of the published
point; (4) the PLACE is not just the name of a province or territory (`sgc_2021`: "Quebec" would
pass (3) at Québec City). Tests (3) and (4) leave out the database's regional points ("Prairie
Provinces" at 105°W 50°N, "Canada" in Toronto). Nothing is moved or guessed: an event that fails
a test is not counted, even a port whose point lies just off the outline ("shore"). An event
naming several places counts once, at its one point.
"""

from __future__ import annotations

import math
import re
import unicodedata
from collections import Counter

from ..core.geo import CANADA_ALBERS, Albers, Shape, ShapeIndex
from .ownership import HEX_RADIUS_KM

NEAR_KM = HEX_RADIUS_KM
REASONS = {
    "area": "published as an area",
    "outside": "whose point lies in no 2021 census division and whose place names no populated "
    f"place within {NEAR_KM:g} km (abroad, offshore or on lakes and rivers)",
    "shore": "whose place is named within that distance but whose point lies just off every "
    "2021 division outline (shore towns and ports; points are not moved)",
    "province": "whose place is only the name of a province or territory",
    "unnamed": "whose place names no populated place within that distance of its point "
    "(regional points such as one for the Prairie Provinces, rivers, mines and other features)",
}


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


def where(e: dict, g: dict) -> int | str:
    """The index of the division the event counts in, or the REASONS key it does not.
    g = {proj, idx (division outlines), names, longest (gazetteer), regions (folded names of
    the provinces and territories)}."""
    if e["point"] is None:
        return "area"
    if " ".join(fold(e["place"])) in g["regions"]:
        return "province"
    pt = g["proj"](*e["point"])
    k, named = g["idx"].locate(*pt), named_near(e["place"], pt, g["names"], g["longest"])
    if k < 0:
        return "shore" if named else "outside"
    return k if named else "unnamed"


def counts(events: list[dict], places: list[dict], rings_of: dict, cduids: list[str],
           regions: list[str]):
    """({cduid: events counted there}, the summary describe() states). regions = the names of
    the provinces and territories."""
    proj = Albers(**CANADA_ALBERS)
    names = gazetteer(places, proj)
    g = {"proj": proj, "names": names, "longest": max(len(n.split()) for n in names),
         "idx": ShapeIndex([Shape([[proj(*p) for p in r] for r in rings_of[c]])
                            for c in cduids], 60),
         "regions": {" ".join(fold(r)) for r in regions}}
    out, left, kept = dict.fromkeys(cduids, 0), Counter(), []
    for e in events:
        k = where(e, g)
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
    note = (f"Located events only ({s['counted']:,} of {s['events']:,}), counted, not per person "
            f"or per area; the database ends in {s['last'][:4]}.")
    return desc, note
