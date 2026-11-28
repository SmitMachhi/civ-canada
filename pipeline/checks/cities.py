"""cities.json against docs/DATA_CONTRACTS.md: ids, provinces, principal CSD, footprint, ranks."""

from __future__ import annotations

import re
from collections import Counter

from .city_missing import check_missing
from .econ import ECON_KEYS, GDP_RANK_KEYS, YIELD_KEYS, check_econ
from .ranks import competition_errors
from .report import Report, is_int, is_num, sample

CITY_RANK_BASE = ["population", "gdp", "gdp_per_capita", "growth"]
PEERS = 5
KEYS = ["id", "name", "full", "provinces", "metro", "capital", "principal", "x", "y", "cell",
        "csds", "footprint", "gdp_per_capita", "pop_status", "missing"] + ECON_KEYS


def check_place(r: Report, what: str, c: dict, ctx: dict | None) -> None:
    """x, y, cell, provinces, metro/capital flags and the principal CSD of one city."""
    n = ctx["n"] if ctx else None
    pruids = {p.get("pruid") for p in ctx["provinces"] if isinstance(p, dict)} if ctx else None
    if not (is_num(c.get("x")) and is_num(c.get("y"))):
        r.fail(f"{what}: x/y must be numbers")
    if not is_int(c.get("cell")) or (n is not None and not 0 <= c["cell"] < n):
        r.fail(f"{what}: cell {c.get('cell')!r} out of range")
    provs = c.get("provinces")
    if not isinstance(provs, list) or not provs:
        r.fail(f"{what}: provinces must be a non-empty list")
    elif pruids is not None and not set(provs) <= pruids:
        unknown = sorted(set(map(str, provs)) - pruids)
        r.fail(f"{what}: provinces {unknown} are not world.json pruids")
    if not (isinstance(c.get("metro"), bool) and isinstance(c.get("capital"), bool)):
        r.fail(f"{what}: metro and capital must be true/false")
    csds = c.get("csds")
    if not (isinstance(csds, list) and csds and csds == sorted(set(csds))
            and all(isinstance(g, str) and re.fullmatch(r"\d{7}", g) for g in csds)):
        r.fail(f"{what}: csds must be a non-empty sorted list of distinct 7-digit CSDUID strings")
        return
    p = c.get("principal")
    if not (isinstance(p, dict) and p.get("csduid") in csds and isinstance(p.get("name"), str)
            and isinstance(p.get("cgndb"), str) and p["cgndb"]):
        r.fail(f"{what}: principal must be {{csduid (a member CSD), name, cgndb}}, got {p!r}"[:200])
    elif isinstance(provs, list) and provs and provs[0] != p["csduid"][:2]:
        r.fail(f"{what}: provinces must start with the principal CSD's province")


def check_city_view(r: Report, what: str, c: dict, ctx: dict | None, ids: set) -> None:
    """footprint, pop_series, peers of one city (ranks are checked across cities)."""
    fp = c.get("footprint")
    if not (isinstance(fp, list) and fp and all(is_int(v) for v in fp) and fp == sorted(set(fp))):
        r.fail(f"{what}: footprint must be a non-empty sorted list of distinct cell ints")
    else:
        if c.get("cell") not in fp:
            r.fail(f"{what}: footprint does not include the city's own cell {c.get('cell')}")
        owner = ctx["owner"] if ctx else None
        if owner and any(not 0 <= v < ctx["n"] or owner[v] < 0 for v in fp):
            r.fail(f"{what}: footprint has cells that are not Canadian land")
    check_series(r, what, c)
    check_missing(r, what, c)
    ti = c.get("total_income")
    if (ti is not None and not (is_int(ti) and ti > 0)) or (
            "total_income" in c and not is_int(c.get("total_income_year"))):
        r.fail(f"{what}: total_income must be null or a positive int with total_income_year")
    peers, n_peers = c.get("peers"), min(PEERS, len(ids) - 1)
    if not (isinstance(peers, list) and len(peers) == n_peers and len(set(peers)) == len(peers)
            and c.get("id") not in peers and set(peers) <= ids):
        r.fail(f"{what}: peers must be {n_peers} distinct other city ids, got {peers!r}"[:200])


def check_series(r: Report, what: str, c: dict) -> None:
    """pop_series, its pop_status and the GDP per person divided by it."""
    ps = c.get("pop_series")
    if ps is not None and not (isinstance(ps, dict) and ps
                               and all(re.fullmatch(r"\d{4}", str(y)) for y in ps)
                               and all(v is None or (is_num(v) and v > 0) for v in ps.values())):
        r.fail(f"{what}: pop_series must be null or {{year: positive number|null}}")
        return
    st = c.get("pop_status")
    if (st is None) != (ps is None) or (st is not None and not (
            isinstance(st, dict) and set(st) <= set(ps)
            and all(v == "preliminary" for v in st.values()))):
        r.fail(f"{what}: pop_status must be null with pop_series, else {{year of pop_series: "
               f"\"preliminary\"}}, got {st!r}"[:200])
    year, gdp = c.get("gdp_year"), c.get("gdp")
    pop = (ps or {}).get(str(year)) if isinstance(ps, dict) else None
    want = round(gdp / pop) if is_num(gdp) and is_num(pop) and pop else None
    if c.get("gdp_per_capita") != want:
        r.fail(f"{what}: gdp_per_capita must be gdp ÷ pop_series[gdp_year] ({want}), or null "
               f"without that year's estimate, got {c.get('gdp_per_capita')!r}")


