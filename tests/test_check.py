"""pipeline.check on a synthetic v3 dataset: the real 135 x 132 grid, mostly sea, with one land
cell per province or territory (three for Newfoundland and Labrador) and one foreign cell."""

import copy
import json
import math
import tempfile
import unittest
from pathlib import Path

from pipeline import check
from pipeline.core import lensfiles
from pipeline.checks.econ import YIELD_KEYS
from pipeline.build.ownership import DIVISION_RULE
from pipeline.build.postal import POSTAL
from pipeline.checks.world import COVER_KEYS, GRID, PCT_KEYS, PRUIDS

N = GRID["cols"] * GRID["rows"]
HEX_AREA = 1.5 * math.sqrt(3) * 25.0**2
LAND = list(range(13)) + [13, 14]  # cell k < 13 is province k; 13 and 14 are province 0 too
FOREIGN = 15
YIELDS = {"food": 10, "production": 20, "gold": 3.5e9, "science": 5, "culture": None}
ECON = {"population": 1000, "employed": 500, "yields": YIELDS,
        "jobs": {"agriculture": 10, "mining": None}, "median_income": 60000, "median_rent": 1200,
        "home_value": 300000, "unemployment": 0.05, "rent_burden": 0.24, "gdp": 3.5e9,
        "gdp_year": 2022, "growth": 0.031, "growth_years": [2016, 2021]}
RULES = {k: "rule text"
         for k in ("cities", "principal", "point", "footprint", "cell", "capital", "fill",
                   "centre", "specialty", "banners", "economy_scatter", "seat", "gdp_ranks",
                   "ranks")}


def owner_of(i):
    return min(i, 12) if i < 13 else 0 if i in LAND else -2 if i == FOREIGN else -1


def world():
    owner = [owner_of(i) for i in range(N)]
    land = [o >= 0 for o in owner]
    return {
        "version": 3, "grid": dict(GRID), "width": 5793.3, "height": 4908.3, "margin": 200,
        "sources": ["landcover_2020"],
        "owner": owner, "division": [o if o >= 0 else -1 for o in owner],
        "elev": [10 if o != -1 else -50 for o in owner], "elev_max": [20 if g else 0 for g in land],
        "water": [0 if o != -1 else 1 for o in owner], "relief": [1 if g else 0 for g in land],
        "cover": [1 if g else 0 for g in land],
        "pct": {k: [50 if k == "forest" and g else 0 for g in land] for k in PCT_KEYS},
        "tables": {
            "water": [{"id": i, "name": n}
                      for i, n in enumerate(["Land", "Ocean", "Coast", "Lake"])],
            "relief": [{"id": i, "name": n}
                       for i, n in enumerate(["Flat", "Hills", "Mtns", "Peaks"])],
            "cover": [{"id": i, "key": k, "name": k, **({"color": "#123456"} if i else {})}
                      for i, k in COVER_KEYS.items()]},
        "provinces": [{"pruid": p, "abbr": f"P{p}", "postal": POSTAL[p], "name": f"Province {p}",
                       "territory": p >= "60"} for p in PRUIDS],
        "rules": {"postal": "Two-letter codes: an identifier standard.",
                  "division": DIVISION_RULE},
        "divisions": [{"cduid": f"{p}01", "name": f"Division {p}"} for p in PRUIDS],
        "rivers": [{"name": "Big", "rank": 1, "pts": [1.0, 1.0, 50.0, 30.0]}],
    }


def city(cid, name, cell, pop, ranks, peers):
    principal = {"csduid": "1001519", "name": name, "cgndb": "ABCDE"}
    return {"id": cid, "name": name, "full": name, "provinces": ["10"], "metro": cid == "001",
            "capital": cid == "001", "principal": principal,
            "x": 1.0, "y": 1.0, "cell": cell, "csds": ["1001519", "1001542"], **ECON,
            "population": pop, "footprint": sorted({cell, 13}), "ranks": ranks, "peers": peers,
            "pop_series": {"2016": 990, "2021": pop, "2022": pop},
            "gdp_per_capita": round(ECON["gdp"] / pop), "pop_status": {"2022": "preliminary"},
            "missing": {}}


