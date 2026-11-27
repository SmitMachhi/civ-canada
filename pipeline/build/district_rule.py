"""The district rule on one area's employed residents by industry: location quotients, the passing
districts, the city-type badge, the most specialised industries and the Encampment tier.

Helper module (no build()): used by districts.py. An area is {NAICS code: int | None} with its
"all" total; the nation is the same shape. A null count makes the district's value null.
"""

from __future__ import annotations

from ..core.hexgrid import HexGrid
from .district_catalog import (
    BADGE_LQ, BADGE_SHARE, BY_ID, CAMP_TIERS, CATALOG, FORTRESS_SHARE, MAX_PER_CITY, MIN_JOBS,
    MIN_LQ, MIN_SHARE, SERVING_COUNT, SERVING_COUNT_SHARE, SERVING_SHARE, SPECIALTY_JOBS,
    SPECIALTY_LQ, SPECIALTY_SHARE, TOP_INDUSTRIES)


def summed(area: dict, codes: list[str]) -> int | None:
    vals = [area[c] for c in codes]
    return None if None in vals else sum(vals)


def lq(emp, total, nat_emp, nat_total) -> float | None:
    if emp is None or not total or not nat_emp:
        return None
    return (emp / total) / (nat_emp / nat_total)


def excess(emp, q) -> float:
    """Workers above the national norm: emp - emp / LQ (0 when LQ <= 1)."""
    return emp * (1 - 1 / q) if emp and q and q > 1 else 0.0


def specialities(d: dict, area: dict, nat: dict, total: int) -> list[tuple]:
    """(code, lq, emp, excess) of each speciality with >= MIN_JOBS workers and LQ > 1."""
    out = []
    for code in d["sub"]:
        emp = area[code]
        if emp is None or emp < MIN_JOBS:
            continue
        q = lq(emp, total, nat[code], nat["all"])
        if q is not None and q > 1:
            out.append((code, q, emp, excess(emp, q)))
    return out


def judge(d: dict, area: dict, nat: dict, total: int) -> dict | None:
    """The district's row when it passes the rule for this area, else None."""
    emp = summed(area, d["naics"])
    if emp is None:
        return None
    dlq = lq(emp, total, summed(nat, d["naics"]), nat["all"])
    share = emp / total
    broad = dlq is not None and dlq >= MIN_LQ and (emp >= MIN_JOBS or share >= MIN_SHARE)
    subs = specialities(d, area, nat, total)
    special = [s for s in subs if s[1] >= SPECIALTY_LQ
               and (s[2] >= SPECIALTY_JOBS or s[2] >= SPECIALTY_SHARE * total)]
    if not (broad or special):
        return None
    best = max(special or subs, key=lambda s: s[3], default=None)
    strength = max(excess(emp, dlq) if broad else 0, best[3] if special else 0)
    return {"id": d["id"], "lq": round(dlq, 2), "emp": emp, "share": round(share, 4),
            "sub": best and best[0], "sub_lq": best and round(best[1], 2),
            "sub_emp": best and best[2], "via": "broad" if broad else "specialty",
            "strength": round(strength)}


def evaluate(area: dict, nat: dict, wet: bool = True) -> list[dict]:
    """Every district that passes the rule, strongest first (at most MAX_PER_CITY)."""
    total = area["all"]
    if not total:
        return []
    rows = [judge(d, area, nat, total) for d in CATALOG if wet or d["id"] != "harbor"]
    rows = sorted((r for r in rows if r), key=lambda r: -r["strength"])
    return rows[:MAX_PER_CITY]


def badge(dists: list[dict], capital: bool, seat: bool = False) -> dict | None:
    """The city type: the strongest district, unless a listed one is extreme. A Government plaza
    of the national capital is 'Capital city'; one led by provincial and territorial government
    in a seat of government is 'Seat of government' (upstream's state-capital label)."""
    if not dists:
        return None
    extreme = [r for r in dists if r["lq"] >= BADGE_LQ and r["share"] >= BADGE_SHARE]
    best = max(extreme, key=lambda r: r["strength"]) if extreme else dists[0]
    d, sub = BY_ID[best["id"]], best["sub"]
    use_sub = sub is not None and best["sub_lq"] >= SPECIALTY_LQ
    label = d["badge"]["labels"][sub] if use_sub else d["badge"]["label"]
    if capital and d["id"] == "government_plaza":
        label = "Capital city"
    elif seat and d["id"] == "government_plaza" and use_sub and sub == "912":
        label = "Seat of government"
    name, q = (d["sub"][sub], best["sub_lq"]) if use_sub else (d["name"], best["lq"])
    return {"id": d["badge"]["id"], "label": label, "district": d["id"],
            "text": f"{name}: {q:.1f}× the national share of employed residents"}


def top_industries(area: dict, nat: dict) -> list[dict]:
    """The 4-digit industries with >= MIN_JOBS workers, by LQ, at most TOP_INDUSTRIES."""
    out = []
    for code, emp in area.items():
        if len(code) != 4 or not code.isdigit() or emp is None or emp < MIN_JOBS:
            continue
        q = lq(emp, area["all"], nat[code], nat["all"])
        if q is not None:
            out.append({"naics": code, "emp": emp, "lq": round(q, 2)})
    out.sort(key=lambda t: -t["lq"])
    return out[:TOP_INDUSTRIES]


def wet_cities(cities: list[dict], world_i: dict, rivers: list[dict]) -> set[str]:
    """Ids of cities with a footprint hex on or next to water, or crossed by a mapped river."""
    grid = HexGrid(**world_i["grid"])
    water = world_i["water"]
    river_cells = set()
    for r in rivers:
        pts = r["pts"]
        for i in range(0, len(pts) - 2, 2):
            x0, y0, x1, y1 = pts[i:i + 4]
            n = max(1, int(((x1 - x0) ** 2 + (y1 - y0) ** 2) ** 0.5 / 4))
            for k in range(n + 1):
                river_cells.add(grid.cell_at(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n))
    out = set()
    for c in cities:
        if any(cell in river_cells or any(water[n] > 0 for n in [cell, *grid.neighbours(cell)])
               for cell in c["footprint"]):
            out.add(c["id"])
    return out


def encampment(row: dict | None, props: list[dict]) -> dict | None:
    """The Encampment tier of a city from its military.json row and its Defence properties."""
    camps = [p for p in props if p["tier"] in CAMP_TIERS]
    if not row or not camps or row["serving"] is None or row["serving_share"] is None:
        return None
    n, share = row["serving"], row["serving_share"]
    if share < SERVING_SHARE and not (n >= SERVING_COUNT and share >= SERVING_COUNT_SHARE):
        return None
    return {"tier": "fortress" if share >= FORTRESS_SHARE else "garrison", "serving": n,
            "serving_share": share, "properties": [p["id"] for p in camps[:8]],
            "property_count": len(camps)}
