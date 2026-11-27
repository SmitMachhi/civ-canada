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
from .infra_airports import ZOOM, ZOOM_RULE
from .infra_ports import city_hexes, port_errors

KEYS = ["version", "vintage", "sources", "rules", "zoom", "road_classes", "rail_tiers",
        "airport_classes", "roads", "rail", "water_ends", "ports", "airports", "unplaced",
        "port_zoom", "ports_foreign"]
AIRPORT_KEYS = {"id", "name", "aerodrome", "city", "class", "enplaned", "enplaned_prev",
                "passengers", "cargo_t", "year", "cargo_year", "x", "y", "cell", "province",
                "division", "cma", "placed_by"}
HOW = {"exact name", "name words", "name part"}
COUNTS = ("enplaned", "enplaned_prev", "passengers", "cargo_t")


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


def airport_error(a, grid, world, city_ids, classes) -> str | None:
    if not isinstance(a, dict) or set(a) != AIRPORT_KEYS:
        return "keys"
    c = a["cell"]
    if not (is_int(c) and 0 <= c < grid.size and world["owner"][c] >= 0):
        return "cell is not Canadian land"
    if math.dist(grid.center(*grid.col_row(c)), (a["x"], a["y"])) > 3 * 2 * grid.radius:
        return "x/y far from its cell"
    if any(a[k] is not None and not (is_int(a[k]) and a[k] >= 0) for k in COUNTS):
        return "counts must be null (withheld) or whole numbers, never negative"
    pruids = [p["pruid"] for p in world["provinces"]]
    if a["province"] not in pruids or a["class"] not in classes or a["placed_by"] not in HOW:
        return "province, class or placed_by"
    if (a["cma"] is not None and a["cma"] not in city_ids) or \
            (a["division"] is not None and a["division"] not in world["cduids"]):
        return "cma or division"
    return None


def check_infrastructure(web_dir) -> list[tuple[str, str]]:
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
    if any(not (isinstance(u, dict) and u.get("name") and u.get("reason")
                and (u.get("enplaned") is None or (is_int(u["enplaned"]) and u["enplaned"] >= 0)))
           for u in doc["unplaced"]):
        out.append(("FAIL", "infrastructure.json unplaced: each needs a name, a reason and an "
                            "enplaned count that is null or a whole number"))
    return out or summary(doc, world["owner"])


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
    withheld = sum(1 for a in airports if a["enplaned"] is None)
    provs = Counter(a["province"] for a in airports)
    return [("PASS", f"infrastructure.json: {n0} National Highway System and {len(roads) - n0} "
                     f"highway links on {len(cells)} land hexes, {len(doc['rail'])} rail links"),
            ("PASS", f"infrastructure.json: {len(airports)} airports placed "
                     f"({dict(Counter(a['class'] for a in airports))}), "
                     f"{len(doc['unplaced'])} unplaced and listed"),
            ("PASS", f"infrastructure.json: {len(ports)} Canadian ports, each on its own hex, "
                     f"by province {dict(sorted(Counter(p['province'] for p in ports).items()))}"
                     f"; {len(doc['ports_foreign'])} foreign ports left out"),
            ("NOTE", f"infrastructure.json: {withheld} placed airports have their enplaned count "
                     f"withheld; airports by province {dict(sorted(provs.items()))}")]
