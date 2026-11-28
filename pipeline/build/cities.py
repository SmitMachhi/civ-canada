"""Cities = the 152 CMAs and CAs, plus the most populous census subdivision of each province or
territory that has neither (metros.fill_areas), placed at the CGNDB point of their principal CSD.

Each city keeps its true position (x, y) and gets one Canadian land cell for its banner (see
placement.py), its member CSDs, a hex footprint from its CMA/CA boundary, the 2021 Census Profile
figures, GDP where StatCan publishes it (CMAs), 2016 → 2021 growth, ranks among all cities and its
5 nearest peers by population. The selection rules (metros.py) go to nation.json `rules`.
"""

from __future__ import annotations

from ..core.geo import MapProjection, Shape
from ..core.hexgrid import HexGrid
from ..core.store import load_interim, load_interim_payload, write_web
from . import centres, city_ranks, gdp_industries, gdp_shares, metros, placement, ranking, seats
from .growth import growth
from .yields import INDUSTRIES, PER_CAPITA, YIELDS, economy, per_capita, per_capita_reason
from .yields import rent_burden_text, total_income

REQUIRES = ["_world", "statcan_boundaries", "sac_2021", "census_population", "cgndb",
            "census_profile", "metro_gdp", "gdp_industry", "cma_estimates", "natural_earth_places",
            "income_metros"]
PRODUCES = ["cities.json", "nation.json"]

RANK_KEYS = ["population", "gdp", "gdp_per_capita", "growth"] + [y["key"] for y in YIELDS]
DGUID = {True: "2021S0503", False: "2021S0504"}  # Census Profile prefix of a CMA / CA
SPECIALTY = {"min_share": 0.02, "min_lq": 1.15}  # the banner badge rule, read by the browser
SPECIALTY_RULE = (
    "A city's banner badge is its most over-represented industry: the highest location quotient "
    "(the industry's share of the city's labour force over its share of Canada's), among "
    f"industries holding at least {SPECIALTY['min_share']:.0%} of the city's labour force, shown "
    f"only when that quotient is at least {SPECIALTY['min_lq']:g}.")
# Banners: [hex radius in css px below which, how many of the most populous cities in view may get
# a banner]; closer than the last step every city in view may. Canada has few big metros, so a
# population floor would leave the national view with three names.
BANNERS = {"ranks": [[5, 10], [8, 18], [14, 36], [24, 60], [40, 100], [70, 140]], "lifts": 3}
BANNER_RULE = (
    "City banners: the selected city and the national capital first, then the most populous "
    "cities in view, up to " + ", ".join(f"{n} below a hex radius of {r} px" for r, n
                                          in BANNERS["ranks"])
    + ", and every city closer in, within a count budget that grows with the screen. A banner "
    f"with no room beside its city may rise up to {BANNERS['lifts']} rows on a leader line "
    "while the yield rows are hidden; otherwise it is left out. A banner left out keeps the "
    "places it tried, so no smaller city's banner stands where a bigger city's could not.")
POP_STATUS = (
    "A year marked preliminary is Statistics Canada's preliminary postcensal estimate: published, "
    "to be revised, not an estimate made here. Table 17-10-0148, note: \"{note}\"")
ECONOMY_SCATTER = {"min_population": 250000}
ECONOMY_SCATTER_RULE = (
    "The Economy advisor's city scatter shows cities of at least "
    f"{ECONOMY_SCATTER['min_population']:,} people unless All is chosen: smaller cities crowd "
    "the chart, and their GDP is an estimate.")


def pop_series(series: dict | None, since: int) -> dict | None:
    """{year: population} from the census year `since` to the latest estimate, or None."""
    if series is None:
        return None
    return {y: v for y, v in sorted(series.items()) if int(y) >= since}


def pop_status(series: dict | None, status: dict) -> dict | None:
    """{year: "preliminary"} of the years of `series` the table marks so (cma_estimates
    `status`, read from its metadata), or None without a series."""
    return None if series is None else {y: s for y, s in status.items() if y in series}


def city(area, proj, csd_pop, points, prname, profile, gdp) -> dict:
    principal = metros.principal_csd(area, csd_pop)
    pr = principal["csduid"][:2]
    pt = metros.city_point(points, principal["name"], prname[pr])
    x, y = proj(pt["lon"], pt["lat"])
    csds = sorted(c["csduid"] for c in area["csds"])
    provs = [pr] + sorted({c[:2] for c in csds} - {pr})
    rec = profile[area.get("dguid") or DGUID[area["metro"]] + area["cmauid"]]
    name, full = metros.display_names(area["title"])
    assert rec["1"], f"{full}: no 2021 population"
    return {
        "id": area["cmauid"], "name": name, "full": full, "provinces": provs,
        "metro": area["metro"], "capital": area["cmauid"] == metros.CAPITAL_CMA,
        "principal": {**principal, "cgndb": pt["id"]},
        "x": round(x, 1), "y": round(y, 1), "csds": csds,
        **economy(rec, gdp["cmas"].get(area["cmauid"]), gdp["year"]), **growth(rec),
        "pop_series": None, "pop_status": None,  # set in build() from cma_estimates
    }


def city_shapes(proj, parts: list[dict]) -> dict[str, Shape]:
    rings: dict[str, list] = {}
    for p in parts:
        projected = ([proj(lon, lat) for lon, lat in r] for r in p["rings"])
        rings.setdefault(p["cmauid"], []).extend(projected)
    return {code: Shape(rs) for code, rs in rings.items()}


