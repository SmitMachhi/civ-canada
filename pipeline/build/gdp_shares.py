"""GDP of the cities outside the 41 CMAs of Table 36-10-0468: an estimate (method `gdp_share`,
docs/DATA_CONTRACTS.md "Estimates").

The table publishes, per province, one GDP row for everywhere outside its CMAs ("Non-census
metropolitan areas"); P.E.I. and the territories have no CMA, so their whole GDP stands in. That
total is shared among the province's other cities and its rural remainder in proportion to employed
residents (Census Profile 2225, counted where people live). A city across a provincial border gets
a share in each province, by its provincial parts (Census Profile 2021S0505 / 2021S0506). The
table has no industry breakdown for these rows, so nothing is weighted by industry.

Helper module (no build()): cities.py fills the estimates with fill(); estimates.py stores
the totals and the back-test (the same rule applied to the 41 CMAs) in the method record.
Limits: employment is counted where people live and GDP where the work is done, so commuter towns
come out too high and resource towns too low.
"""

from __future__ import annotations

import statistics

METHOD = "gdp_share"
EMPLOYED = "2225"
PART = ("S0505", "S0506")  # Census Profile provincial parts of a CMA / a CA


def employed(city: dict, geos: dict) -> dict[str, float]:
    """{pruid: employed residents} of a city, by provincial part where it crosses a border."""
    parts = {k[9:11]: v[EMPLOYED] for k, v in geos.items()
             if k[4:9] in PART and k[11:] == city["id"]}
    if not parts:
        if len(city["id"]) == 7:  # a fill city: one census subdivision
            rec = geos["2021A0005" + city["id"]]
        else:
            rec = geos[("2021S0503" if city["metro"] else "2021S0504") + city["id"]]
        parts = {city["provinces"][0]: rec[EMPLOYED]}
    assert sorted(parts) == sorted(city["provinces"]), (city["name"], parts)
    assert all(v for v in parts.values()), (city["name"], parts)
    return parts


def shares(cities: list[dict], geos: dict, gdp: dict) -> tuple[dict, dict]:
    """({city id: estimated GDP, CAD}, {pruid: {published, cities, rest}}) for every city that is
    not a CMA of the table. The cities' parts and the rest add up to the published total."""
    weights = {c["id"]: employed(c, geos) for c in cities}
    cma = {p for c in cities if c["metro"] for p in weights[c["id"]]}
    totals, est = {}, {}
    for p, total in gdp["provinces"].items():
        assert (p in cma) == (p in gdp["non_cma"]), f"province {p}: non-CMA row vs CMAs"
        published = gdp["non_cma"][p] if p in cma else total
        outside = geos["2021A0002" + p][EMPLOYED] - sum(
            weights[c["id"]].get(p, 0) for c in cities if c["metro"])
        mine = [(c["id"], weights[c["id"]][p]) for c in cities
                if not c["metro"] and p in weights[c["id"]]]
        for cid, e in mine:
            est[cid] = est.get(cid, 0) + published * e / outside
        rest = published * (outside - sum(e for _, e in mine)) / outside
        part = sum(published * e / outside for _, e in mine)
        assert rest >= 0 and abs(part + rest - published) <= 1e-6 * published, p
        totals[p] = {"published": round(published), "cities": round(part), "rest": round(rest)}
    return {k: round(v) for k, v in est.items()}, totals


def fill(cities: list[dict], geos: dict, gdp: dict) -> int:
    """Set the estimated GDP (and gold yield) and its row flag on every non-CMA city; returns how
    many. The cities marked `metro` must be exactly the table's CMAs."""
    assert {c["id"] for c in cities if c["metro"]} == set(gdp["cmas"]), "CMAs vs the GDP table"
    estimated, _ = shares(cities, geos, gdp)
    for c in cities:
        if c["id"] in estimated:
            c["gdp"] = c["yields"]["gold"] = estimated[c["id"]]
            c["estimates"] = {"gdp": [METHOD]}
    return len(estimated)


def back_test(cities: list[dict], geos: dict, gdp: dict) -> dict:
    """The rule applied to the 41 CMAs (each province's whole GDP shared among all its cities
    and its remainder by employed residents) against their published GDP."""
    errors = []
    for c in cities:
        if not c["metro"]:
            continue
        est = sum(gdp["provinces"][p] * e / geos["2021A0002" + p][EMPLOYED]
                  for p, e in employed(c, geos).items())
        errors.append((c["name"], est / gdp["cmas"][c["id"]] - 1))
    size = sorted(abs(e) for _, e in errors)
    worst = sorted(errors, key=lambda x: -abs(x[1]))[:5]
    return {"n": len(errors), "median_abs_error": round(statistics.median(size), 3),
            "p90_abs_error": round(size[int(0.9 * (len(size) - 1))], 3),
            "worst": [[n, round(e, 3)] for n, e in worst]}