def cities():
    # Equal values share a rank; Small has the higher GDP per person and fewer people.
    ranks = {"population": 1, "gdp": 1, "gdp_per_capita": 2, "growth": 1,
             **{k: (None if v is None else 1) for k, v in YIELDS.items()}}
    small = {**ranks, "population": 2, "gdp_per_capita": 1}
    big = city("001", "Big", 0, 1000, ranks, ["011"])
    lone = city("011", "Small", 14, 10, small, ["001"])
    lone["provinces"] = list(PRUIDS)  # so every province and territory has a city
    return [big, lone]


GDP_CODES = ["BS210", "GS620"]
def gdp_ind():
    return {"gdp_by_industry": {"BS210": 30.0, "GS620": 70.0}, "gdp_industry_total": 100.0,
            "gdp_industry_share": {"BS210": 0.3, "GS620": 0.7},
            "gdp_industry_year": 2023}


def provinces():
    rows = []
    for k, p in enumerate(PRUIDS):
        y = {key: (None if v is None else v + 12 - k) for key, v in YIELDS.items()}
        ranks = {key: (None if v is None else k + 1) for key, v in y.items()}
        rows.append({"pruid": p, "abbr": f"P{p}", "name": f"Province {p}", "territory": p >= "60",
                     **ECON, **gdp_ind(), "yields": y, "ranks": ranks,
                     "label": {"x": 10, "y": 10, "angle": 0, "size": 14},
                     "land": {key: (0.5 if key == "forest" else 0.0) for key in PCT_KEYS},
                     "faith": 0.6,
                     "energy": {"unit": "MW", "total": 4 * k, "by_type": {"hydro": 4 * k},
                                "plants": {"hydro": min(k, 1)}, "note": "All plants."}
                     if k else None})
    return rows


def lenses():
    dens = [None] * N
    for i in (0, 13, 14):
        dens[i] = 1000 / HEX_AREA
    for i in range(1, 13):
        dens[i] = 100 / HEX_AREA
    land = [0.5 if owner_of(i) >= 0 else None for i in range(N)]
    base = {"group": "land", "icon": "l", "emoji": "*", "unit": "share of land", "format": "pct",
            "scale": "linear", "domain": [0, 1], "ramp": ["#000000", "#ffffff"],
            "higher_is": "neutral", "source": "landcover_2020", "description": "d", "note": "n"}
    density = {**base, "id": "density", "group": "people", "name": "Population",
               "unit": "people / km²", "format": "float", "scale": "log", "domain": [0.01, 2000],
               "source": "census_population", "values": dens}
    groups = [{"id": "people", "name": "People"}, {"id": "land", "name": "Land"}]
    return {"vintage": "2021 Census", "groups": groups, "no_value": "not available",
            "lenses": [density]
            + [{**base, "id": i, "name": i, "values": list(land)}
               for i in ("forest", "farmland", "developed")]
            + [{**base, "id": i, "name": i, "values": list(land)} for i in DIVISION_LENSES]
            + [{**base, "id": "faith_tradition", "name": "t", "format": "category",
                "domain": [0, 1], "categories": [{"id": "a", "name": "A", "color": "#000000"},
                               {"id": "b", "name": "B", "color": "#ffffff"}],
                "values": [0 if v is not None else None for v in land]}]}


DIVISION_LENSES = ("income", "home", "low_income", "age", "immigrants", "french", "indigenous",
                   "bachelors", "broadband", "commute", "homeownership", "wellbeing", "provider",
                   "faith")


def sources():
    files = [{"file": "a", "url": "u", "retrieved": "t", "sha256": "s", "bytes": 1}]
    return [{"id": i, "title": "T", "publisher": "StatCan", "homepage": "h", "license": "OL",
             "license_url": "https://example.org/licence",
             "attribution": "Adapted from Statistics Canada.", "description": "d",
             "used_for": ["lenses"], "vintage": "2021", "files": files}
            for i in ("census_population", "landcover_2020")]


