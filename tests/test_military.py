"""military.json builder helpers and its check() on tiny synthetic inputs."""

import json
import tempfile
import unittest
from pathlib import Path

from pipeline.build import military_check, military_people, military_sites
from pipeline.build.military_rules import RULES, ZOOM
from pipeline.build.resource_place import Placer

PROJ = {"min_x": 0, "max_y": 0, "margin": 50, "lat1": 50, "lat2": 70, "lat0": 40, "lon0": -96}
GRID = {"radius": 25, "cols": 6, "rows": 6}
NAMES = {"24": "Quebec", "35": "Ontario"}


def world():
    owner = [0 if c % 6 < 3 else 1 for c in range(36)]
    return {"projection": PROJ, "grid": GRID, "owner": owner, "provinces": ["24", "35"]}


def prop(pid, ha, lat=40.0, lon=-96.0, csd="2466023"):
    return {"id": pid, "name": f" Site  {pid}", "use": "Military", "land_ha": ha, "lat": lat,
            "lon": lon, "accuracy_m": None, "csduid": csd, "pruid": csd and csd[:2],
            "parcels": 1}


class SitesTest(unittest.TestCase):
    def test_tiers_by_area_and_unknown_is_a_site(self):
        self.assertEqual([military_sites.tier(a) for a in (10, 9.99, 1, 0.5, None)],
                         ["major", "base", "base", "site", "site"])

    def test_city_of_csd_prefers_the_most_populous(self):
        cities = [{"id": "1", "population": 5, "csds": ["a"]},
                  {"id": "2", "population": 9, "csds": ["a", "b"]}]
        self.assertEqual(military_sites.city_of_csd(cities), {"a": "2", "b": "2"})

    def test_installations_place_list_and_sort(self):
        place = Placer(world(), NAMES)
        x, y = place.proj(-96, 40)
        lat_off = 89.0  # far outside the tiny frame
        defence = [prop("1", 50), prop("2", 2000), prop("3", None, lat=None, lon=None, csd=None),
                   prop("4", 30000, lat=lat_off)]
        items, unplaced = military_sites.installations(
            defence, place, {"24": "Quebec"}, {"2466023": "Montréal"}, {"2466023": "462"})
        self.assertEqual([it["id"] for it in items], ["2", "1"])
        self.assertEqual((items[0]["tier"], items[0]["area_km2"], items[0]["csd"]),
                         ("major", 20.0, "Montréal"))
        self.assertEqual((items[0]["division"], items[0]["cma"], items[0]["name"]),
                         ("2466", "462", "Site 2"))
        self.assertEqual({u["id"]: u["reason"] for u in unplaced},
                         {"4": "its point is beyond the map's edge",
                          "3": "no point in the directory"})
        self.assertTrue(abs(items[0]["x"] - x) < 1e-6 and abs(items[0]["y"] - y) < 1e-6)


CENSUS = {"nation": {"serving": 100, "persons_17plus": 10000},
          "provinces": {"24": {"serving": 40, "persons_17plus": 4000},
                        "35": {"serving": None, "persons_17plus": 6000}},
          "cmas": {"462": {"serving": 30, "persons_17plus": 1000}}}
CIVILIANS = {"year": 2026, "provinces": {"24": 5, "35": None}, "ncr": 7, "outside_canada": 1,
             "unknown": 0, "total": 13}
VETS = {"nation": {"veterans": 150, "persons_17plus": 10000},
        "provinces": {"24": {"veterans": 80, "persons_17plus": 4000},
                      "35": {"veterans": None, "persons_17plus": 6000}},
        "cmas": {"462": {"veterans": 50, "persons_17plus": 1000}}}
GDP = {"year": 2023, "defence_value_added_cad": {"24": 2e6, "35": None},
       "all_industries_cad": {"24": 1e9, "35": 2e9}}