def place(cities, world, shapes) -> None:
    grid, owner = HexGrid(**world["grid"]), world["owner"]
    feet = placement.footprints(grid, owner, shapes)
    prov_idx = {p: i for i, p in enumerate(world["provinces"])}
    div_idx = {d: i for i, d in enumerate(world["divisions"])}

    def home(c):
        return prov_idx[c["principal"]["csduid"][:2]], div_idx[c["principal"]["csduid"][:4]]

    touched = placement.footprints(grid, owner, shapes, need=1)  # the "cell" rule's city area
    log = placement.banner_cells(grid, owner, world["division"], cities, home, touched)
    log["one-hex footprint"] = []
    for c in cities:
        cells = feet.get(c["id"], set())
        if not cells:
            log["one-hex footprint"].append(c["name"])
        c["footprint"] = sorted(cells | {c["cell"]})
    for label, names in log.items():
        if names:
            more = " …" if len(names) > 8 else ""
            print(f"    {len(names)} {label}: {', '.join(names[:8])}{more}")


def build() -> None:
    world = load_interim("_world")
    bounds = load_interim("statcan_boundaries")
    profile_payload = load_interim_payload("census_profile")
    profile = profile_payload["data"]["geos"]
    gdp_payload = load_interim_payload("metro_gdp")
    gdp = gdp_payload["data"]
    proj = MapProjection(**world["projection"])
    points = metros.point_index(load_interim("cgndb")["places"])
    prname = {p["pruid"]: p["name"] for p in bounds["provinces"]}
    census = load_interim("census_population")
    areas = load_interim("sac_2021")["areas"]
    areas += metros.fill_areas(world["provinces"], areas, census["csds"], census["names"])
    cities = [city(a, proj, census["csds"], points, prname, profile, gdp) for a in areas]
    cities.sort(key=lambda c: -c["population"])
    estimates = load_interim("cma_estimates")
    income = load_interim("income_metros")
    for c in cities:
        c["pop_series"] = pop_series(estimates["areas"].get(c["id"]),
                                     profile_payload["data"]["year"])
        c["pop_status"] = pop_status(c["pop_series"], estimates["status"])
        c.update(total_income(income, c["id"]))
    shapes = city_shapes(proj, bounds["cmas"])
    for line in centres.recentre(cities, centres.centres(proj, bounds["centres"], profile), shapes):
        print(f"    moved to a population centre: {line}")
    place(cities, world, shapes)
    seat = seats.seats(cities, load_interim("natural_earth_places")["places"],
                       bounds["provinces"], proj)
    for c in cities:
        c["seat"] = seat.get(c["id"])
    estimated = gdp_shares.fill(cities, profile, gdp)
    for c in cities:
        c["gdp_per_capita"] = per_capita(c["gdp"], c["pop_series"], c["gdp_year"])
        c["missing"] = {}
        if c["gdp"] is not None and c["gdp_per_capita"] is None:
            c["missing"]["gdp_per_capita"] = per_capita_reason(c["name"], c["gdp_year"])
    city_ranks.add_ranks(cities, RANK_KEYS)
    print(f"    {len(cities)} cities; {estimated} with estimated GDP")
    write_web("cities.json", cities)
    write_web("nation.json", nation_doc(profile_payload, gdp_payload, estimates))


def nation_doc(profile_payload: dict, gdp_payload: dict, estimates: dict) -> dict:
    profile, gdp = profile_payload["data"]["geos"], gdp_payload["data"]
    by_industry = load_interim_payload("gdp_industry")
    nation = {**economy(profile["2021A000011124"], gdp["nation"], gdp["year"]),
              "gdp_per_capita": per_capita(gdp["nation"], estimates["canada"], gdp["year"]),
              **gdp_industries.fields(by_industry["data"], by_industry["data"]["nation"]),
              **growth(profile["2021A000011124"]),
              "low_income": round(profile["2021A000011124"]["331"] / 100, 3)}
    return {
        "vintage": profile_payload["vintage"], "year": profile_payload["data"]["year"],
        "gdp_vintage": gdp_payload["vintage"], "gdp_industry_vintage": by_industry["vintage"],
        "gdp_industries": gdp_industries.industries(by_industry["data"]),
        "nation": nation, "yields": YIELDS,
        "descriptions": {"gdp_per_capita": PER_CAPITA.format(year=gdp["year"]),
                         "rent_burden": rent_burden_text(profile_payload["data"]["characteristics"],
                                                         profile_payload["data"]["year"]),
                         "pop_status": POP_STATUS.format(note=estimates["status_note"])},
        "industries": {k: label for k, (_, label) in INDUSTRIES.items()},
        "rules": {**metros.RULES, "specialty": SPECIALTY_RULE, "banners": BANNER_RULE,
                  "economy_scatter": ECONOMY_SCATTER_RULE, "seat": seats.RULE,
                  "gdp_ranks": city_ranks.GDP_RANK_RULE, "ranks": ranking.RULE},
        "specialty": SPECIALTY, "banners": BANNERS, "economy_scatter": ECONOMY_SCATTER,
        "gdp_ranks": city_ranks.GDP_RANKS,
        "sources": [s for s in REQUIRES if not s.startswith("_")],
    }
