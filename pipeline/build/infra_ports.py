"""Ports for infrastructure.json: Natural Earth's 1:10m ports that are Canadian, each on the nearest
Canadian land hex of its province or territory, all drawn alike (no open source ranks them).

Helper module (no build()): infrastructure.py calls build_ports; infra_check.py calls
port_errors. Country test: a port is Canadian when it lies within RIVER_KM of Canadian land
(Statistics Canada's 2021 boundaries) or nearer to it than to any other country's land (Natural
Earth 1:50m countries). The RIVER_KM clause settles border rivers, which the 1:50m countries draw
as foreign land (the two Sault Ste. Maries are 1 km apart across the St. Marys River).
"""

from __future__ import annotations

import math


RIVER_KM = 0.5
PORT_ZOOM = 15  # every port is drawn from this hex radius (css px), at one size
SNAP_MAX_KM = 60.0
RULE = (
    "Ports are Natural Earth's 1:10m ports (public domain). A port is Canadian when it lies within "
    f"{RIVER_KM:g} km of Canadian land in Statistics Canada's 2021 boundaries, or nearer to that "
    "land than to any other country's land in Natural Earth's 1:50m countries (the first clause "
    "settles border rivers, which 1:50m draws as foreign land); its province or territory is the "
    "one with the nearest land. It stands on the hex holding its point when that is land of its "
    "province or territory, else on that province's or territory's land hex nearest the point "
    "(ports in the water or on a border river); its true point and the distance moved are "
    f"kept. Every port is drawn at one size, from a hex radius of {PORT_ZOOM} px: no openly "
    "licensed source gives Canadian port tonnage, and Natural Earth's map rank (scalerank), "
    "kept as a plain field, says how early a cartographer draws a port, not how big it is "
    "(Liverpool, N.S. has the rank of Vancouver). The file is a "
    "map-making selection, not a register: Churchill, Thunder Bay, Kitimat, Baie-Comeau, "
    "Port-Cartier, Belledune, Sarnia and Iqaluit, among others, are not in it.")


def prep(rings: list, proj) -> list:
    """Projected rings with their bounding boxes."""
    out = []
    for ring in rings:
        pts = [proj(lon, lat) for lon, lat in ring]
        xs, ys = [p[0] for p in pts], [p[1] for p in pts]
        out.append((min(xs), min(ys), max(xs), max(ys), pts))
    return out


def inside(rings: list, x: float, y: float) -> bool:
    hit = False
    for x0, y0, x1, y1, pts in rings:
        if not (x0 <= x <= x1 and y0 <= y <= y1):
            continue
        for (ax, ay), (bx, by) in zip(pts, pts[1:] + pts[:1]):
            if (ay > y) != (by > y) and x < ax + (y - ay) * (bx - ax) / (by - ay):
                hit = not hit
    return hit


def segment(px, py, ax, ay, bx, by) -> float:
    dx, dy = bx - ax, by - ay
    n = dx * dx + dy * dy
    t = 0.0 if n == 0 else max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / n))
    return math.hypot(px - ax - t * dx, py - ay - t * dy)


def distance(rings: list, x: float, y: float, best: float = math.inf) -> float:
    """km from (x, y) to the land of rings (0 inside), or `best` if it is no nearer."""
    if inside(rings, x, y):
        return 0.0
    for x0, y0, x1, y1, pts in rings:
        if math.hypot(max(x0 - x, 0, x - x1), max(y0 - y, 0, y - y1)) >= best:
            continue
        for (ax, ay), (bx, by) in zip(pts, pts[1:] + pts[:1]):
            best = min(best, segment(x, y, ax, ay, bx, by))
    return best


def nearest(lands: dict, x: float, y: float) -> tuple[str | None, float]:
    best, key = math.inf, None
    for k, rings in lands.items():
        d = distance(rings, x, y, best)
        if d < best:
            best, key = d, k
    return key, best