def dataset():
    nation = {"vintage": "2021 Census", "year": 2021, "gdp_vintage": "GDP 2022",
              "nation": {**ECON, **gdp_ind()}, "gdp_industry_vintage": "GDP by industry, 2023",
              "gdp_industries": [{"code": "BS210", "name": "Mining", "sector": "agriculture",
                                  "no_sector": None},
                                 {"code": "GS620", "name": "Government health", "sector": None,
                                  "no_sector": "Counted by its work."}],
              "industries": {"agriculture": "Agriculture"}, "rules": RULES,
              "specialty": {"min_share": 0.02, "min_lq": 1.15},
              "banners": {"ranks": [[5, 10], [70, 140]], "lifts": 3},
              "economy_scatter": {"min_population": 250000}, "sources": ["census_population"],
              "gdp_ranks": {"keys": ["gdp", "gdp_per_capita", "gold"], "unranked": "estimate"},
              "descriptions": {"gdp_per_capita": "GDP ÷ estimate", "pop_status": "note",
                               "rent_burden": "medians"},
              "yields": [{"key": k, "icon": f"y-{k}", "emoji": "*", "label": k, "color": "#7fbf3f",
                          "unit": "cad" if k == "gold" else "labour_force", "description": "d"}
                         for k in YIELD_KEYS]}
    samples = [[owner_of(i)] * 7 if owner_of(i) >= 0 else [] for i in range(N)]
    interim = {
        "_world": {"data": {"divisions": [f"{p}01" for p in PRUIDS], "division_samples": samples}},
        "census_population": {"data": {"divisions": {
            f"{p}01": (3000 if p == "10" else 100) for p in PRUIDS}}},
    }
    web = {"world.json": world(), "cities.json": cities(), "provinces.json": provinces(),
           "nation.json": nation, "lenses.json": lenses(), "sources.json": sources()}
    return web, interim


def run_check(web, interim, **kw):
    with tempfile.TemporaryDirectory() as tmp:
        wd, idir = Path(tmp) / "web", Path(tmp) / "interim"
        wd.mkdir()
        idir.mkdir()
        for name, doc in web.items():
            if name == "lenses.json" and isinstance(doc, dict) and "lenses" in doc:
                lensfiles.write_split(wd, doc)
            elif doc is not None:
                (wd / name).write_text(json.dumps(doc), encoding="utf-8")
        for name, doc in interim.items():
            (idir / f"{name}.json").write_text(json.dumps(doc), encoding="utf-8")
        return check.run(wd, idir, quiet=True, **kw)


def levels(rep, level):
    return [m for lv, m in rep.lines if lv == level]


def drop_province(web, interim, k=12):
    """Remove province index k (Nunavut by default) everywhere, as if its outline were missing."""
    w = web["world.json"]
    del w["provinces"][k]
    for i in range(N):
        if w["owner"][i] == k:
            w["owner"][i], w["water"][i], w["division"][i] = -1, 1, -1
            w["cover"][i], w["relief"][i], w["elev"][i], w["elev_max"][i] = 0, 0, -50, 0
            for key in PCT_KEYS:
                w["pct"][key][i] = 0
            for lens in web["lenses.json"]["lenses"]:
                lens["values"][i] = None
    del web["provinces.json"][k]


def mutate(change):
    web, interim = dataset()
    web = copy.deepcopy(web)
    change(web)
    return web, interim


def setp(path, key, value):
    """A mutation that sets doc[...path...][key] = value (path: keys/indices from the file name)."""
    def change(web):
        obj = web
        for p in path:
            obj = obj[p]
        obj[key] = value
    return change


