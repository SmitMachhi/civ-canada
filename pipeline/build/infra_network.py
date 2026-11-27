"""Roads and railways of CanVec 1:1M rasterised onto hex links, with their Canadian classes.

Helper module (no build()): used by infrastructure.py.
"""

from __future__ import annotations

import re
from collections import Counter, defaultdict

from .hexlinks import line_links
from .shorelinks import onshore, true_ends

# Class 0: the NHS flag (isnathi_en) or a freeway (rdcls_en); class 1: a multi-lane highway
# (rdsc_en). CanVec 1:1M leaves Ontario's 401 and QEW off the NHS flag but classes them freeways.
FREEWAY, MULTI_LANE = "Freeway", "Multi Lane Highway"
# Tier 1 rail: other lines of these owner classes (owncls_en); short lines and tourist
# railways are left out.
RAIL_OWNERS = {"Class 1 Carrier", "Passenger Carrier", "Commuter Rail"}
ROAD_CLASSES = [{"id": "nhs", "name": "National Highway System or freeway"},
                {"id": "highway", "name": "Other multi-lane highway"}]
RAIL_TIERS = [{"id": "main", "name": "Main line"},
              {"id": "other", "name": "Other Class 1, passenger or commuter line"}]

RULES = {
    "roads": "CanVec 1:1M road segments in Canada, sampled every 4 km and snapped to hex-centre "
             "links. Class 0: every segment on the National Highway System and every freeway "
             "(CanVec 1:1M leaves Ontario's 401 and QEW off its National Highway System flag). "
             "Class 1: every other segment CanVec ranks as a multi-lane highway, where no class 0 "
             "link joins the same two hexes; the map draws it only when zoomed in. Other "
             "expressway-highways, principal and secondary highways, winter, major and local "
             "roads are left out. The network dates from CanVec's 2019 "
             "file; newer roads are missing. Where a road steps into lake or sea hexes along a "
             "shore, it "
             "follows the nearest chain of land hexes instead, and a stub that ends on water is "
             "dropped unless the road really ends there.",
    "rail": "CanVec 1:1M track segments in Canada, sampled every 4 km and snapped to "
            "hex-centre links. Tier 0: lines CanVec classes as main lines. Tier 1: every other "
            "line owned by a Class 1 carrier, a passenger carrier or a commuter railway, where "
            "no main line joins the same two hexes; the map draws it only when zoomed in. "
            "Short-line, regional and tourist railways are left out. CanVec carries no traffic "
            "figures. Lines are kept on land along shores the same way as roads.",
}


def road_class(r: dict) -> int | None:
    if r["nhs"] or r["cls"] == FREEWAY:
        return 0
    return 1 if r["rank"] == MULTI_LANE else None


def route_name(r: dict) -> str | None:
    """The segment's route name, else 'Route <first number>' as CanVec numbers it."""
    if r["name"]:
        return r["name"]
    return f"Route {r['routes'][0]}" if r["routes"] else None


def route_key(name: str) -> tuple:
    digits = re.findall(r"\d+", name)
    return (not name.startswith("Route"), int(digits[0]) if digits else 9999, name)


def keep(owner: list, a: int, b: int) -> bool:
    """A link with no end on foreign land (shorelinks.onshore then keeps it on Canadian land)."""
    return owner[a] != -2 and owner[b] != -2


def build_roads(grid, proj, owner, segments: list[dict]) -> list[list]:
    """([a, b, class, route name or null] per link, the best class winning; water hexes where a
    road really ends)."""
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
    offshore = onshore(grid, owner, cls_of, names, true_ends(grid, proj, segments))
    return [[a, b, cls, min(names[(a, b)], key=route_key) if names[(a, b)] else None]
            for (a, b), cls in sorted(cls_of.items())], offshore


def rail_tier(t: dict) -> int | None:
    if t["cls"] == "Main":
        return 0
    return 1 if t["owner_cls"] in RAIL_OWNERS else None


def build_rail(grid, proj, owner, tracks: list[dict]) -> list[list]:
    """([a, b, tier] per link, the best tier winning; water hexes where a line really ends)."""
    tier_of: dict[tuple, int] = {}
    for t in tracks:
        tier = rail_tier(t)
        if tier is None:
            continue
        for line in t["lines"]:
            for link in line_links(grid, proj, line):
                if keep(owner, *link):
                    tier_of[link] = min(tier, tier_of.get(link, 9))
    offshore = onshore(grid, owner, tier_of, None, true_ends(grid, proj, tracks))
    return [[a, b, t] for (a, b), t in sorted(tier_of.items())], offshore