class PeopleTest(unittest.TestCase):
    def test_provinces_keep_nulls_and_count_properties(self):
        rows = military_people.provinces_block(["24", "35"], CENSUS, VETS, CIVILIANS, GDP,
                                               [prop("1", 150), prop("2", None, csd=None)])
        self.assertEqual(rows["24"]["serving_share"], 0.01)
        self.assertEqual((rows["24"]["value_added_share"], rows["24"]["properties"]), (0.002, 1))
        self.assertEqual((rows["35"]["serving_share"], rows["35"]["civilians"],
                          rows["35"]["value_added_share"]), (None, None, None))
        self.assertEqual(rows["35"]["properties"], 0)
        self.assertEqual((rows["24"]["veterans"], rows["24"]["veterans_share"]), (80, 0.02))
        self.assertEqual((rows["35"]["veterans"], rows["35"]["veterans_share"]), (None, None))

    def test_national_value_added_is_null_when_a_province_is(self):
        nat = military_people.national_block(CENSUS, VETS, CIVILIANS, GDP, [], [])
        self.assertIsNone(nat["value_added_cad"])
        self.assertEqual(nat["civilians"]["ncr"], 7)
        self.assertEqual((nat["veterans"], nat["veterans_share"]), (150, 0.015))

    def test_city_without_census_row_is_null(self):
        cities = [{"id": "462"}, {"id": "6204003"}]
        items = [{"id": "1", "cma": "462"}]
        out = military_people.cities_block(cities, CENSUS, VETS, items)
        self.assertIsNone(out["6204003"])
        self.assertEqual((out["462"]["properties"], out["462"]["serving_share"]), (["1"], 0.03))
        self.assertEqual(out["462"]["veterans_share"], 0.05)


def dataset(**edit):
    item = {"id": "1", "name": "CFB X", "tier": "major", "area_km2": 300.0, "large": True,
            "parcels": 1, "csd": "X", "x": 1.0, "y": 2.0, "cell": 0, "province": "24",
            "division": "2466", "cma": None}
    item.update(edit)
    row = {"serving": 1, "persons_17plus": 10, "serving_share": 0.1, "veterans": 2,
           "veterans_share": 0.2, "civilians": None,
           "value_added_cad": None, "value_added_share": None, "properties": 1, "area_km2": 300}
    doc = {"version": 1, "vintage": {}, "sources": [], "rules": RULES, "zoom": ZOOM,
           "caveats": "c", "installations": [item], "unplaced": [],
           "provinces": {"24": row, "35": row}, "national": {"defence_employed": 900},
           "divisions": {"2466": {"defence_employed": 600, "properties": 1}},
           "cities": {"462": None}}
    w = {"owner": [0, -1], "provinces": [{"pruid": "24"}, {"pruid": "35"}]}
    return {"military.json": doc, "world.json": w, "cities.json": [{"id": "462"}]}


def run_check(files):
    with tempfile.TemporaryDirectory() as d:
        for name, doc in files.items():
            Path(d, name).write_text(json.dumps(doc), encoding="utf-8")
        return military_check.check_military(d)


class CheckTest(unittest.TestCase):
    def test_missing_file_is_a_note(self):
        with tempfile.TemporaryDirectory() as d:
            self.assertEqual(military_check.check_military(d)[0][0], "NOTE")

    def test_valid_file_passes(self):
        levels = {lvl for lvl, _ in run_check(dataset())}
        self.assertEqual(levels, {"PASS", "NOTE"})

    def test_violations_fail(self):
        for edit in ({"tier": "base"}, {"large": False}, {"cell": 1}, {"province": "10"},
                     {"cma": "999"}, {"division": "3501"}):
            out = run_check(dataset(**edit))
            self.assertIn("FAIL", {lvl for lvl, _ in out}, edit)

    def test_division_figure_is_one_row_per_division(self):
        files = dataset()
        files["military.json"]["divisions"]["2466"]["properties"] = 2
        self.assertIn("FAIL", {lvl for lvl, _ in run_check(files)})
        files = dataset()
        files["military.json"]["divisions"]["2466"]["defence_employed"] = 0.5
        self.assertIn("FAIL", {lvl for lvl, _ in run_check(files)})
        files = dataset()
        files["military.json"]["divisions"]["2466"]["defence_employed"] = None  # suppressed
        self.assertEqual({lvl for lvl, _ in run_check(files)}, {"PASS", "NOTE"})

    def test_divisions_block_counts_properties_and_shares_the_figure(self):
        items = [{"division": "2466"}, {"division": "2466"}, {"division": "3506"}]
        out = military_people.divisions_block(items, {"2466": 600, "3506": None, "1001": 5})
        self.assertEqual(out, {"2466": {"defence_employed": 600, "properties": 2},
                               "3506": {"defence_employed": None, "properties": 1}})