W, C, P, NAT = "world.json", "cities.json", "provinces.json", "nation.json"
L, S = "lenses.json", "sources.json"
CASES = {
    # world.json
    "v2 world": setp([W], "version", 2),
    "grid of another size": setp([W, "grid"], "cols", 117),
    "owner out of range": setp([W, "owner"], 0, 13),
    "province order": lambda w: w[W]["provinces"].reverse(),
    "province without land": setp([W, "owner"], 5, 0),
    "territory not a bool": setp([W, "provinces", 10], "territory", "yes"),
    "division not 4 digits": setp([W, "divisions", 0], "cduid", "101"),
    "divisions unsorted": lambda w: w[W]["divisions"].reverse(),
    "land cell without division": setp([W, "division"], 3, -1),
    "division on sea": setp([W, "division"], 100, 0),
    "division outside its province": setp([W, "division"], 13, 4),
    "cover id 6": setp([W, "cover"], 0, 6),
    "cover table with id 6": lambda w: w[W]["tables"]["cover"].append(
        {"id": 6, "key": "pasture", "name": "Pasture", "color": "#8fb04e"}),
    "cover table without tundra": lambda w: w[W]["tables"]["cover"].pop(),
    "relief on water": setp([W, "relief"], 100, 2),
    "pct over 100": setp([W, "pct", "crop"], 0, 90),
    "pct on a foreign cell": setp([W, "pct", "forest"], FOREIGN, 30),
    "pct still has pasture": setp([W, "pct"], "pasture", [0] * N),
    "water above sea level": setp([W, "elev"], 100, 500),
    "river rank not int": setp([W, "rivers", 0], "rank", "x"),
    # lenses.json
    "lens value on water": setp([L, "lenses", 0, "values"], 100, 5.0),
    "lens wrong length": lambda w: w[L]["lenses"][0]["values"].pop(),
    "core lens missing": lambda w: w[L]["lenses"].pop(),
    "pct lens as percent": setp([L, "lenses", 1, "values"], 0, 50.0),
    "lens format usd": setp([L, "lenses", 1], "format", "usd"),
    "lens no_value empty": setp([L], "no_value", ""),
    # cities.json
    "cities unsorted": lambda w: w[C].reverse(),
    "duplicate city id": setp([C, 1], "id", "001"),
    "CBSA-style id": setp([C, 0], "id", "47900"),
    "CSDUID city with two CSDs": setp([C, 1], "id", "1001519"),
    "a province without a city": setp([C, 1], "provinces", ["10"]),
    "bad yield key": setp([C, 0], "yields", {"food": 1}),
    "city in unknown province": setp([C, 0], "provinces", ["ZZ"]),
    "city with a postal code": setp([C, 0], "provinces", ["NL"]),
    "metro not a bool": setp([C, 0], "metro", "yes"),
    "capital not a bool": setp([C, 1], "capital", 0),
    "principal not a member": setp([C, 0, "principal"], "csduid", "1009999"),
    "principal without cgndb": lambda w: w[C][0]["principal"].pop("cgndb"),
    "provinces not led by the principal's": setp([C, 0], "provinces", ["11", "10"]),
    "csd not 7 digits": setp([C, 0], "csds", ["10015"]),
    "csds unsorted": lambda w: w[C][0]["csds"].reverse(),
    "growth over 25%": setp([C, 0], "growth", 0.4),
    "growth_years reversed": setp([C, 0], "growth_years", [2021, 2016]),
    "city missing growth": lambda w: w[C][1].pop("growth"),
    "growth windows differ": setp([C, 1], "growth_years", [2011, 2021]),
    "footprint without own cell": setp([C, 0], "footprint", [13]),
    "footprint unsorted": setp([C, 0], "footprint", [13, 0]),
    "footprint on water": setp([C, 0], "footprint", [0, 100]),
    "city on a hex of another province": lambda w: (setp([C, 0], "cell", 1)(w),
                                                    setp([C, 0], "footprint", [1, 13])(w)),
    "city missing footprint": lambda w: w[C][0].pop("footprint"),
    "pop_series negative": setp([C, 0, "pop_series"], "2021", -5),
    "pop_series bad year": setp([C, 0, "pop_series"], "y2", 5),
    "peer is self": setp([C, 0], "peers", ["001"]),
    "unknown peer": setp([C, 0], "peers", ["999"]),
    "city ranks missing key": lambda w: w[C][0]["ranks"].pop("gdp_per_capita"),
    "city ranks against value": lambda w: (setp([C, 0, "ranks"], "gdp_per_capita", 1)(w),
                                           setp([C, 1, "ranks"], "gdp_per_capita", 2)(w)),
    "city rank on null yield": setp([C, 0, "ranks"], "culture", 1),
    "estimated gdp ranked": setp([C, 1], "estimates", {"gdp": ["gdp_share"]}),
    "equal values ranked apart": setp([C, 1, "ranks"], "food", 2),
    "rank rule missing": lambda w: w[NAT]["rules"].pop("ranks"),
    "gdp_ranks without its label": setp([NAT, "gdp_ranks"], "unranked", ""),
    "gdp per person on the census count": setp([C, 0], "gdp_per_capita", 3.5e9 / 999),
    "gdp per person from another year": setp([C, 0, "pop_series"], "2022", None),
    "descriptions missing": lambda w: w[NAT].pop("descriptions"),
    "pop_status missing beside a series": setp([C, 0], "pop_status", None),
    "pop_status on a year outside the series": setp([C, 0, "pop_status"], "2030", "preliminary"),
    # provinces.json
    "province rows reversed": lambda w: w[P].reverse(),
    "province row missing": lambda w: w[P].pop(),
    "unemployment as percent": setp([P, 0], "unemployment", 5.0),
    "rank too big": setp([P, 0, "ranks"], "food", 14),
    "province missing econ fields": lambda w: [w[P][0].pop(k) for k in ("gdp", "median_income")],
    "ranks missing yield keys": setp([P, 0], "ranks", {"food": 1}),
    "ranks not a permutation": setp([P, 1, "ranks"], "food", 1),
    "ranks against yield order": lambda w: (setp([P, 0, "ranks"], "gold", 2)(w),
                                            setp([P, 1, "ranks"], "gold", 1)(w)),
    "rank on null yield": setp([P, 0, "ranks"], "culture", 1),
    "growth as percent": setp([P, 0], "growth", 3.1),
    "province growth null within a window": setp([P, 0], "growth", None),
    "label null": setp([P, 0], "label", None),
    "land as percent": setp([P, 0, "land"], "forest", 50),
    "faith as percent": setp([P, 0], "faith", 60),
    "land missing key": lambda w: w[P][0]["land"].pop("tundra"),
    "energy missing fields": setp([P, 0], "energy", {"unit": "MW"}),
    "energy total not the sum": setp([P, 0], "energy", {
        "unit": "MW", "total": 5, "by_type": {"hydro": 4}, "plants": {"hydro": 1}, "note": "n"}),
    "energy MW without a plant": setp([P, 0], "energy", {
        "unit": "MW", "total": 4, "by_type": {"hydro": 4}, "plants": {"hydro": 0}, "note": "n"}),
    "energy zero for no plant": setp([P, 0], "energy", {
        "unit": "MW", "total": 0, "by_type": {"hydro": 0}, "plants": {"hydro": 0}, "note": "n"}),
    # nation.json
    "string population": setp([NAT, "nation"], "population", "1000"),
    "nation missing econ fields":
        lambda w: [w[NAT]["nation"].pop(k) for k in ("population", "gdp")],
    "growth without years": setp([NAT, "nation"], "growth_years", None),
    "nation growth null within a window": setp([NAT, "nation"], "growth", None),
    "growth window ends before nation year": lambda w: [
        o.__setitem__("growth_years", [2011, 2016]) for o in (*w[C], *w[P], w[NAT]["nation"])],
    "yield in usd": setp([NAT, "yields", 2], "unit", "usd"),
    "rules missing": lambda w: w[NAT].pop("rules"),
    "rule without text": setp([NAT, "rules"], "point", ""),
    "specialty share of 2": setp([NAT, "specialty"], "min_share", 2),
    "banner ranks falling": setp([NAT, "banners"], "ranks", [[70, 140], [5, 10]]),
    "scatter floor of 0": setp([NAT, "economy_scatter"], "min_population", 0),
    "nation source unknown": lambda w: w[NAT].update(sources=["nowhere"]),
    "industry parts not the total": setp([P, 0, "gdp_by_industry"], "GS620", 80.0),
    "industry code missing": lambda w: w[NAT]["nation"]["gdp_by_industry"].pop("BS210"),
    "industry sector unknown": setp([NAT, "gdp_industries", 0], "sector", "mines"),
    "share over another total": setp([NAT, "nation", "gdp_industry_share"], "BS210", 0.29),
    "no sector without reason": setp([NAT, "gdp_industries", 1], "no_sector", None),
    "city with gdp by industry": setp([C, 0], "gdp_by_industry", {"BS210": 1.0}),
    # sources.json
    "sources without sha": lambda w: w[S][0]["files"][0].pop("sha256"),
    "empty attribution": setp([S, 0], "attribution", " "),
    "no licence link": lambda w: w[S][1].pop("license_url"),
    "second licence unlinked": setp([S, 1], "more_licenses", [{"license": "OGL"}]),
}


