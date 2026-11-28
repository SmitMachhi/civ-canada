"""world.json against docs/DATA_CONTRACTS.md: grid, cell arrays, provinces, divisions, tables."""

from __future__ import annotations

import re

from .report import COLOR, Report, check_cells, is_int, is_num, need_keys, sample

# The 13 provinces and territories in SGC order: a validation constant, never written to web/data.
PRUIDS = ("10", "11", "12", "13", "24", "35", "46", "47", "48", "59", "60", "61", "62")
GRID = {"radius": 25, "cols": 135, "rows": 132}
WATER_IDS = range(0, 4)
RELIEF_IDS = range(0, 4)
COVER_KEYS = {0: "none", 1: "forest_deciduous", 2: "forest_evergreen", 3: "forest_mixed",
              4: "scrub", 5: "grassland", 7: "cropland", 8: "wetland", 9: "urban", 10: "barren",
              11: "ice", 12: "tundra"}  # id 6 (pasture) is retired: never in the table or a cell
PCT_KEYS = ["forest", "crop", "grass", "shrub", "wetland", "developed", "tundra"]
KEYS = ["width", "height", "margin", "owner", "division", "elev", "water", "relief", "cover", "pct",
        "tables", "provinces", "divisions", "rivers"]


def check_postal(r: Report, w: dict, provinces: list) -> None:
    """Exactly 13 two-letter `postal` codes, unique, one per PRUID; rules.postal states them."""
    codes = {p.get("pruid"): p.get("postal") for p in provinces if isinstance(p, dict)}
    vals = list(codes.values())
    if set(codes) != set(PRUIDS) or len(vals) != 13 or len(set(vals)) != 13 \
            or not all(isinstance(c, str) and re.fullmatch(r"[A-Z]{2}", c) for c in vals):
        r.fail("world.json provinces: each of the 13 PRUIDs needs its own two-letter `postal` "
               f"code, got {codes}")
    rule = (w.get("rules") or {}).get("postal") if isinstance(w.get("rules"), dict) else None
    if not (isinstance(rule, str) and rule.strip()):
        r.fail("world.json: rules.postal must state where the two-letter codes come from")


def check_places(r: Report, w: dict, owner, n: int) -> None:
    """provinces = exactly PRUIDS in order, each owning land; divisions = sorted 4-digit cduids."""
    provinces, divisions = w.get("provinces") or [], w.get("divisions") or []
    if not all(isinstance(p, dict) and {"pruid", "abbr", "name", "territory"} <= p.keys()
               and isinstance(p["territory"], bool) for p in provinces):
        r.fail("world.json provinces: every entry needs pruid, abbr, name and a true/false "
               "territory")
    check_postal(r, w, provinces)
    got = tuple(p.get("pruid") for p in provinces if isinstance(p, dict))
    if got != PRUIDS:
        missing = sorted(set(PRUIDS) - set(got))
        r.fail(f"world.json provinces: must be the 13 PRUIDs {list(PRUIDS)} in order, got "
               f"{list(got)}"
               + (f" (missing {missing})" if missing else ""))
    elif owner is not None:
        empty = [p for k, p in enumerate(PRUIDS) if k not in set(owner)]
        if empty:
            r.fail(f"world.json: provinces or territories owning no land cell: {empty}")
    cduids = [d.get("cduid") for d in divisions if isinstance(d, dict) and "name" in d]
    if len(cduids) != len(divisions) or not all(isinstance(c, str) and re.fullmatch(r"\d{4}", c)
                                                and c[:2] in PRUIDS for c in cduids):
        r.fail("world.json divisions: every entry needs a 4-digit cduid of one of the 13 PRUIDs "
               "and a name")
    elif cduids != sorted(set(cduids)):
        r.fail("world.json divisions: not sorted by cduid, or duplicated")


def check_division_cells(r: Report, w: dict, owner: list, n: int) -> None:
    """Every Canadian land cell has a division in its own province; other cells have none."""
    division, provinces, divisions = w["division"], w["provinces"], w["divisions"]
    no_div = [i for i in range(n) if owner[i] >= 0 and division[i] < 0]
    off_can = [i for i in range(n) if owner[i] < 0 and division[i] >= 0]
    if no_div or off_can:
        r.fail(f"world.json division: {len(no_div)} Canadian land cells without one "
               f"({sample(no_div)}), {len(off_can)} other cells with one ({sample(off_can)})")
    other = [i for i in range(n) if owner[i] >= 0 and division[i] >= 0
             and divisions[division[i]]["cduid"][:2] != provinces[owner[i]]["pruid"]]
    if other:
        r.fail(f"world.json division: {len(other)} cells have a division outside their province "
               f"(cells {sample(other)})")


def check_arrays(r: Report, w: dict, n: int) -> bool:
    n_prov, n_div = len(w.get("provinces") or []), len(w.get("divisions") or [])
    ok = check_cells(r, "world.json owner", w.get("owner"), n, -2, n_prov - 1)
    ok &= check_cells(r, "world.json division", w.get("division"), n, -1, n_div - 1)
    ok &= check_cells(r, "world.json elev", w.get("elev"), n)
    ok &= check_cells(r, "world.json elev_max", w.get("elev_max"), n, 0, 9000)
    ok &= check_cells(r, "world.json water", w.get("water"), n, 0, 3)
    ok &= check_cells(r, "world.json relief", w.get("relief"), n, 0, 3)
    ok &= check_cells(r, "world.json cover", w.get("cover"), n, 0, max(COVER_KEYS))
    if isinstance(w.get("cover"), list) and 6 in w["cover"]:
        r.fail("world.json cover: id 6 is retired and must not appear")
        ok = False
    return ok


