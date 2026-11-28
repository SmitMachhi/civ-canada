"""Where a landmark site goes on the hex map and which city tile a signature stands on.

Helper module (no build()): used by landmarks.py.
"""

from __future__ import annotations

import math

from ..core.geo import MapProjection
from ..core.hexgrid import HexGrid
from .infra_ports import city_hexes, place, shore
from .placement import ring_search
from .resource_place import fold

SNAP_MAX_KM = 75.0


def out_row(qid: str, name: str, art: str, list_name: str, reason: str) -> dict:
    return {"qid": qid, "name": name, "art": art, "list": list_name, "reason": reason}


def wrong_province(point_cell: int, owner: list, prov: int, names: dict, pruids: list,
                   listed_pruid: str) -> str | None:
    """Reason when Wikidata's point stands on another province's land, else None."""
    if point_cell >= 0 and owner[point_cell] >= 0 and owner[point_cell] != prov:
        other = names[pruids[owner[point_cell]]]
        return f"Wikidata's point lies in {other}, not {names[listed_pruid]}"
    return None


def place_site(grid: HexGrid, owner: list, prov: int, x: float, y: float, taken: set,
               holders: dict, point_cell: int) -> tuple[int, float, str | None, str | None]:
    """(cell, snap_km, moved_by, reason): the point's free shore hex, else the nearest free shore
    hex within 75 km (infra_ports.place); moved_by names what stood on the point's hex."""
    if point_cell >= 0 and point_cell not in taken and shore(grid, owner, prov, point_cell):
        return point_cell, 0.0, None, None
    if not any(c not in taken and shore(grid, owner, prov, c) for c in range(len(owner))):
        return -1, 0.0, None, "no free hex within 75 km"
    cell, snap = place(grid, owner, prov, x, y, taken)
    if snap > SNAP_MAX_KM:
        return -1, 0.0, None, "no free hex within 75 km"
    # what held the point's hex; a point off the province's shore hexes is on open water
    moved = None if cell == point_cell else holders.get(point_cell, "open water")
    return cell, round(snap, 1), moved, None


def wonder_for(row: tuple, item: dict | None, wonders_by_id: dict,
               wonders: list) -> tuple[dict, str] | tuple[None, None]:
    """(wonder, why) for an explicit wonder id or a label matching a wonder, else (None, None)."""
    if len(row) > 4 and row[4] in wonders_by_id:
        return wonders_by_id[row[4]], "named in the list"
    if item is not None and item.get("label"):
        label = fold(item["label"])
        for w in wonders:
            if fold(w["name"]) == label or fold(w["short"]) == label:
                return w, "same name"
    return None, None


def build_signatures(sig_rows, items, grid, proj, city_by_id) -> tuple[list, list]:
    signatures, left_out = [], []
    for row in sig_rows:
        city_id, qid, name, art = row[0], row[1], row[2], row[3]
        item = items.get(qid)
        if item is None:
            left_out.append(out_row(qid, name, art, "signature",
                                    "not in the fetched Wikidata file"))
            continue
        if item["lat"] is None or item["lon"] is None:
            left_out.append(out_row(qid, name, art, "signature",
                                    "Wikidata has no coordinate (P625)"))
            continue
        city = city_by_id.get(city_id)
        if city is None:
            left_out.append(out_row(qid, name, art, "signature",
                                    f"city {city_id} not in cities.json"))
            continue
        x, y = proj(item["lon"], item["lat"])
        cell = grid.cell_at(x, y)
        near = {c for _, c in ring_search(grid, city["cell"], 2)}
        if cell in city["footprint"] or cell in near:
            signatures.append({
                "id": f"sig-{city_id}", "city": city_id, "qid": qid, "name": name,
                "label": item["label"], "description": item["description"],
                "kinds": item["kinds"], "art": art,
                "lon": round(item["lon"], 5), "lat": round(item["lat"], 5)})
        else:
            d = math.dist(grid.center(*grid.col_row(city["cell"])), (x, y))
            left_out.append(out_row(qid, name, art, "signature",
                                    f"{round(d, 1)} km from the city's hex centre"))
    return signatures, left_out


