"""Producing mines and oil and gas fields of NRCan Map 900A as resource items, all of them and
unranked (the map has no size field).

Helper module (no build()): used by resources.py. Rules: resource_types.RULES.
"""

from __future__ import annotations

from .resource_types import FIELD_TYPE, mine_type


def _item(type_id, r, x, y, cell, detail, place, edition):
    return {"type": type_id, "name": " ".join(r["name"].split()), "x": x, "y": y, "cell": cell,
            "value": None, "detail": detail, "province": place.pruid(r["province"]),
            "vintage": f"Map 900A, {edition}"}


def mines(map900a: dict, place) -> tuple[list[dict], list[str]]:
    """(items, names off the map) for every producing mine."""
    items, dropped = [], []
    for m in map900a["mines"]:
        x, y, cell = place(m["lon"], m["lat"], m["province"])
        if cell < 0:
            dropped.append(m["name"])
            continue
        parts = [", ".join(m["commodities"]), m["facility"], m["owner"], m["city"]]
        detail = "; ".join(p for p in parts if p)
        items.append(_item(mine_type(m["product"]), m, x, y, cell, detail, place,
                           map900a["edition"]))
    return items, dropped


def fields(map900a: dict, place) -> tuple[list[dict], int]:
    """(items, how many sit offshore on a water cell) for every oil and gas field point."""
    items, offshore = [], 0
    for f in map900a["fields"]:
        x, y, cell = place(f["lon"], f["lat"], f["province"], offshore=True)
        detail = f["product"] or ""
        if place.grid.cell_at(x, y) < 0:
            offshore += 1
            detail += "; offshore beyond the map's edge, shown on the nearest coast hex"
        elif place.owner[cell] < 0:
            offshore += 1
            detail += "; offshore"
        items.append(_item(FIELD_TYPE[f["kind"]], f, x, y, cell, detail, place,
                           map900a["edition"]))
    return items, offshore