def place(grid, owner: list, prov: int, x: float, y: float) -> tuple[int, float]:
    """(the hex at the point if it is land of the province, else that province's land hex
    nearest the point; km from the point to that hex, 0 inside)."""
    cell = grid.cell_at(x, y)
    if cell >= 0 and owner[cell] == prov:
        return cell, 0.0
    mine = (c for c, o in enumerate(owner) if o == prov)
    cell = min(mine, key=lambda c: math.dist(grid.center(*grid.col_row(c)), (x, y)))
    return cell, math.dist(grid.center(*grid.col_row(cell)), (x, y))


def build_ports(ports, canada: dict, others: dict, grid, world) -> tuple[list, list]:
    """(Canadian ports, the others with their nearest country); canada/others: name -> rings."""
    index = {p: i for i, p in enumerate(world["provinces"])}
    proj = world["proj"]
    out, left = [], []
    for p in ports:
        x, y = proj(p["lon"], p["lat"])
        pruid, dc = nearest(canada, x, y)
        country, do = nearest(others, x, y)
        if dc > RIVER_KM and do <= dc:
            left.append({"name": p["name"], "country": country, "km_to_canada": round(dc, 1)})
            continue
        cell, snap = place(grid, world["owner"], index[pruid], x, y)
        assert snap <= SNAP_MAX_KM, f"port {p['name']}: no land hex within {SNAP_MAX_KM} km"
        out.append({"id": str(p["ne_id"]), "name": p["name"], "scalerank": p["scalerank"],
                    "tonnes": None, "website": p["website"],
                    "lon": p["lon"], "lat": p["lat"], "x": round(x, 1), "y": round(y, 1),
                    "cell": cell, "snap_km": round(snap, 1), "province": pruid})
    out.sort(key=lambda q: (q["province"], q["name"]))
    return out, sorted(left, key=lambda q: q["name"])


PORT_KEYS = {"id", "name", "scalerank", "tonnes", "website", "lon", "lat", "x", "y", "cell",
             "snap_km", "province", "division", "cma"}
# The rule's anchors (a test of the country rule, not a list the map is built from):
# (name as Natural Earth spells it, latitude above or below, in Canada)
ANCHORS = [("Vancouver", 49.0, True), ("Vancouver", -46.0, False),
           ("Sault Ste Marie", 46.505, True), ("Sault Ste Marie", -46.505, False),
           ("Halifax", 44.0, True), ("Montreal", 45.0, True), ("Prince Rupert", 54.0, True)]


def port_errors(doc: dict, world: dict) -> list[str]:
    """Shape, province of the hex, one zoom, null tonnage, and the anchors of the country rule."""
    out, ports = [], doc["ports"]
    pruids = [p["pruid"] for p in world["provinces"]]
    if doc.get("port_zoom") != PORT_ZOOM or f"{PORT_ZOOM} px" not in doc["rules"].get("ports", ""):
        out.append(f"port_zoom must be {PORT_ZOOM}, stated in rules.ports")
    for p in ports:
        if not isinstance(p, dict) or set(p) != PORT_KEYS:
            return out + [f"port keys must be {sorted(PORT_KEYS)}"]
        own = world["owner"][p["cell"]]
        if own < 0 or pruids[own] != p["province"]:
            out.append(f"{p['name']}: placed on a hex outside its province or territory")
        if p["tonnes"] is not None or p["snap_km"] > SNAP_MAX_KM:
            out.append(f"{p['name']}: tonnes must be null and the snap within reach")
    seen = [(p["name"], p["lat"]) for p in ports if isinstance(p, dict)]
    for name, lat, canadian in ANCHORS if ports else []:
        here = any(n == name and (q > lat if lat > 0 else q < -lat) for n, q in seen)
        if here != canadian:
            out.append(f"anchor {name} ({'north' if lat > 0 else 'south'} of {abs(lat)}°) must be "
                       f"{'in' if canadian else 'out'}")
    return out
