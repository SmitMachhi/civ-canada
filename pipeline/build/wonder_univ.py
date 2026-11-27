"""Research universities of wonders.json: postsecondary institutions ranked by the federal
research councils' awards, placed from the ODEF postsecondary file or the B.C. locations file.

Helper module (no build()): used by wonders.py. Rules: wonder_rules.rules().
"""

from __future__ import annotations

from collections import defaultdict

from .wonder_parks import in_province
from .wonder_rules import (MAIN_CAMPUS, N_UNIVERSITIES, TOP_UNMATCHED, TRI_AGENCY_ONLY,
                           norm)

COUNCILS = ("nserc", "sshrc", "cihr")
BC_PRUID = "59"  # the B.C. file covers British Columbia only


def council_sums(nserc: dict, sshrc: dict, cihr: dict) -> dict[str, dict]:
    """name key -> {council: CAD} over Canadian recipients, SSHRC without TRI_AGENCY_ONLY."""
    sums: dict = defaultdict(lambda: dict.fromkeys(COUNCILS, 0.0))
    names: dict = {}
    for council, doc in zip(COUNCILS, (nserc, sshrc, cihr)):
        for i in doc["institutions"]:
            if i["pruid"] is None:
                continue
            amount = i["amount_cad"] if council != "sshrc" else sum(
                v for k, v in i["by_program"].items() if not k.startswith(TRI_AGENCY_ONLY))
            key = norm(i["name"])
            sums[key][council] += amount
            names.setdefault(key, i["name"])
    return {k: {**v, "name": names[k]} for k, v in sums.items()}


def unmatched(sums: dict, known: set) -> list[dict]:
    """Recipients in any council's top TOP_UNMATCHED that match no institution."""
    keys = set()
    for council in COUNCILS:
        ranked = sorted(sums, key=lambda k: -sums[k][council])[:TOP_UNMATCHED]
        keys |= {k for k in ranked if k not in known and sums[k][council] > 0}
    rows = [{"name": sums[k]["name"], **{f"{c}_cad": round(sums[k][c]) for c in COUNCILS}}
            for k in keys]
    return sorted(rows, key=lambda r: -sum(r[f"{c}_cad"] for c in COUNCILS))


def locate(key: str, odef: dict, bc: dict, place):
    """((x, y, cell), source, row name) or (None, reason, None)."""
    rows = [f for f in odef.get(key, []) if f["lat"] is not None]
    source = "ODEF"
    if not rows:
        rows, source = [f for f in bc.get(key, []) if f["description"] == MAIN_CAMPUS], \
            "B.C. locations"
    if not rows:
        return None, "no point in ODEF or the B.C. file under its name", None
    points = [(f, place.grid.cell_at(*place.proj(f["lon"], f["lat"]))) for f in rows]
    cells = {c for _, c in points}
    if len(cells) > 1:
        return None, f"its {len(rows)} rows in {source} fall in {len(cells)} hexes", None
    f = points[0][0]
    # snapped like every site: a campus on a point of land may sit on a coast hex
    pruid = f.get("pruid") or BC_PRUID
    x, y, cell = place(f["lon"], f["lat"], place.names[pruid])
    if cell < 0 or place.owner[cell] < 0:
        return None, f"its {source} point has no Canadian land hex within 3 rings", None
    cell = in_province(place, x, y, cell, pruid)
    point = f["name"] if source == "ODEF" else f"{f['name']}, {f['location']}"
    return (x, y, cell), source, point

def universities(docs: dict, place, years: dict):
    """(wonders, unplaced, unmatched) for the research university rule."""
    psis = {norm(i["name"]): i for i in docs["psis_enrolment"]["institutions"]}
    odef, bc = defaultdict(list), defaultdict(list)
    for f in docs["odef_postsecondary"]["facilities"]:
        odef[norm(f["name"])].append(f)
    for f in docs["bc_postsecondary"]["locations"]:
        bc[norm(f["name"])].append(f)
    known = set(psis) | set(odef) | set(bc)
    sums = council_sums(docs["nserc_awards"], docs["sshrc_awards"], docs["cihr_awards"])
    ranked = sorted((k for k in sums if k in known), key=lambda k: -sum(
        sums[k][c] for c in COUNCILS))[:N_UNIVERSITIES]
    out, unplaced = [], []
    for rank, key in enumerate(ranked, 1):
        s, enrol = sums[key], psis.get(key)
        metrics = {"awards_cad": round(sum(s[c] for c in COUNCILS)),
                   **{f"{c}_cad": round(s[c]) for c in COUNCILS}, "years": years,
                   "enrolment": enrol["total"] if enrol else None,
                   "enrolment_year": docs["psis_enrolment"]["year"] if enrol else None}
        where, by, point = locate(key, odef, bc, place)
        name = enrol["name"] if enrol else s["name"]
        if where is None:
            unplaced.append({"rule": "research_university", "name": name, "rank": rank,
                             "awards_cad": metrics["awards_cad"], "reason": by})
            continue
        x, y, cell = where
        out.append({"id": f"univ-{key.replace(' ', '-')}", "name": name, "short": name,
                    "kind": "university", "rule": "research_university", "rank": rank,
                    "metrics": metrics, "x": x, "y": y, "cell": cell, "cells": None,
                    "placed_by": by, "point_name": point})
    return out, unplaced, unmatched(sums, known)