def check_water(r: Report, w: dict, owner: list, n: int) -> None:
    water, relief, elev = w["water"], w["relief"], w["elev"]
    wet_land = sum(1 for o, wt in zip(owner, water) if o != -1 and wt != 0)
    dry_water = sum(1 for o, wt in zip(owner, water) if o == -1 and wt == 0)
    if wet_land or dry_water:
        r.warn(f"world.json: owner/water disagree on {wet_land} land cells with water>0 and "
               f"{dry_water} water cells with water=0")
    bad = sum(1 for wt, rl in zip(water, relief) if wt != 0 and rl != 0)
    if bad:
        r.fail(f"world.json relief: {bad} water cells have relief != 0")
    high = [i for i in range(n) if water[i] != 0 and elev[i] > 0]
    if high:
        r.fail(f"world.json elev: {len(high)} water cells have elev > 0 (water elev is mean depth, "
               f"<= 0; cells {sample(high)})")


def check_pct(r: Report, pct, owner, n: int) -> bool:
    if not need_keys(r, "world.json pct", pct, PCT_KEYS):
        return False
    if set(pct) != set(PCT_KEYS):
        r.fail(f"world.json pct: keys must be exactly {PCT_KEYS}, got {sorted(pct)}")
    if not all(check_cells(r, f"world.json pct.{k}", pct[k], n, 0, 100) for k in PCT_KEYS):
        return False
    over = [i for i in range(n) if sum(pct[k][i] for k in PCT_KEYS) > 100 + len(PCT_KEYS)]
    outside = [i for i in range(n)
               if owner is not None and owner[i] < 0 and any(pct[k][i] for k in PCT_KEYS)]
    if over:
        r.fail(f"world.json pct: {len(over)} cells sum above 100% (cells {sample(over)})")
    if outside:
        r.fail(f"world.json pct: {len(outside)} non-Canadian cells have non-zero land-cover "
               f"shares (must be 0)")
    return not (over or outside)


def check_tables(r: Report, tables) -> None:
    if not need_keys(r, "world.json tables", tables, ["water", "relief", "cover"]):
        return
    for t, ids in (("water", WATER_IDS), ("relief", RELIEF_IDS)):
        got = sorted(e.get("id") for e in tables[t] if isinstance(e, dict))
        if got != list(ids) or not all("name" in e for e in tables[t]):
            r.fail(f"world.json tables.{t}: expected ids {list(ids)} with names, got {got}")
    cover = [e for e in tables["cover"] if isinstance(e, dict)]
    bad = [e for e in cover if e.get("id") not in COVER_KEYS or e.get("key") != COVER_KEYS[e["id"]]
           or "name" not in e or (e["id"] and not COLOR.match(str(e.get("color", ""))))]
    if bad or sorted(e.get("id") for e in cover) != sorted(COVER_KEYS):
        r.fail(f"world.json tables.cover: must be exactly the cover ids {sorted(COVER_KEYS)} "
               f"with fixed keys, names and colours: {sample(bad, 2)}")


def check_rivers(r: Report, rivers) -> None:
    bad = [i for i, rv in enumerate(rivers)
           if not isinstance(rv, dict) or not {"name", "rank", "pts"} <= rv.keys()
           or not is_int(rv["rank"]) or not isinstance(rv["pts"], list) or len(rv["pts"]) < 4
           or len(rv["pts"]) % 2 or not all(is_num(v) for v in rv["pts"])]
    if bad:
        r.fail(f"world.json rivers: {len(bad)} malformed (need name, int rank, "
               f"pts=[x0,y0,x1,y1,…])")


def check_world(r: Report, w) -> dict | None:
    """Validate world.json; return a small context (n, owner, provinces, …) for other checks."""
    if not isinstance(w, dict) or not need_keys(r, "world.json grid", w.get("grid"), list(GRID)):
        r.fail("world.json: not an object with a grid")
        return None
    fails_before, g = r.count("FAIL"), w["grid"]
    if w.get("version") != 3:
        r.fail(f"world.json: version is {w.get('version')!r}, expected 3")
    if g != GRID:
        r.fail(f"world.json grid: {g}, expected {GRID} (docs/DATA_CONTRACTS.md, Cell size "
               f"and grid)")
        return None
    n = g["cols"] * g["rows"]
    need_keys(r, "world.json", w, KEYS)
    for k in ("width", "height", "margin"):
        if not is_num(w.get(k)):
            r.fail(f"world.json {k}: not a number ({w.get(k)!r})")
    ok = check_arrays(r, w, n)
    owner = w["owner"] if ok else None
    check_places(r, w, owner, n)
    if ok and r.count("FAIL") == fails_before:
        check_division_cells(r, w, owner, n)
        check_water(r, w, owner, n)
    check_pct(r, w.get("pct"), owner, n)
    check_tables(r, w.get("tables"))
    check_rivers(r, w.get("rivers") or [])
    if r.count("FAIL") == fails_before:
        land = sum(1 for o in owner if o >= 0)
        r.ok(f"world.json: {g['cols']}×{g['rows']} grid, {land} Canadian land cells, "
             f"{len(w['provinces'])} provinces and territories, {len(w['divisions'])} divisions, "
             f"{len(w['rivers'])} rivers")
    return {"n": n, "grid": g, "owner": owner, "division": w.get("division") or [],
            "provinces": w.get("provinces") or [], "divisions": w.get("divisions") or [],
            "width": w.get("width"), "height": w.get("height"),
            "rivers": w.get("rivers") or []}
