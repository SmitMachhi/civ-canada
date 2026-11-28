"""National parks and landmarks of wonders.json from Parks Canada's attendance file, joined by
its name key to the Parks Canada outlines and the Parks Canada properties of the Directory of
Federal Real Property.

Helper module (no build()): used by wonders.py. Rules: wonder_rules.rules().
"""

from __future__ import annotations

import math

from ..core.geo import Shape
from ..sources.parks_attendance import lookup
from .centres import area
from .residents import centroid
from .placement import nearest_land
from .wonder_rules import MARINE, N_LANDMARKS, N_PARKS, PARK_TYPES

SNAP_RINGS = 3


def outline_place(outline: dict, proj, grid, owner) -> dict | None:
    """{x, y, cell, cells} for a park outline, or None when no Canadian land is in reach."""
    rings = [[proj(lon, lat) for lon, lat in ring] for ring in outline["rings"]]
    shape = Shape(rings)
    x0, y0, x1, y1 = shape.bbox
    cells = []
    for c in range(grid.size):
        cx, cy = grid.center(*grid.col_row(c))
        if x0 <= cx <= x1 and y0 <= cy <= y1 and owner[c] >= 0 and shape.contains(cx, cy):
            cells.append(c)
    x, y = centroid(max(rings, key=area))
    cell = grid.cell_at(x, y)
    if not (cell >= 0 and owner[cell] >= 0 and shape.contains(x, y)):
        if cells:
            cell = min(cells, key=lambda c: math.dist(grid.center(*grid.col_row(c)), (x, y)))
        else:
            start = cell if cell >= 0 else grid.cell_at(*rings[0][0])
            cell = nearest_land(grid, owner, start, x, y, -1, max_rings=SNAP_RINGS)
        if cell < 0:
            return None
        x, y = grid.center(*grid.col_row(cell))
    return {"x": x, "y": y, "cell": cell, "cells": cells or None}


def in_province(place, x: float, y: float, cell: int, pruid: str) -> int:
    """The cell, or when the publisher files the site in another province or territory than the
    hex's owner (a campus on a border river), its province's land hex within one ring."""
    prov = place.pruids.index(pruid)
    if place.owner[cell] == prov:
        return cell
    near = nearest_land(place.grid, place.owner, cell, x, y, prov, max_rings=1)
    return near if near >= 0 and place.owner[near] == prov else cell


def point_place(prop: dict, place, names: dict) -> dict | None:
    x, y, cell = place(prop["lon"], prop["lat"], names[prop["pruid"]])
    if cell < 0 or place.owner[cell] < 0:
        return None
    return {"x": x, "y": y, "cell": in_province(place, x, y, cell, prop["pruid"]),
            "cells": None}

def wonder(rule: str, rank: int, row: dict, kind: str, where: dict, by: str, metrics: dict):
    short = row["name"]
    for cut in (" National Park Reserve", " National Park", " National Historic Site"):
        short = short.split(cut)[0]
    return {"id": f"park-{row['key'].replace(' ', '-')}", "name": row["name"], "short": short,
            "kind": kind, "rule": rule, "rank": rank, "metrics": metrics, **where,
            "placed_by": by, "point_name": row["name"]}


def row_outline(p: dict, outlines: dict) -> dict | None:
    """The row's outline, None unless every part has one. A combined row's parts become one
    outline (placed at its largest ring): their rings together, their areas summed, the type of
    the largest part, `park` only if every part is a park."""
    parts = [outlines.get(b) for b in p["baids"]]
    if None in parts:
        return None
    big = max(parts, key=lambda o: o["area_km2"])
    return {**big, "rings": [r for o in parts for r in o["rings"]],
            "area_km2": round(sum(o["area_km2"] for o in parts), 1),
            "park": all(o["type"] in PARK_TYPES for o in parts)}


def row_property(p: dict, props: dict) -> dict | None:
    """The largest Parks Canada property among the row's parts (the name rule, part by part),
    None unless every part has one."""
    parts = [lookup(props, k) for k in p["parts"]]
    return None if None in parts else max(parts, key=lambda q: q["land_ha"] or 0)


def parks(att: dict, outlines: dict, props: dict, place, names: dict):
    """(wonders, unplaced, not_reported, unmatched) for the national park and landmark rules;
    `unmatched` names every attendance row that matches no outline and no property point."""
    proj, grid, owner = place.proj, place.grid, place.owner
    rows = [p for p in att["places"] if p["visits"] is not None]
    rows.sort(key=lambda p: -p["visits"])
    not_reported = [{"name": p["name"], "status": p["status"]}
                    for p in att["places"] if p["visits"] is None]
    out, unplaced, n_park, n_mark = [], [], 0, 0
    for p in rows:
        o = row_outline(p, outlines)
        is_park = o is not None and o["park"]
        if (is_park and n_park >= N_PARKS) or (not is_park and n_mark >= N_LANDMARKS):
            continue
        rule = "national_park" if is_park else "landmark"
        where, by = (outline_place(o, proj, grid, owner), "outline") if o else (None, None)
        prop = row_property(p, props)
        if where is None and prop:
            where, by = point_place(prop, place, names), "Parks Canada property"
        if where is not None and prop:
            # the province the property row names, as for a property point
            where["cell"] = in_province(place, where["x"], where["y"], where["cell"],
                                        prop["pruid"])
            where["province"] = prop["pruid"]
        if where is None:
            unplaced.append({"rule": rule, "name": p["name"], "visits": p["visits"],
                             "reason": "no outline or Parks Canada property point has its name"
                             if len(p["parts"]) == 1 else "not every place it joins has an "
                             "outline or Parks Canada property point"})
            continue
        n_park, n_mark = n_park + is_park, n_mark + (not is_park)
        kind = "natural" if is_park else "coastal" if o and o["type"].startswith(MARINE) \
            else "monument"
        metrics = {"visits": p["visits"], "year": att["fiscal_year"],
                   "type": o["type"] if o else None}
        if is_park:
            metrics["area_km2"] = o["area_km2"]
        else:
            where["cells"] = None
        out.append(wonder(rule, n_park if is_park else n_mark, p, kind, where, by, metrics))
    unmatched = [p["name"] for p in att["places"]
                 if row_outline(p, outlines) is None and row_property(p, props) is None]
    return out, unplaced, not_reported, unmatched
