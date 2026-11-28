"""The economic shape shared by cities, provinces and the nation; nation.json; growth windows."""

from __future__ import annotations

from .report import COLOR, Report, is_int, is_num, need_keys

YIELD_KEYS = ["food", "production", "gold", "science", "culture"]
YIELD_UNITS = ("labour_force", "cad")
ECON_NUMBERS = ["population", "employed", "median_income", "median_rent", "home_value",
                "unemployment", "rent_burden", "gdp"]
ECON_KEYS = ["population", "employed", "yields", "jobs", "median_income", "median_rent",
             "home_value", "unemployment", "rent_burden", "gdp", "gdp_year", "growth",
             "growth_years"]
GROWTH_MAX = 0.25  # the pipeline nulls |growth| above this (see pipeline/build/growth.py)
RULES = ["cities", "principal", "point", "footprint", "cell", "capital", "fill", "centre",
         "specialty", "banners", "economy_scatter", "seat", "gdp_ranks", "ranks"]
GDP_RANK_KEYS = ["gdp", "gdp_per_capita", "gold"]  # nation.json gdp_ranks.keys
# nation.json descriptions: field text the browser shows
DESCRIPTIONS = ["gdp_per_capita", "pop_status", "rent_burden"]


def check_econ(r: Report, what: str, obj: dict, yield_keys) -> None:
    """The economic fields shared by cities, provinces and the nation."""
    bad = [k for k in ECON_NUMBERS if k in obj and obj[k] is not None and not is_num(obj[k])]
    if bad:
        r.fail(f"{what}: non-numeric {', '.join(bad)}")
    y = obj.get("yields")
    if not isinstance(y, dict) or set(y) != set(yield_keys) or not all(
            v is None or is_num(v) for v in y.values()):
        r.fail(f"{what}: yields must have exactly {list(yield_keys)} with number|null values, "
               f"got {y!r}"[:240])
    jobs = obj.get("jobs")
    if not isinstance(jobs, dict) or not all(v is None or is_num(v) for v in jobs.values()):
        r.fail(f"{what}: jobs must be {{industry: number|null}}")
    for k in ("unemployment", "rent_burden"):
        v = obj.get(k)
        if is_num(v) and not 0 <= v <= 1:
            r.fail(f"{what}: {k}={v} is not a 0..1 fraction")
    g, gy = obj.get("growth"), obj.get("growth_years")
    if g is not None and not (is_num(g) and abs(g) <= GROWTH_MAX):
        r.fail(f"{what}: growth={g!r} must be null or a fraction within ±{GROWTH_MAX:.0%}")
    if gy is not None and not (isinstance(gy, list) and len(gy) == 2 and all(is_int(v) for v in gy)
                               and gy[0] < gy[1]):
        r.fail(f"{what}: growth_years must be null or [earlier, later] ints, got {gy!r}")
    elif g is not None and gy is None:
        r.fail(f"{what}: growth without growth_years")


def check_growth(r: Report, docs: dict) -> None:
    """One growth window everywhere, ending at nation.json's year, and every province and the
    nation have a rate whenever the window is set (their borders are fixed)."""
    nat = docs.get("nation.json") if isinstance(docs.get("nation.json"), dict) else None
    nation = nat.get("nation") if nat and isinstance(nat.get("nation"), dict) else None
    provinces = [p for p in docs.get("provinces.json") or [] if isinstance(p, dict)]
    cities = [c for c in docs.get("cities.json") or [] if isinstance(c, dict)]
    fixed = [("nation.json nation", nation)] if nation else []
    fixed += [(f"provinces.json {p.get('pruid')}", p) for p in provinces]
    rows = fixed + [(f"cities.json {c.get('id')}", c) for c in cities]
    windows = {tuple(o["growth_years"]) for _, o in rows if isinstance(o.get("growth_years"), list)}
    bad = 0
    if len(windows) > 1:
        r.fail(f"growth_years differ between rows: {sorted(windows)}")
        bad += 1
    year = nat.get("year") if nat else None
    for w in windows:
        if is_int(year) and len(w) == 2 and w[1] != year:
            r.fail(f"growth_years end in {w[1]} but nation.json year is {year} (growth must end "
                   f"at the year shown)")
            bad += 1
    for what, o in fixed:
        if o.get("growth_years") is not None and o.get("growth") is None:
            r.fail(f"{what}: growth is null although growth_years is set (provinces and the "
                   f"nation always have one)")
            bad += 1
    if not bad and windows:
        (w,) = windows
        r.ok(f"growth: one window {w[0]}→{w[1]} ending at nation.json year; every province "
             f"and the nation have a rate")


