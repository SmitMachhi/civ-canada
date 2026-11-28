"""GDP by industry (Table 36-10-0487-01) in nation.json and provinces.json; null for cities."""

from __future__ import annotations

from .report import Report, is_int, is_num, need_keys

SHARE_TOLERANCE = 0.001  # published rows are rounded to $0.1 million each


def check_list(r: Report, nat: dict) -> list[str] | None:
    """nation.json gdp_industries: [{code, name, sector, no_sector}]; returns the codes."""
    rows = nat.get("gdp_industries")
    sectors = nat.get("industries") if isinstance(nat.get("industries"), dict) else {}
    if not isinstance(rows, list) or not rows or not isinstance(nat.get("gdp_industry_vintage"),
                                                                str):
        r.fail("nation.json: gdp_industries must be a non-empty list and gdp_industry_vintage "
               "a string")
        return None
    codes = []
    for i in rows:
        if not need_keys(r, "nation.json gdp_industries row", i, ["code", "name", "sector"]):
            return None
        if i["sector"] is not None and i["sector"] not in sectors:
            r.fail(f"nation.json gdp_industries {i['code']}: sector {i['sector']!r} is not an "
                   f"industries key")
        if (i["sector"] is None) == (not isinstance(i.get("no_sector"), str)):
            r.fail(f"nation.json gdp_industries {i['code']}: no_sector must be a reason exactly "
                   f"when sector is null")
        codes.append(i["code"])
    if len(set(codes)) != len(codes):
        r.fail("nation.json gdp_industries: duplicate codes")
    return codes


def check_geo(r: Report, what: str, o: dict, codes: list[str]) -> bool:
    by, total = o.get("gdp_by_industry"), o.get("gdp_industry_total")
    if not (isinstance(by, dict) and set(by) == set(codes) and is_num(total)
            and is_int(o.get("gdp_industry_year"))):
        r.fail(f"{what}: gdp_by_industry must have exactly the gdp_industries codes, with "
               f"gdp_industry_total and gdp_industry_year")
        return False
    if not all(v is None or is_num(v) for v in by.values()):
        r.fail(f"{what}: gdp_by_industry values must be numbers or null")
        return False
    share = o.get("gdp_industry_share")
    if not (isinstance(share, dict) and set(share) == set(codes)):
        r.fail(f"{what}: gdp_industry_share must have exactly the gdp_industries codes")
        return False
    for code in codes:
        value, s = by[code], share[code]
        if (value is None) != (s is None):
            r.fail(f"{what}: gdp_industry_share {code} must be null exactly when the value is")
            return False
        if value is not None and (not is_num(s) or abs(s - value / total) > 0.00001):
            r.fail(f"{what}: gdp_industry_share {code} is not the value divided by the total")
            return False
    if None not in by.values() and abs(sum(by.values()) - total) > SHARE_TOLERANCE * total:
        r.fail(f"{what}: gdp_by_industry sums to {sum(by.values()):.0f}, total is {total:.0f}")
        return False
    return True


def check_gdp_industry(r: Report, docs: dict) -> None:
    nat = docs.get("nation.json")
    if not isinstance(nat, dict):
        return
    codes = check_list(r, nat)
    if codes is None:
        return
    geos = [("nation.json nation", nat.get("nation") or {})]
    geos += [(f"provinces.json {p.get('pruid')}", p) for p in docs.get("provinces.json") or []
             if isinstance(p, dict)]
    good = sum(check_geo(r, what, o, codes) for what, o in geos)
    cities = [c for c in docs.get("cities.json") or [] if isinstance(c, dict)]
    if any(c.get("gdp_by_industry") is not None for c in cities):
        r.fail("cities.json: gdp_by_industry must be null (no GDP by industry for any city)")
    if good == len(geos):
        r.ok(f"GDP by industry: {len(codes)} published industries for Canada and "
             f"{len(geos) - 1} provinces and territories, each adding up to its total")
