"""People (serving members, veterans) and value added of defence by province or territory, the
nation and each city, for military.json.

Helper module (no build()): used by military.py. Rules: military_rules.RULES.
"""

from __future__ import annotations

from collections import defaultdict


def share(part, whole, nd: int = 4):
    """part / whole, or None when either is unknown (never 0 for unknown)."""
    return None if part is None or not whole else round(part / whole, nd)


def serving_row(rec: dict | None, vet: dict | None) -> dict:
    rec = rec or {"serving": None, "persons_17plus": None}
    vet = vet or {"veterans": None, "persons_17plus": None}
    return {"serving": rec["serving"], "persons_17plus": rec["persons_17plus"],
            "serving_share": share(rec["serving"], rec["persons_17plus"]),
            "veterans": vet["veterans"],
            "veterans_share": share(vet["veterans"], vet["persons_17plus"])}


def provinces_block(pruids, census, vets, civilians, gdp, defence) -> dict:
    """pruid -> serving, civilians, value added and Defence properties filed there (placed or
    not)."""
    count, area = defaultdict(int), defaultdict(float)
    for p in defence:
        if p["pruid"]:
            count[p["pruid"]] += 1
            area[p["pruid"]] += p["land_ha"] or 0
    out = {}
    for pruid in pruids:
        va = gdp["defence_value_added_cad"].get(pruid)
        out[pruid] = {**serving_row(census["provinces"].get(pruid), vets["provinces"].get(pruid)),
                      "civilians": civilians["provinces"].get(pruid),
                      "value_added_cad": va,
                      "value_added_share": share(va, gdp["all_industries_cad"].get(pruid)),
                      "properties": count[pruid], "area_km2": round(area[pruid] / 100, 1)}
    return out


def national_block(census, vets, civilians, gdp, defence, items) -> dict:
    values = list(gdp["defence_value_added_cad"].values())
    total = None if None in values else round(sum(values))
    return {**serving_row(census["nation"], vets["nation"]),
            "civilians": {k: civilians[k] for k in
                          ("total", "ncr", "outside_canada", "unknown", "year")},
            "value_added_cad": total,
            "value_added_scope": f"The sum of the 13 provinces and territories, "
                                 f"{gdp['year']} (the table has no Canada row).",
            "properties": len(defence), "placed": len(items)}


def cities_block(cities: list[dict], census: dict, vets: dict, items: list[dict]) -> dict:
    """Every city id -> serving residents and its Defence properties (largest first, up to 8);
    null where the census table has no row for it (a fill city is a CSD, not a CMA or CA)."""
    props = defaultdict(list)
    for it in items:
        if it["cma"]:
            props[it["cma"]].append(it["id"])
    out = {}
    for c in cities:
        rec = census["cmas"].get(c["id"])
        out[c["id"]] = None if rec is None else {
            **serving_row(rec, vets["cmas"].get(c["id"])), "properties": props[c["id"]][:8],
            "property_count": len(props[c["id"]])}
    return out


def divisions_block(items: list, employed: dict) -> dict:
    """cduid -> people employed in defence services living there (one figure per division, shared
    by its properties) and how many placed properties it holds; only divisions with one."""
    count = defaultdict(int)
    for it in items:
        count[it["division"]] += 1
    return {d: {"defence_employed": employed[d], "properties": count[d]} for d in sorted(count)}
