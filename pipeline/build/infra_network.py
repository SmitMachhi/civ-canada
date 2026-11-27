"""Roads and railways of CanVec 1:1M rasterised onto hex links, with their Canadian classes.

Helper module (no build()): used by infrastructure.py.
"""

from __future__ import annotations

import re
from collections import Counter, defaultdict

from .hexlinks import line_links

HIGHWAY = {"Freeway", "Expressway-Highway"}  # CanVec road classes (rdcls_en)
ROAD_CLASSES = [{"id": "nhs", "name": "National Highway System"},
                {"id": "highway", "name": "Freeway or expressway-highway"}]
RAIL_TIERS = [{"id": "main", "name": "Main line"}, {"id": "other", "name": "Other line"}]

RULES = {
    "roads": "CanVec 1:1M road segments in Canada, sampled every 4 km and snapped to hex-centre "
             "links. Class 0: every segment on the National Highway System. Class 1: every other "
             "segment CanVec classes as a freeway or an expressway-highway, where no National "
             "Highway System link joins the same two hexes. Winter roads, local and major roads "
             "are left out. The network dates from CanVec's 2019 file; newer roads are missing.",
    "rail": "CanVec 1:1M track segments in Canada, sampled every 4 km and snapped to "
            "hex-centre links. Tier 0: lines CanVec classes as main lines. Tier 1: every other "
            "line (connecting lines, short lines, commuter and tourist railways). CanVec carries "
            "no traffic figures.",
}


def road_class(r: dict) -> int | None:
    if r["nhs"]:
        return 0
    return 1 if r["cls"] in HIGHWAY else None


def route_name(r: dict) -> str | None:
    """The segment's route name, else 'Route <first number>' as CanVec numbers it."""
    if r["name"]:
        return r["name"]
    return f"Route {r['routes'][0]}" if r["routes"] else None


def route_key(name: str) -> tuple:
    digits = re.findall(r"\d+", name)
    return (not name.startswith("Route"), int(digits[0]) if digits else 9999, name)


def keep(owner: list, a: int, b: int) -> bool:
    """A link with one end on Canadian land and none on foreign land."""
    return (owner[a] >= 0 or owner[b] >= 0) and owner[a] != -2 and owner[b] != -2


def build_roads(grid, proj, owner, segments: list[dict]) -> list[list]:
    """[a, b, class, route name or null] per link, the best class winning."""
    cls_of: dict[tuple, int] = {}
    names: dict[tuple, Counter] = defaultdict(Counter)
    for r in segments:
        cls = road_class(r)
        if cls is None:
            continue
        name = route_name(r)
        for line in r["lines"]:
            for link in line_links(grid, proj, line):
                if not keep(owner, *link):
                    continue
                if cls < cls_of.get(link, 9):
                    cls_of[link] = cls
                    names[link].clear()
                if cls == cls_of[link] and name:
                    names[link][name] += 1
    return [[a, b, cls, min(names[(a, b)], key=route_key) if names[(a, b)] else None]
            for (a, b), cls in sorted(cls_of.items())]


def build_rail(grid, proj, owner, tracks: list[dict]) -> list[list]:
    """[a, b, tier] per link, the best tier winning."""
    tier_of: dict[tuple, int] = {}
    for t in tracks:
        tier = 0 if t["cls"] == "Main" else 1
        for line in t["lines"]:
            for link in line_links(grid, proj, line):
                if keep(owner, *link):
                    tier_of[link] = min(tier, tier_of.get(link, 9))
    return [[a, b, t] for (a, b), t in sorted(tier_of.items())]
