"""infrastructure.json against docs/DATA_CONTRACTS.md, with a short data-quality summary.

Helper module (no build()): infrastructure.py exposes check_infrastructure as its check().
"""

from __future__ import annotations

import json
import math
from collections import Counter
from pathlib import Path

from ..checks.report import is_int, is_num
from ..core.hexgrid import HexGrid
from .infra_airports import COUNTS, ZOOM, ZOOM_RULE
from .infra_missing import interim_errors, missing_error, missing_notes, ref_years
from .infra_missing import unplaced_errors
from .infra_ports import city_hexes, port_errors

KEYS = ["version", "vintage", "sources", "rules", "zoom", "road_classes", "rail_tiers",
        "airport_classes", "roads", "rail", "water_ends", "ports", "airports", "unplaced",
        "port_zoom", "ports_foreign"]
AIRPORT_KEYS = {"id", "name", "names", "aerodrome", "city", "class", "enplaned",
                "enplaned_prev", "passengers", "cargo_t", "year", "cargo_year", "x", "y", "cell",
                "province", "division", "cma", "placed_by", "missing"}
HOW = {"exact name", "name words", "name part"}


def load(web_dir, name):
    p = Path(web_dir) / name
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else None


def link_error(link, grid: HexGrid, owner: list, ncls: int, named: bool) -> str | None:
    if not isinstance(link, list) or len(link) != (4 if named else 3):
        return "shape"
    a, b, c = link[:3]
    if not all(is_int(v) for v in (a, b, c)) or not 0 <= a < b < grid.size:
        return "order or range"
    if b not in grid.neighbours(a):
        return "not neighbours"
    if (owner[a] < 0 and owner[b] < 0) or -2 in (owner[a], owner[b]):
        return "no Canadian land end, or a foreign end"
    if not 0 <= c < ncls or (named and not (link[3] is None or isinstance(link[3], str))):
        return "class or name"
    return None


def names_error(a: dict) -> str | None:
    """`names` lists the source spellings, the first of which is the airport's `name`."""
    names = a.get("names")
    if not (isinstance(names, list) and names and all(isinstance(n, str) for n in names)
            and names[0] == a.get("name")):
        return "names must be a non-empty list of its source spellings, first equal to name"
    return None


def airport_error(a, grid, world, city_ids, classes) -> str | None:
    if not isinstance(a, dict) or set(a) != AIRPORT_KEYS:
        return "keys"
    if names_error(a):
        return "names"
    c = a["cell"]
    if not (is_int(c) and 0 <= c < grid.size and world["owner"][c] >= 0):
        return "cell is not Canadian land"
    if math.dist(grid.center(*grid.col_row(c)), (a["x"], a["y"])) > 3 * 2 * grid.radius:
        return "x/y far from its cell"
    if any(a[k] is not None and not (is_int(a[k]) and a[k] >= 0) for k in COUNTS):
        return "counts must be null (no published figure) or whole numbers, never negative"
    if not (is_int(a["year"]) and is_int(a["cargo_year"])):
        return "year and cargo_year"
    why = missing_error(a, COUNTS, ref_years(a))
    if why:
        return why
    pruids = [p["pruid"] for p in world["provinces"]]
    if a["province"] not in pruids or a["class"] not in classes or a["placed_by"] not in HOW:
        return "province, class or placed_by"
    return place_error(a, world, city_ids)


def place_error(s: dict, world: dict, city_ids: set) -> str | None:
    """An airport's or port's division is a known one of its own province; its cma a city."""
    d = s.get("division")
    if not (isinstance(d, str) and d in world["cduids"] and d.startswith(s.get("province", "-"))):
        return "division missing, unknown or outside its province"
    if s.get("cma") is not None and s["cma"] not in city_ids:
        return "cma is not a city"
    return None