def taken_holders(city_cells, wonder_cells, port_cells):
    """(taken set, cell -> holder description) from the hexes already occupied."""
    taken = set(city_cells) | set(wonder_cells) | set(port_cells)
    holders = {c: "a city" for c in city_cells}
    holders.update({c: "a wonder" for c in wonder_cells})
    holders.update({c: "a port" for c in port_cells})
    return taken, holders


def place_one(row, item, world, grid, proj, index, names, taken, holders):
    """(site, None) or (None, left_out) for one non-merged site row."""
    pruid, qid, name, art = row[0], row[1], row[2], row[3]
    if item is None:
        return None, out_row(qid, name, art, "site", "not in the fetched Wikidata file")
    if item["lat"] is None or item["lon"] is None:
        return None, out_row(qid, name, art, "site", "Wikidata has no coordinate (P625)")
    x, y = proj(item["lon"], item["lat"])
    point_cell = grid.cell_at(x, y)
    reason = wrong_province(point_cell, world["owner"], index[pruid], names,
                            world["provinces"], pruid)
    if reason:
        return None, out_row(qid, name, art, "site", reason)
    cell, snap, moved, reason = place_site(grid, world["owner"], index[pruid], x, y,
                                           taken, holders, point_cell)
    if reason:
        return None, out_row(qid, name, art, "site", reason)
    site = {
        "id": f"lm-{qid.lower()}", "qid": qid, "name": name,
        "label": item["label"], "description": item["description"],
        "kinds": item["kinds"], "art": art, "province": pruid,
        "lon": round(item["lon"], 5), "lat": round(item["lat"], 5),
        "x": round(x, 1), "y": round(y, 1), "cell": cell,
        "snap_km": snap, "moved_by": moved,
        "division": world["divisions"][world["division"][cell]]}
    return site, None


def build_sites(site_rows, items, world, grid, proj, index, names, city_cells,
                wonder_cells, port_cells, wonders_by_id, wonders) -> tuple[list, list, list]:
    taken, holders = taken_holders(city_cells, wonder_cells, port_cells)
    sites, wonder_art, left_out = [], [], []
    art_by_wonder = {}
    for row in site_rows:
        pruid, qid, name, art = row[0], row[1], row[2], row[3]
        item = items.get(qid)
        wonder, why = wonder_for(row, item, wonders_by_id, wonders)
        if wonder is not None:
            if wonder["id"] in art_by_wonder:
                first_qid, first_name = art_by_wonder[wonder["id"]]
                left_out.append(out_row(qid, name, art, "site",
                    f"{wonder['name']} already has art from {first_qid} ({first_name})"))
            else:
                art_by_wonder[wonder["id"]] = (qid, name)
                wonder_art.append({
                    "wonder": wonder["id"], "qid": qid, "name": name,
                    "label": item["label"] if item else None, "art": art, "why": why})
            continue
        site, left = place_one(row, item, world, grid, proj, index, names, taken, holders)
        if left is not None:
            left_out.append(left)
            continue
        taken.add(site["cell"])
        holders[site["cell"]] = name
        sites.append(site)
    return sites, wonder_art, left_out


def assemble(sig_rows, site_rows, items, world, names, cities, wonders, ports):
    """(signatures, sites, wonder_art, left_out) for all listed landmarks."""
    grid = HexGrid(**world["grid"])
    proj = MapProjection(**world["projection"])
    pruids = world["provinces"]
    index = {p: i for i, p in enumerate(pruids)}
    city_by_id = {c["id"]: c for c in cities}
    wonders_by_id = {w["id"]: w for w in wonders}
    city_cells = city_hexes(grid, cities)
    wonder_cells = {w["cell"] for w in wonders}
    port_cells = {p["cell"] for p in ports}
    signatures, sig_left = build_signatures(sig_rows, items, grid, proj, city_by_id)
    sites, wonder_art, site_left = build_sites(
        site_rows, items, world, grid, proj, index, names, city_cells,
        wonder_cells, port_cells, wonders_by_id, wonders)
    return signatures, sites, wonder_art, sig_left + site_left
