"""Division figures, the spread to hexes, the health-region conversion and divisions.json check()
on tiny synthetic inputs."""

import json
import tempfile
import unittest
from pathlib import Path

from pipeline.build import (division_check, division_columns, division_cover, division_faith,
                            division_fields,
                            division_health, division_lenses)

PROFILE = {"7": 100.0, "229": 80000, "1474": 400000, "331": 12.5, "40": 41.2, "1513": 1000,
           "1515": 250, "379": 2000, "383": 900, "705": 50, "707": 30, "708": 20, "1388": 1000,
           "1389": 100, "1400": 400, "1401": 300}


class FiguresTest(unittest.TestCase):
    def test_profile_figures(self):
        f = division_fields.profile_figures(PROFILE)
        self.assertEqual((f["low_income"], f["immigrants"], f["french"], f["indigenous"],
                          f["homeownership"]), (0.125, 0.25, 0.5, 0.1, 0.75))

    def test_a_null_input_is_a_null_figure(self):
        f = division_fields.profile_figures({**PROFILE, "705": None, "1400": 0})
        self.assertIsNone(f["french"])
        self.assertIsNone(f["homeownership"])

    def test_broadband_is_the_households_pair_and_zero_stays_zero(self):
        area = {"households": 5530.0, "households_with_50_10": 0.0}
        self.assertEqual(division_fields.broadband(area), 0.0)
        area = {"households": 117178.0, "households_with_50_10": 115424.39}
        self.assertEqual(division_fields.broadband(area), 0.985)

    def test_bachelors_adds_both_age_groups(self):
        b, t = division_fields.BACHELORS, division_fields.EDU_TOTAL
        area = {"25 to 64 years": {b: 30, t: 100}, "65 years and over": {b: 10, t: 100}}
        self.assertEqual(division_fields.bachelors(area), 0.2)


RELIGION = {"groups": [{"id": i, "name": i.title()} for i in
                       ("total", "buddhist", "christian", "catholic", "anglican",
                        "no_religion_and_secular_perspectives")],
            "divisions": {"1": {"total": 100, "buddhist": 5, "christian": 60, "catholic": 40,
                                "anglican": 20, "no_religion_and_secular_perspectives": 35},
                          "2": {"total": 100, "buddhist": 1, "christian": 30, "catholic": 5,
                                "anglican": 25, "no_religion_and_secular_perspectives": 69}}}


class FaithTest(unittest.TestCase):
    def test_share_and_largest_leave_out_the_aggregate_and_none(self):
        out = division_faith.faith_figures(RELIGION, ["1", "2"])
        self.assertEqual(out["1"], {"faith": 0.65, "faith_tradition": "catholic"})
        self.assertEqual(out["2"]["faith_tradition"], "anglican")

    def test_categories_are_the_winners_in_source_order(self):
        cats = division_faith.categories(RELIGION, ["1", "2"])
        self.assertEqual([c["id"] for c in cats], ["catholic", "anglican"])


def cell(pct, status=""):
    return {"pct": pct, "low": None, "high": None, "status": status}


class HealthTest(unittest.TestCase):
    CCHS = {"regions": {"A": {"values": {i: cell(10.0) for i in
                                         division_health.INDICATORS.values()}},
                        "B": {"values": {i: cell(30.0) for i in
                                         division_health.INDICATORS.values()}},
                        "C": {"values": {i: cell(None, "F") for i in
                                         division_health.INDICATORS.values()}}}}
    CORR = {"divisions": [["A", "1", 300], ["B", "1", 100], ["A", "2", 50], ["C", "3", 80],
                          ["D", "3", 20], ["C", "4", 10], ["B", "4", 30], ["C", "5", 60],
                          ["A", "5", 40]]}

    def test_population_weighted_rule(self):
        out = division_health.convert(self.CCHS, self.CORR, ["1", "2", "3", "4", "5"])
        self.assertEqual(out["1"]["mood_disorder"], 0.15)   # (300 × 10% + 100 × 30%) ÷ 400
        self.assertEqual(out["2"]["mood_disorder"], 0.1)    # inside one region
        self.assertIsNone(out["3"]["mood_disorder"])        # no region with a value
        self.assertEqual(out["4"]["mood_disorder"], 0.3)    # the region without a value is left out
        self.assertIsNone(out["5"]["mood_disorder"])        # valued regions hold under half

    def test_wellbeing_index(self):
        cols = division_health.INDICATORS
        health = {"1": {c: 0.1 for c in cols}, "2": {c: 0.3 for c in cols},
                  "3": {c: None for c in cols}}
        index, stats = division_health.wellbeing(health)
        self.assertEqual((index["1"], index["2"], index["3"]), (110.0, 90.0, None))
        self.assertAlmostEqual(stats["mood_disorder"][0], 0.2)


class HexTest(unittest.TestCase):
    WORLD = {"division": [0, 1, -1, 0]}

    def test_a_hex_shows_its_assigned_division(self):
        self.assertEqual(division_lenses.by_hex(self.WORLD["division"], [10.5, None]),
                         [10.5, None, None, 10.5])

    def test_check_compares_with_the_division_column(self):
        divisions = {"columns": ["cduid", "income", "faith_tradition"],
                     "rows": [["1", 7, "b"], ["2", None, "a"]]}
        lens = {"format": "cad", "values": [7, None, None, 7]}
        self.assertEqual(division_lenses.mismatches(self.WORLD, divisions, lens, "income"), [])
        lens["values"] = [7, 7, None, 7]
        self.assertEqual(division_lenses.mismatches(self.WORLD, divisions, lens, "income"), [1])
        cat = {"format": "category", "categories": [{"id": "a"}, {"id": "b"}],
               "values": [1, 0, None, 1]}
        self.assertEqual(
            division_lenses.mismatches(self.WORLD, divisions, cat, "faith_tradition"), [])