def check_banners(r: Report, banners, scatter) -> None:
    """The banner rule (ranks rising with zoom, a few lifts) and the scatter floor."""
    ranks = banners.get("ranks") if isinstance(banners, dict) else None
    ok = (isinstance(ranks, list) and ranks and set(banners) == {"ranks", "lifts"}
          and all(isinstance(s, list) and len(s) == 2 and all(is_int(v) and v > 0 for v in s)
                  for s in ranks)
          and all(a[0] < b[0] and a[1] < b[1] for a, b in zip(ranks, ranks[1:]))
          and is_int(banners["lifts"]) and 0 <= banners["lifts"] <= 5)
    if not ok:
        r.fail("nation.json banners: must be {ranks: [[radius, count]] rising, lifts 0..5}")
    if not (isinstance(scatter, dict) and set(scatter) == {"min_population"}
            and is_int(scatter["min_population"]) and scatter["min_population"] > 0):
        r.fail("nation.json economy_scatter: must be {min_population > 0}")


def check_nation(r: Report, nat) -> list[str]:
    """Validate nation.json; returns the yield keys it defines (for the city/province checks)."""
    keys = ["vintage", "year", "gdp_vintage", "nation", "yields", "industries", "rules",
            "specialty", "banners", "economy_scatter"]
    if not need_keys(r, "nation.json", nat, keys):
        if not isinstance(nat, dict):
            return YIELD_KEYS
        return [y.get("key") for y in nat.get("yields", []) if isinstance(y, dict)]
    fails_before = r.count("FAIL")
    if not isinstance(nat["vintage"], str) or not is_int(nat["year"]):
        r.fail("nation.json: vintage must be a string and year an int")
    if nat["gdp_vintage"] is not None and not isinstance(nat["gdp_vintage"], str):
        r.fail("nation.json: gdp_vintage must be a string or null")
    out = []
    for y in nat["yields"]:
        what = f"nation.json yield {y.get('key') if isinstance(y, dict) else y!r}"
        if not need_keys(r, what, y, ["key", "icon", "emoji", "label", "color", "unit",
                                      "description"]):
            continue
        out.append(y["key"])
        if y["unit"] not in YIELD_UNITS or not COLOR.match(str(y["color"])):
            units = "|".join(YIELD_UNITS)
            r.fail(f"nation.json yield {y['key']}: unit must be {units} and color #hex")
    labels = nat["industries"]
    if not isinstance(labels, dict) or not all(isinstance(v, str) for v in labels.values()):
        r.fail("nation.json: industries must be {key: label}")
    rules = nat["rules"]
    if not (isinstance(rules, dict) and set(rules) == set(RULES)
            and all(isinstance(v, str) and v for v in rules.values())):
        r.fail(f"nation.json rules: must be {{{', '.join(RULES)}}} with the rule text of each")
    spec = nat["specialty"]
    if not (isinstance(spec, dict) and set(spec) == {"min_share", "min_lq"}
            and is_num(spec["min_share"]) and 0 < spec["min_share"] < 1
            and is_num(spec["min_lq"]) and spec["min_lq"] >= 1):
        r.fail("nation.json specialty: must be {min_share in (0, 1), min_lq >= 1}")
    check_banners(r, nat["banners"], nat["economy_scatter"])
    check_gdp_texts(r, nat)
    if need_keys(r, "nation.json nation", nat["nation"], ECON_KEYS):
        check_econ(r, "nation.json nation", nat["nation"], out)
    if r.count("FAIL") == fails_before:
        r.ok(f"nation.json: {nat['vintage']}, yields {out}, {len(rules)} selection rules")
    return out


def check_gdp_texts(r: Report, nat: dict) -> None:
    """gdp_ranks (the label of an unranked estimate), descriptions, Canada's GDP per person."""
    g = nat.get("gdp_ranks")
    if not (isinstance(g, dict) and set(g) == {"keys", "unranked"} and g["keys"] == GDP_RANK_KEYS
            and isinstance(g["unranked"], str) and g["unranked"]):
        r.fail(f"nation.json gdp_ranks: must be {{keys: {GDP_RANK_KEYS}, unranked: text}}")
    d = nat.get("descriptions")
    if not (isinstance(d, dict) and set(d) == set(DESCRIPTIONS)
            and all(isinstance(v, str) and v for v in d.values())):
        r.fail(f"nation.json descriptions: must be {{{', '.join(DESCRIPTIONS)}}} with text")
    pc = nat["nation"].get("gdp_per_capita") if isinstance(nat["nation"], dict) else None
    if pc is not None and not (is_int(pc) and pc > 0):
        r.fail(f"nation.json nation gdp_per_capita: must be null or a positive int, got {pc!r}")
