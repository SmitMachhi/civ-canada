"""landmarks.json against docs/DATA_CONTRACTS.md, with a data-quality summary.

Helper module (no build()): landmarks.py exposes check_landmarks as its check(web_dir).
"""

from __future__ import annotations

import json
import re
from collections import Counter
from pathlib import Path

from ..checks.report import is_int, is_num
from ..core.hexgrid import HexGrid
from ..landmark_list import SIGNATURES, SITES
from .infra_ports import city_hexes, shore
from .landmark_rank import TOP

QID = re.compile(r"^Q[0-9]+$")
ART = re.compile(r"^[a-z][A-Za-z0-9]*$")
KEYS = {"version", "editorial", "source", "retrieved", "vintage", "pool", "top", "views_year",
        "views_retrieved", "unranked", "rules",
        "signatures", "sites", "wonder_art", "left_out"}


def load(web_dir, name):
    p = Path(web_dir) / name
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else None


def site_errors(doc, grid, owner, index, city_cells, wonder_cells, port_cells) -> list[str]:
    taken = city_cells | wonder_cells | port_cells
    seen = {}
    out = []
    for s in doc["sites"]:
        cell, qid = s.get("cell"), s.get("qid")
        if not is_int(cell) or not (0 <= cell < grid.size):
            out.append(f"site {qid} has an invalid cell")
            continue
        if index.get(s.get("province")) is None:
            out.append(f"site {qid}: province not in the world file")
        elif not shore(grid, owner, index[s["province"]], cell):
            out.append(f"site {qid} does not stand on a shore hex")
        if cell in seen:
            out.append(f"sites {seen[cell]} and {qid} share cell {cell}")
        else:
            seen[cell] = qid
        if cell in taken:
            out.append(f"site {qid} stands on a city, wonder or port hex")
        if not is_num(s.get("snap_km")) or s.get("snap_km") > 75:
            out.append(f"site {qid} has a bad snap_km")
    return out


def wonder_errors(doc, wonder_ids) -> list[str]:
    seen = {}
    out = []
    for w in doc["wonder_art"]:
        wid = w.get("wonder")
        if wid not in wonder_ids:
            out.append(f"wonder_art {wid} is not a wonder")
        if wid in seen:
            out.append(f"wonder {wid} has two art rows")
        else:
            seen[wid] = w.get("qid")
    return out


def capital_id(cities) -> str | None:
    for c in cities:
        if c.get("capital"):
            return c["id"]
    return None


def signature_errors(doc, cities, city_ids) -> list[str]:
    present = {s["city"] for s in doc["signatures"]}
    counts = Counter(s["city"] for s in doc["signatures"])
    out = []
    for cid, n in counts.items():
        if n > 1:
            out.append(f"city {cid} has {n} signatures")
        if cid not in city_ids:
            out.append(f"signature city {cid} is not in cities.json")
    return out


def shape_errors(doc) -> list[str]:
    out = []
    for key in ("signatures", "sites", "wonder_art", "left_out"):
        for row in doc.get(key, []):
            if row.get("qid") is not None and not QID.match(str(row["qid"])):
                out.append(f"{key}: bad qid {row['qid']}")
            if row.get("art") is not None and not ART.match(str(row["art"])):
                out.append(f"{key}: bad art {row['art']}")
    return out


def ranking_errors(doc) -> list[str]:
    """The drawn landmarks are the TOP of the pool: ranks 1..n, most page views first,
    ties by pool order; n is TOP unless the pool ran out."""
    rows = doc["signatures"] + doc["sites"] + doc["wonder_art"]
    if not all(is_int(r.get(k)) for r in rows for k in ("rank", "views", "pool")):
        return ["every landmark needs an integer rank, views and pool"]
    rows.sort(key=lambda r: r["rank"])
    pool = len(SIGNATURES) + len(SITES)
    out = []
    if doc["pool"] != pool or doc["top"] != TOP:
        out.append(f"pool/top must be {pool}/{TOP}")
    if len(rows) != min(TOP, pool):
        out.append(f"{len(rows)} landmarks drawn, not {TOP}")
    if [r["rank"] for r in rows] != list(range(1, len(rows) + 1)):
        out.append("ranks are not 1..n")
    for a, b in zip(rows, rows[1:]):
        if (-a["views"], a["pool"]) >= (-b["views"], b["pool"]):
            out.append(f"{a['qid']} and {b['qid']} are out of order")
    last = (-rows[-1]["views"], rows[-1]["pool"]) if rows else None
    for r in doc["left_out"]:
        if last is None or (-r["views"], r["pool"]) > last:
            out.append(f"left-out {r['qid']} ranks below the last one drawn")
    return out


def summary_lines(doc) -> list[tuple[str, str]]:
    note = "; ".join(f"{r['qid']} {r['name']}: {r['reason']}" for r in doc["left_out"])
    out = [("NOTE", f"landmarks.json: left out: {note or 'none'}")]
    out.append(("PASS", f"landmarks.json: {len(doc['signatures'])} signatures, "
                        f"{len(doc['sites'])} sites, {len(doc['wonder_art'])} wonder art, "
                        f"{len(doc['left_out'])} left out"))
    return out


def check_landmarks(web_dir) -> list[tuple[str, str]]:
    doc = load(web_dir, "landmarks.json")
    if doc is None:
        return [("NOTE", "landmarks.json: no landmarks (optional file)")]
    if not isinstance(doc, dict) or set(doc) != KEYS:
        return [("FAIL", f"landmarks.json: keys must be {sorted(KEYS)}")]
    world = load(web_dir, "world.json") or {}
    cities = load(web_dir, "cities.json") or []
    wonders = load(web_dir, "wonders.json") or {}
    infra = load(web_dir, "infrastructure.json") or {}
    out = []
    if not doc["editorial"]:
        out.append(("FAIL", "landmarks.json: editorial is empty"))
    grid = HexGrid(**world.get("grid", {"radius": 25, "cols": 0, "rows": 0}))
    owner = world.get("owner", [])
    index = {p["pruid"]: i for i, p in enumerate(world.get("provinces", []))}
    city_ids = {c["id"] for c in cities}
    wonder_rows = wonders.get("wonders", [])
    wonder_ids = {w["id"] for w in wonder_rows}
    wonder_cells = {w["cell"] for w in wonder_rows}
    port_cells = {p["cell"] for p in infra.get("ports", [])}
    city_cells = city_hexes(grid, cities) if grid.size else set()
    out += [("FAIL", f"landmarks.json: {e}") for e in
            site_errors(doc, grid, owner, index, city_cells, wonder_cells, port_cells)]
    out += [("FAIL", f"landmarks.json: {e}") for e in wonder_errors(doc, wonder_ids)]
    out += [("FAIL", f"landmarks.json: {e}") for e in signature_errors(doc, cities, city_ids)]
    out += [("FAIL", f"landmarks.json: {e}") for e in shape_errors(doc)]
    out += [("FAIL", f"landmarks.json: {e}") for e in ranking_errors(doc)]
    return out + summary_lines(doc)
