"""districts.json rule helpers and its check() on tiny synthetic inputs."""

import json
import tempfile
import unittest
from pathlib import Path

from pipeline.build import district_check, district_rule
from pipeline.build.district_catalog import CATALOG, rule

CODES = sorted({c for d in CATALOG for c in (*d["naics"], *d["sub"])} | {"1111", "2222"})


def area(total, **counts):
    out = {c: 0 for c in CODES}
    out.update({k.replace("_", "-"): v for k, v in counts.items()})
    out["all"] = total
    return out


# Canada: 1% of workers in each catalog code, so a city's LQ is its share in percent.
NATION = {**{c: 1000 for c in CODES}, "all": 100000}


class RuleTest(unittest.TestCase):
    def test_lq_and_excess(self):
        self.assertAlmostEqual(district_rule.lq(30, 1000, 1000, 100000), 3.0)
        self.assertIsNone(district_rule.lq(None, 1000, 10, 100))
        self.assertAlmostEqual(district_rule.excess(300, 3.0), 200.0)
        self.assertEqual(district_rule.excess(300, 0.8), 0.0)

    def test_broad_district_passes_and_badges(self):
        city = area(100000, **{"52": 3000, "5231": 1500})
        dists = district_rule.evaluate(city, NATION)
        self.assertEqual([d["id"] for d in dists], ["commercial_hub"])
        d = dists[0]
        self.assertEqual((d["lq"], d["via"], d["sub"], d["strength"]), (3.0, "broad", "5231", 2000))
        b = district_rule.badge(dists, capital=False)
        self.assertEqual((b["label"], b["district"]), ("Finance city", "commercial_hub"))

    def test_speciality_alone_passes_and_labels_the_badge(self):
        # Manufacturing at the national rate, but oil and gas at 6x with 6,000 workers.
        city = area(100000, **{"31_33": 1000, "211": 6000})
        dists = district_rule.evaluate(city, {**NATION, "31-33": 10000})
        d = dists[0]
        self.assertEqual((d["id"], d["via"], d["sub"]), ("industrial_zone", "specialty", "211"))
        self.assertEqual(district_rule.badge(dists, False)["label"], "Oil town")

    def test_small_or_null_counts_do_not_pass(self):
        self.assertEqual(district_rule.evaluate(area(100000, **{"52": 1100}), NATION), [])
        self.assertEqual(district_rule.evaluate(area(100000, **{"52": None}), NATION), [])

    def test_harbour_needs_water_and_capital_label(self):
        city = area(100000, **{"483": 3000, "912": 5000})
        self.assertNotIn("harbor", [d["id"] for d in district_rule.evaluate(city, NATION, False)])
        dists = district_rule.evaluate(city, NATION, False)
        self.assertEqual(district_rule.badge(dists, capital=True)["label"], "Capital city")

    def test_extreme_district_takes_the_badge(self):
        dists = [{"id": "campus", "lq": 1.5, "share": 0.2, "strength": 9000, "sub": None,
                  "sub_lq": None},
                 {"id": "encampment", "lq": 7.0, "share": 0.05, "strength": 100, "sub": "9111",
                  "sub_lq": 7.0}]
        self.assertEqual(district_rule.badge(dists, False)["label"], "Military town")

    def test_top_industries_are_four_digit_only(self):
        city = area(100000, **{"1111": 5000, "52": 9000, "2222": 900})
        nat = {**NATION, "1111": 1000, "2222": 100}
        self.assertEqual([t["naics"] for t in district_rule.top_industries(city, nat)],
                         ["1111"])

    def test_encampment_tiers(self):
        props = [{"id": "1", "tier": "base"}, {"id": "2", "tier": "site"}]
        row = {"serving": 3000, "serving_share": 0.004}
        self.assertEqual(district_rule.encampment(row, props)["tier"], "garrison")
        self.assertEqual(district_rule.encampment(row, props)["properties"], ["1"])
        fort = district_rule.encampment({"serving": 500, "serving_share": 0.05}, props)
        self.assertEqual(fort["tier"], "fortress")
        self.assertIsNone(district_rule.encampment({"serving": 500, "serving_share": 0.005},
                                                   props))
        self.assertIsNone(district_rule.encampment(row, props[1:]))
        self.assertIsNone(district_rule.encampment(None, props))


def dataset(**edit):
    dist = {"id": "campus", "lq": 1.5, "emp": 2000, "share": 0.02, "sub": None, "sub_lq": None,
            "sub_emp": None, "via": "broad", "strength": 600}
    row = {"emp": 100000, "top": [], "districts": [dist],
           "badge": {"id": "scientific", "label": "Knowledge city", "district": "campus",
                     "text": "t"}}
    camp = {"tier": "garrison", "serving": 2500, "serving_share": 0.01, "properties": ["1"],
            "property_count": 1}
    doc = {"version": 1, "vintage": "2021 Census", "year": 2021, "sources": [], "rule": rule(),
           "catalog": CATALOG, "industries": {}, "national": {"emp": 1},
           "cities": {"535": row, "6204003": None},
           "divisions": {"3520": {"emp": 5, "districts": [["campus", 1.5, 3]]}},
           "encampments": {"535": camp}}
    for key, value in edit.items():
        target, field = key.split("__")
        {"row": row, "doc": doc, "camp": camp}[target][field] = value
    return {"districts.json": doc, "world.json": {"divisions": [{"cduid": "3520"}]},
            "cities.json": [{"id": "535"}, {"id": "6204003"}],
            "military.json": {"cities": {"535": {"serving": 2500}}}}


def run_check(files):
    with tempfile.TemporaryDirectory() as d:
        for name, doc in files.items():
            Path(d, name).write_text(json.dumps(doc), encoding="utf-8")
        return district_check.check_districts(d)


class CheckTest(unittest.TestCase):
    def test_missing_file_is_a_note(self):
        with tempfile.TemporaryDirectory() as d:
            self.assertEqual(district_check.check_districts(d)[0][0], "NOTE")

    def test_valid_file_passes(self):
        self.assertEqual({lvl for lvl, _ in run_check(dataset())}, {"PASS", "NOTE"})

    def test_violations_fail(self):
        for edit in ({"row__badge": None}, {"row__emp": 0}, {"camp__tier": "fortress"},
                     {"camp__serving": 1}, {"doc__divisions": {}},
                     {"doc__cities": {"535": None, "6204003": None}}):
            self.assertIn("FAIL", {lvl for lvl, _ in run_check(dataset(**edit))}, edit)