def check_infrastructure(web_dir, traffic: dict | None = None) -> list[tuple[str, str]]:
    """traffic: the airport_traffic interim data (read from data/interim when None)."""
    doc = load(web_dir, "infrastructure.json")
    if doc is None:
        return [("NOTE", "infrastructure.json not built")]
    if not isinstance(doc, dict) or not set(KEYS) <= set(doc):
        return [("FAIL", f"infrastructure.json: needs keys {KEYS}")]
    world = load(web_dir, "world.json")
    if not world:
        return [("NOTE", "infrastructure.json: world.json missing, cell checks skipped")]
    world["cduids"] = {d["cduid"] for d in world["divisions"]}
    grid = HexGrid(**world["grid"])
    cities = load(web_dir, "cities.json") or []
    city_ids = {c["id"] for c in cities}
    out = []
    for key, ncls, named in (("roads", len(doc["road_classes"]), True),
                             ("rail", len(doc["rail_tiers"]), False)):
        bad = Counter(e for e in (link_error(x, grid, world["owner"], ncls, named)
                                  for x in doc[key]) if e)
        dup = len(doc[key]) - len({tuple(x[:2]) for x in doc[key] if isinstance(x, list)})
        if bad or dup:
            out.append(("FAIL", f"infrastructure.json {key}: {dict(bad)}, {dup} duplicate pairs"))
    out += dead_end_errors(doc, world["owner"])
    bad = Counter(e for e in (airport_error(a, grid, world, city_ids, doc["airport_classes"])
                              for a in doc["airports"]) if e)
    out += [("FAIL", f"infrastructure.json airports: {n} {e}") for e, n in bad.items()]
    ids = [a.get("id") for a in doc["airports"] if isinstance(a, dict)]
    if len(ids) != len(set(ids)):
        out.append(("FAIL", "infrastructure.json airports: duplicate ids"))
    if doc["zoom"] != ZOOM or ZOOM_RULE not in doc["rules"].get("airports", ""):
        out.append(("FAIL", f"infrastructure.json: zoom must be {ZOOM}, stated in rules.airports"))
    wonders = (load(web_dir, "wonders.json") or {}).get("wonders", [])
    world["grid_obj"] = grid
    taken = city_hexes(grid, cities) | {w["cell"] for w in wonders}
    out += [("FAIL", f"infrastructure.json ports: {e}") for e in port_errors(doc, world, taken)]
    out += [("FAIL", f"infrastructure.json port {p.get('name')}: {e}") for p in doc["ports"]
            if isinstance(p, dict) and (e := place_error(p, world, city_ids))]
    out += unplaced_errors(doc)
    out += [("FAIL", f"infrastructure.json unplaced {u.get('name')}: {names_error(u)}")
            for u in doc["unplaced"] if isinstance(u, dict) and names_error(u)]
    out += [] if out else interim_errors(doc, world["provinces"], traffic)
    return out or summary(doc, world["owner"]) + missing_notes(doc)


def dead_end_errors(doc: dict, owner: list) -> list[tuple[str, str]]:
    """No drawn link may end on a water hex unless a source line really ends there (listed in
    water_ends); a foreign end is refused by link_error."""
    out = []
    for key in ("roads", "rail"):
        deg = Counter(c for x in doc[key] if isinstance(x, list) for c in x[:2])
        dead = sorted(c for c, d in deg.items() if d == 1 and owner[c] < 0)
        if dead != sorted(doc["water_ends"].get(key, [])):
            out.append(("FAIL", f"infrastructure.json {key}: links dead-end on water hexes "
                                f"{dead[:8]} but water_ends lists {doc['water_ends'].get(key)}"))
    return out


def summary(doc: dict, owner: list) -> list[tuple[str, str]]:
    roads, airports, ports = doc["roads"], doc["airports"], doc["ports"]
    cells = {c for x in roads for c in x[:2] if owner[c] >= 0}
    n0 = sum(1 for x in roads if x[2] == 0)
    provs = Counter(a["province"] for a in airports)
    return [("PASS", f"infrastructure.json: {n0} National Highway System and {len(roads) - n0} "
                     f"highway links on {len(cells)} land hexes, {len(doc['rail'])} rail links"),
            ("PASS", f"infrastructure.json: {len(airports)} airports placed "
                     f"({dict(Counter(a['class'] for a in airports))}), "
                     f"{len(doc['unplaced'])} unplaced and listed"),
            ("PASS", f"infrastructure.json: {len(ports)} Canadian ports, each on its own hex, "
                     f"by province {dict(sorted(Counter(p['province'] for p in ports).items()))}"
                     f"; {len(doc['ports_foreign'])} foreign ports left out"),
            ("NOTE", f"infrastructure.json: airports by province {dict(sorted(provs.items()))}")]