class CheckTest(unittest.TestCase):
    def test_clean_dataset_passes(self):
        rep = run_check(*dataset())
        self.assertEqual(levels(rep, "FAIL"), [])
        self.assertEqual(levels(rep, "WARN"), [])
        passes = levels(rep, "PASS")
        self.assertTrue(any("density conservation" in m and "100.00%" in m for m in passes))
        self.assertTrue(any("13 provinces and territories" in m for m in levels(rep, "PASS")))

    def test_a_missing_province_fails(self):
        web, interim = dataset()
        drop_province(web, interim)
        fails = " | ".join(levels(run_check(web, interim), "FAIL"))
        self.assertIn("missing ['62']", fails)

    def test_missing_required_fails(self):
        web, interim = dataset()
        web["provinces.json"] = None
        self.assertTrue(run_check(web, interim).failed)

    def test_split_lens_files_are_enforced(self):
        web, interim = dataset()
        with tempfile.TemporaryDirectory() as tmp:
            wd = Path(tmp)
            for name, doc in web.items():
                (wd / name).write_text(json.dumps(doc), encoding="utf-8")  # values in the index
            fails = check.run(wd, Path(tmp) / "none", quiet=True, builder_checks_=[])
            self.assertTrue(any("belong in lenses/" in m for m in levels(fails, "FAIL")))
            lensfiles.write_split(wd, web["lenses.json"])
            (wd / "lenses" / "density.json").unlink()
            fails = check.run(wd, Path(tmp) / "none", quiet=True, builder_checks_=[])
            self.assertTrue(any("density.json is missing" in m for m in levels(fails, "FAIL")))

    def test_contract_violations(self):
        for label, change in CASES.items():
            web, interim = mutate(change)
            with self.subTest(label):
                self.assertTrue(run_check(web, interim, builder_checks_=[]).failed, label)

    def test_published_zero_is_a_note(self):
        web, interim = dataset()
        web["cities.json"][0]["yields"] = {**YIELDS, "food": 0}
        interim["census_profile"] = {"data": {"geos": {"2021S0503001": {"2262": 0}}}}
        rep = run_check(web, interim)
        self.assertEqual(levels(rep, "WARN"), [])
        self.assertTrue(any("published as 0" in m for m in levels(rep, "NOTE")))

    def test_null_growth_is_fine(self):
        web, interim = dataset()
        web["cities.json"][1] = {**web["cities.json"][1], "growth": None}
        web["cities.json"][1]["ranks"] = {**web["cities.json"][1]["ranks"], "growth": None}
        web["provinces.json"][1] = {
            **web["provinces.json"][1], "growth": None, "growth_years": None}
        rep = run_check(web, interim)
        self.assertFalse(rep.failed)
        self.assertTrue(any("cities growth 2016→2021: 1 of 2" in m for m in levels(rep, "NOTE")))
        passes = levels(rep, "PASS")
        self.assertTrue(any(m.startswith("growth: one window 2016→2021") for m in passes))

    def test_estimated_gdp_unranked_passes(self):
        web, interim = dataset()
        small, big = web["cities.json"][1], web["cities.json"][0]
        small["estimates"] = {"gdp": ["gdp_share"]}
        small["ranks"].update(gdp=None, gdp_per_capita=None, gold=None)
        big["ranks"]["gdp_per_capita"] = 1
        self.assertFalse(run_check(web, interim, builder_checks_=[]).failed)

    def test_quality_warnings(self):
        web, interim = dataset()
        web["cities.json"][1]["cell"] = 0  # shares Big's cell
        web["cities.json"][1]["footprint"] = [0, 13]
        web["lenses.json"]["lenses"][0]["values"][0] *= 3  # breaks conservation
        lost = {"name": "Lost", "rank": 5, "pts": [-500.0, -500.0, -400.0, -450.0]}
        web["world.json"]["rivers"].append(lost)
        web["cities.json"][0]["yields"] = {**YIELDS, "food": 0}
        web["cities.json"][0]["ranks"] = {**web["cities.json"][0]["ranks"], "food": 2}
        web["cities.json"][1]["ranks"] = {**web["cities.json"][1]["ranks"], "food": 1}
        rep = run_check(web, interim)
        warns = " | ".join(levels(rep, "WARN"))
        self.assertFalse(rep.failed)
        for text in ("density conservation", "more than one city", "outside the map", "exactly 0"):
            self.assertIn(text, warns)

    def test_city_on_water_and_null_lens_share(self):
        web, interim = dataset()
        web["cities.json"][1]["cell"] = 100
        web["cities.json"][1]["footprint"] = [13, 100]
        web["lenses.json"]["lenses"][1]["values"][3] = None
        rep = run_check(web, interim)
        warns = " | ".join(levels(rep, "WARN"))
        self.assertIn("non-land cells: 1", warns)
        self.assertIn("lens forest: 6.7%", warns)

    def test_partial_land_share(self):
        """Cells half covered by division samples count half their area."""
        web, interim = dataset()
        interim["_world"]["data"]["division_samples"][0] = [0, 0, 0, -1, -1, -1, 0]  # 4/7 land
        rep = run_check(web, interim)
        self.assertTrue(any("density conservation" in m for m in levels(rep, "WARN")))

    def add_unsampled_division(self, web, interim, pop):
        """Division 1002 (Newfoundland and Labrador), with people but hit by no sample."""
        divs = web["world.json"]["divisions"]
        divs.insert(1, {"cduid": "1002", "name": "Division 1002"})
        wj = web["world.json"]
        wj["division"] = [d + 1 if d >= 1 else d for d in wj["division"]]
        wi = interim["_world"]["data"]
        wi["divisions"] = [d["cduid"] for d in divs]
        wi["division_samples"] = [
            [k + 1 if k >= 1 else k for k in s] for s in wi["division_samples"]]
        interim["census_population"]["data"]["divisions"]["1002"] = pop

    def test_city_on_another_province_fails(self):
        """Cell 1 is land of province 11; the first city's principal CSD is in province 10."""
        web, interim = dataset()
        web["cities.json"][0]["cell"] = 1
        web["cities.json"][0]["footprint"] = [1, 13]
        fails = levels(run_check(web, interim, builder_checks_=[]), "FAIL")
        self.assertTrue(any("another province than its principal" in m for m in fails))

    def test_capital_on_another_division_fails(self):
        """The capital keeps its province but shows a division that is not its principal CSD's."""
        web, interim = dataset()
        self.add_unsampled_division(web, interim, 0)
        web["cities.json"][0]["cell"] = 13
        web["world.json"]["division"][13] = 1  # cell 13 is province 10: division 1002
        rep = run_check(web, interim, builder_checks_=[])
        fails = levels(rep, "FAIL")
        self.assertTrue(any("whose census division is not its principal" in m for m in fails))

    def test_unsampled_division_placed_is_noted(self):
        """The lens carries the unsampled division's people (ratio exactly 1): only a NOTE."""
        web, interim = dataset()
        self.add_unsampled_division(web, interim, 3000)
        for i in (0, 13, 14):
            web["lenses.json"]["lenses"][0]["values"][i] *= 2  # now 6000 = divisions 1001 + 1002
        rep = run_check(web, interim)
        notes = levels(rep, "NOTE")
        self.assertTrue(any("hit by no sample" in m and "consistent" in m for m in notes))

    def test_dropped_unsampled_division_warns(self):
        """A division the builders dropped: the ratio is short by exactly its share."""
        web, interim = dataset()
        # 0.1%: inside the tolerance, only this line tells
        self.add_unsampled_division(web, interim, 5)
        rep = run_check(web, interim)
        self.assertTrue(any("density conservation" in m for m in levels(rep, "PASS")))
        self.assertTrue(any("hit by no sample" in m for m in levels(rep, "WARN")))


if __name__ == "__main__":
    unittest.main()
