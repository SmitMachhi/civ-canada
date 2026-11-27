"""Power plants (NACEI, 2017) and wind farms (Canadian Wind Turbine Database, to 2025) as
resource items.

Helper module (no build()): used by resources.py. Rules: resource_types.RULES.
"""

from __future__ import annotations

from collections import defaultdict

from .resource_types import CLUSTER_MIN_MW, PLANT_MIN_MW, PLANT_TYPE


def _mw(v: float) -> str:
    return f"{v:,.0f} MW"


def _span(values: list[str]) -> str:
    values = sorted(set(values))
    return values[0] if len(values) == 1 else f"{values[0]} to {values[-1]}"


def _item(type_id, name, x, y, cell, value, detail, province, vintage):
    return {"type": type_id, "name": " ".join(name.split()), "x": x, "y": y, "cell": cell,
            "value": round(value), "detail": detail, "province": province, "vintage": vintage}


def non_wind(p: dict) -> float | None:
    """A plant's capacity without its wind MW (wind comes from the turbine database)."""
    return None if p["mw"] is None else p["mw"] - (p["fuels"].get("wind") or 0)


def plant_item(p: dict, place) -> dict | None:
    """One NACEI plant of PLANT_MIN_MW or more whose primary source is not wind or solar."""
    type_id = PLANT_TYPE[p["primary"]]
    x, y, cell = place(p["lon"], p["lat"], p["province"])
    if cell < 0:
        return None
    fuels = sorted(((k, v) for k, v in p["fuels"].items() if v and k != "wind"),
                   key=lambda kv: -kv[1])
    also = "; fuels " + ", ".join(f"{k.replace('_', ' ')} {_mw(v)}" for k, v in fuels) \
        if len(fuels) > 1 else ""
    where = ", ".join(v for v in (p["operator"] or p["owner"], p["city"]) if v)
    return _item(type_id, p["name"], x, y, cell, non_wind(p), where + also,
                 place.pruid(p["province"]),
                 f"NACEI 2017 file, reference period {p['period']}")


def plants(nacei: dict, place) -> tuple[list[dict], list[str]]:
    """(items, names dropped off the map) for every non-wind, non-solar plant of file A size."""
    items, dropped = [], []
    for p in nacei["plants"]:
        mw = non_wind(p)
        if mw is None or mw < PLANT_MIN_MW or PLANT_TYPE[p["primary"]] in ("wind", "solar"):
            continue
        it = plant_item(p, place)
        if it is None:
            dropped.append(p["name"])
        else:
            items.append(it)
    return items, dropped


def _cluster(type_id, group, place, detail, vintage) -> dict:
    """One item for (name, mw, x, y, province) members of one cell, biggest first."""
    group.sort(key=lambda g: -g[1])
    mw = sum(g[1] for g in group)
    x = sum(g[1] * g[2] for g in group) / mw
    y = sum(g[1] * g[3] for g in group) / mw
    name = group[0][0] if len(group) == 1 else f"{group[0][0]} (+{len(group) - 1})"
    return _item(type_id, name, x, y, group[0][5], mw, detail, place.pruid(group[0][4]), vintage)


def wind(turbines: dict, place) -> tuple[list[dict], int]:
    """(items, projects off the map): wind projects summed per cell, CLUSTER_MIN_MW or more."""
    cells, lost = defaultdict(list), 0
    for p in turbines["projects"]:
        x, y, cell = place(p["lon"], p["lat"], p["province"])
        if cell < 0 or p["mw"] is None:
            lost += 1
            continue
        cells[cell].append((p["name"], p["mw"], x, y, p["province"], cell, p))
    items = []
    for group in cells.values():
        if sum(g[1] for g in group) < CLUSTER_MIN_MW:
            continue
        projects = [g[6] for g in group]
        years = [str(y) for p in projects if p["years"] for y in p["years"]]
        n = sum(p["turbines"] for p in projects)
        detail = f"{len(projects)} project{'s' if len(projects) > 1 else ''}, {n} turbines"
        detail += ", " + ", ".join(sorted({m for p in projects for m in p["manufacturers"]}))
        vintage = (f"commissioned {_span(years)}; " if years else "") + \
            f"Wind Turbine Database, saved {turbines['as_of']['saved']}"
        items.append(_cluster("wind", group, place, detail, vintage))
    return items, lost


def solar(nacei: dict, place) -> list[dict]:
    """NACEI solar MW of every plant summed per cell, CLUSTER_MIN_MW or more."""
    cells = defaultdict(list)
    for p in nacei["plants"]:
        mw = p["fuels"].get("solar")
        if not mw:
            continue
        x, y, cell = place(p["lon"], p["lat"], p["province"])
        if cell >= 0:
            cells[cell].append((p["name"], mw, x, y, p["province"], cell, p))
    items = []
    for group in cells.values():
        if sum(g[1] for g in group) < CLUSTER_MIN_MW:
            continue
        plants_ = [g[6] for g in group]
        ops = sorted({p["operator"] or p["owner"] for p in plants_ if p["operator"] or p["owner"]})
        detail = f"{len(plants_)} plant{'s' if len(plants_) > 1 else ''}, " + ", ".join(ops[:3])
        vintage = f"NACEI 2017 file, reference period {_span([p['period'] for p in plants_])}"
        items.append(_cluster("solar", group, place, detail, vintage))
    return items