def estimated_gdp_ranks(r: Report, rows: list) -> None:
    """A city whose GDP is an estimate has no rank on GDP or anything derived from it (nation.json
    rules.gdp_ranks), so it can top no GDP leaderboard."""
    bad = [f"{c.get('name')} {k}" for c in rows if (c.get("estimates") or {}).get("gdp")
           for k in GDP_RANK_KEYS if c["ranks"].get(k) is not None]
    if bad:
        r.fail(f"cities.json ranks: an estimated GDP carries a GDP-based rank ({sample(bad)})")


def check_city_ranks(r: Report, cities: list, keys: list) -> None:
    """ranks: exactly `keys`; per key competition ranks (1 + the number of higher values; ties
    share a rank), null exactly where the value is null or (GDP_RANK_KEYS) the GDP is an
    estimate."""
    def value(c, k):
        if k in GDP_RANK_KEYS and (c.get("estimates") or {}).get("gdp"):
            return None  # shown with its mark, never ranked
        return c.get(k) if k in CITY_RANK_BASE else (c.get("yields") or {}).get(k)

    rows = [c for c in cities if isinstance(c, dict)]
    bad = [c.get("id") for c in rows
           if not isinstance(c.get("ranks"), dict) or set(c["ranks"]) != set(keys)]
    if bad:
        r.fail(f"cities.json ranks: must have exactly {keys} ({sample(bad)})")
        return
    estimated_gdp_ranks(r, rows)
    for k in keys:
        ranked = [(c["ranks"][k], value(c, k), c.get("id")) for c in rows]
        mismatch = [i for rk, v, i in ranked if (rk is None) != (v is None)]
        if mismatch:
            r.fail(f"cities.json ranks.{k}: rank and value disagree on null for {sample(mismatch)}")
        off = competition_errors([x for x in ranked if is_num(x[1]) and x[0] is not None])
        if off:
            r.fail(f"cities.json ranks.{k}: not 1 + the number of higher values (equal values "
                   f"share a rank) for {sample(off)}")


def check_list(r: Report, cities: list) -> None:
    """Keys, unique 3-digit CMAUID ids, positive populations sorted descending, one capital."""
    missing = Counter(k for c in cities for k in KEYS if not isinstance(c, dict) or k not in c)
    if missing:
        r.fail(f"cities.json: missing keys {dict(missing)} (counts of cities)")
    ids = Counter(c.get("id") for c in cities)
    dup = [i for i, k in ids.items() if k > 1]
    if dup:
        r.fail(f"cities.json: duplicate ids {sample(dup)}")
    bad_id = [c.get("id") for c in cities
              if not (isinstance(c.get("id"), str) and re.fullmatch(r"\d{3}|\d{7}", c["id"]))]
    if bad_id:
        r.fail(f"cities.json: ids must be CMAUID (3 digits) or CSDUID strings: {sample(bad_id)}")
    lone = [c.get("id") for c in cities if len(str(c.get("id"))) == 7
            and (c.get("csds") != [c["id"]] or c.get("metro") is not False)]
    if lone:
        r.fail(f"cities.json: a CSDUID city must be one CSD and not a CMA: {sample(lone)}")
    pops = [c.get("population") for c in cities]
    if any(not is_num(p) or p <= 0 for p in pops):
        r.fail("cities.json: every city needs a positive population")
    elif pops != sorted(pops, reverse=True):
        r.fail("cities.json: not sorted by population, descending")
    capitals = [c.get("name") for c in cities if c.get("capital") is True]
    if len(capitals) != 1:
        r.warn(f"cities.json: expected exactly one capital (Ottawa - Gatineau), found {capitals}")


def check_cities(r: Report, cities, ctx: dict | None, yield_keys=YIELD_KEYS) -> None:
    if not isinstance(cities, list) or not cities:
        r.fail("cities.json: expected a non-empty list")
        return
    fails_before = r.count("FAIL")
    check_list(r, cities)
    ids = {c.get("id") for c in cities if isinstance(c, dict)}
    for c in cities:
        if not isinstance(c, dict):
            continue
        what = f"cities.json {c.get('id')} {c.get('name')}"
        check_place(r, what, c, ctx)
        check_econ(r, what, c, yield_keys)
        check_city_view(r, what, c, ctx, ids)
        if r.count("FAIL") - fails_before > 20:
            r.fail("cities.json: too many errors, stopping")
            return
    check_city_ranks(r, cities, CITY_RANK_BASE + list(yield_keys))
    pruids = [p.get("pruid") for p in ctx["provinces"] if isinstance(p, dict)] if ctx else []
    have = {p for c in cities if isinstance(c, dict) for p in c.get("provinces") or []}
    if any(p not in have for p in pruids):
        r.fail(f"cities.json: no city in {[p for p in pruids if p not in have]} (rule: fill)")
    if r.count("FAIL") == fails_before:
        metro = sum(1 for c in cities if c.get("metro") is True)
        csd = sum(1 for c in cities if len(str(c.get("id"))) == 7)
        hexes = sum(len(c.get("footprint") or []) for c in cities)
        r.ok(f"cities.json: {len(cities)} cities ({metro} CMAs, {len(cities) - metro - csd} CAs, "
             f"{csd} CSDs), every province or territory has one, "
             f"footprints {hexes} hexes, competition ranks, no estimated GDP ranked")