class RuleTextTest(unittest.TestCase):
    def test_only_unflagged_lenses_claim_a_published_figure(self):
        from pipeline.build.division_meta import LENSES, wellbeing_description
        stats = {"mood_disorder": (0.1, 0.02)}
        for meta in LENSES:
            desc = (wellbeing_description(stats, "2023/2024") if meta["id"] == "wellbeing"
                    else meta["description"])
            flagged = bool(meta.get("estimate")) or meta["id"] == "wellbeing"
            self.assertEqual("figure shown is published" in desc,
                             not flagged and meta["id"] != "disasters", meta["id"])
            self.assertEqual("no estimate mark" in desc, not flagged, meta["id"])
            self.assertEqual("carries the estimate mark" in desc, flagged, meta["id"])


META = ('"Cube Title","Product Id","Cube Notes"\n"T","1","1;4"\n\n"Note ID","Note"\n'
        '"1","Source: CCHS."\n'
        '"3","Excluded from the survey\'s coverage are: x (not a cube note)."\n'
        '"4","The survey covers adults.  Excluded from the survey\'s coverage are: people on '
        'reserves."\n')


class CoverageTest(unittest.TestCase):
    def test_the_cube_note_on_coverage_is_read_from_the_metadata(self):
        from pipeline.sources.cchs_health import coverage
        want = ("The survey covers adults. Excluded from the survey's coverage are: people on "
                "reserves.")
        self.assertEqual(coverage(META), {"note": "4", "text": want})
        self.assertIsNone(coverage(META.replace("Excluded from", "Left out of")))

    def test_the_provider_lens_attributes_the_newer_table_note(self):
        cchs = {"period": "2023/2024", "coverage": {"table": "13-10-0972-01", "note": "4",
                                                   "text": "Excluded: x."}}
        text = division_health.provider_coverage({"coverage": None}, cchs)
        self.assertIn("do not say", text)
        self.assertTrue(text.endswith("Table 13-10-0972-01, note 4: Excluded: x."))


class ColumnsTest(unittest.TestCase):
    def test_city_holds_more_than_half(self):
        csd_city = {"1001001": "x", "1001002": "y", "1002001": "x"}
        pops = {"1001001": 60, "1001002": 30, "1002001": 1000}
        self.assertEqual(division_columns.city_of("1001", 100, pops, csd_city), "x")
        self.assertIsNone(division_columns.city_of("1001", 130, pops, csd_city))

    def test_cover_counts_pixel_centres_inside_the_rings(self):
        # 4 x 4 raster, pixel centres at 0..3; classes: A = no data, P = 15 crop, R = 17 built-up,
        # S = 18 water, B = 1 forest. The ring covers centres x 1..2, y 1..2; the hole x 2, y 2.
        raster = {"x0": 0.0, "dx": 1.0, "y0": 0.0, "dy": 1.0, "cols": 4, "rows_n": 4,
                  "rows": ["PPPP", "PRBP", "PRSP", "PPPP"]}
        ring = [[0.5, 0.5], [2.5, 0.5], [2.5, 2.5], [0.5, 2.5]]
        hole = [[1.5, 1.5], [2.5, 1.5], [2.5, 2.5], [1.5, 2.5]]
        counts = division_cover.pixel_counts([ring, hole], raster, lambda x, y: (x, y))
        self.assertEqual(counts, {17: 2, 1: 1})
        counts = division_cover.pixel_counts([ring], raster, lambda x, y: (x, y))
        self.assertEqual(counts, {17: 2, 1: 1, 18: 1})


def dataset(**edit):
    row = {f["key"]: None for f in division_columns.FIELDS}
    row.update(cduid="1001", name="Division No.  1", province="10", population=10, cell=0,
               faith_tradition="catholic", cma="001", income=5, low_income=0.2)
    row.update(edit)
    cols = division_columns.COLUMNS
    doc = {"vintage": "2021 Census", "fields": division_columns.FIELDS, "columns": cols,
           "rows": [[row[c] for c in cols]]}
    lens = {"id": "faith_tradition", "categories": [{"id": "catholic"}]}
    world = {"owner": [0, -1], "divisions": [{"cduid": "1001"}]}
    return {"divisions.json": doc, "world.json": world,
            "cities.json": [{"id": "001"}], "lenses.json": {"lenses": [lens]}}


def run_check(files):
    with tempfile.TemporaryDirectory() as d:
        for name, doc in files.items():
            Path(d, name).write_text(json.dumps(doc), encoding="utf-8")
        return division_check.check_divisions(d)


class CheckTest(unittest.TestCase):
    def test_missing_file_is_a_note(self):
        with tempfile.TemporaryDirectory() as d:
            self.assertEqual(division_check.check_divisions(d)[0][0], "NOTE")

    def test_valid_file_passes(self):
        self.assertEqual({lvl for lvl, _ in run_check(dataset())}, {"PASS", "NOTE"})

    def test_violations_fail(self):
        for edit in ({"province": "11"}, {"cell": 1}, {"low_income": 12.5}, {"cma": "999"},
                     {"faith_tradition": "lds"}, {"cduid": "1002"}):
            self.assertIn("FAIL", {lvl for lvl, _ in run_check(dataset(**edit))}, edit)
