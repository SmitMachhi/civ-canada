"""citizens.json row helpers and its check() on tiny synthetic inputs."""

import json
import tempfile
import unittest
from pathlib import Path

from pipeline.build import citizen_check, citizen_rows, citizens
from pipeline.build.citizen_groups import GROUPS, MISSING, MISSING_CSD, TOTALS


def flat(name, total, **counts):
    """A record with every member a category of `name` uses at 0, then `counts`."""
    rec = {k: 0 for g in GROUPS[name] for k in (*g["_plus"], *g["_minus"])}
    rec.update(counts)
    rec[TOTALS[name]] = total
    return rec


class RowsTest(unittest.TestCase):
    def test_largest_remainder_sums_exactly(self):
        out = citizen_rows.largest_remainder({"a": 1, "b": 1, "c": 1}, 10)
        self.assertEqual(sum(out.values()), 10)
        self.assertEqual(out, {"a": 4, "b": 3, "c": 3})
        self.assertEqual(citizen_rows.largest_remainder({"a": 0}, 5), {"a": 0})

    def test_workforce_takes_managers_out_of_their_categories(self):
        rec = flat("workforce", 100, **{"00": 2, "20": 3, "2": 13, "6": 40, "60": 5})
        r = citizen_rows.row("workforce", rec)
        self.assertEqual((r["counts"]["executive"], r["counts"]["engineer"],
                          r["counts"]["service"]), (10, 10, 35))
        self.assertEqual(sum(r["figures"].values()), 20)

    def test_a_difference_is_never_clamped(self):
        rec = flat("workforce", 100, **{"2": 5, "20": 10, "6": 95})  # rounding: managers > all
        r = citizen_rows.row("workforce", rec)
        self.assertEqual(r["counts"]["engineer"], -5)
        self.assertEqual(r["figures"]["engineer"], 0)  # an icon count cannot go below 0

    def test_a_null_member_or_total_nulls_the_row(self):
        self.assertIsNone(citizen_rows.row("origin", flat("origin", 10, **{"1515": None})))
        self.assertIsNone(citizen_rows.row("origin", flat("origin", None)))
        self.assertIsNone(citizen_rows.row("origin", None))

    def test_education_adds_the_two_age_groups(self):
        rec = {"25 to 64 years": {"A": 3, "B": 1}, "65 years and over": {"A": 2, "B": None}}
        self.assertEqual(citizen_rows.education(rec), {"A": 5, "B": None})

    def test_commute_adds_work_at_home_to_the_total(self):
        rec = {"commuters": {"Total - Main mode of commuting": 90, "Walked": 9}}
        out = citizen_rows.commute(rec, {"2594": 10})
        self.assertEqual((out["total"], out["Worked at home"]), (100, 10))
        self.assertIsNone(citizen_rows.commute(rec, {"2594": None})["total"])

    def test_born_here_per_provincial_part(self):
        names = {"24": "Quebec", "35": "Ontario"}
        src = {"parts": {"35505": {"Ontario": 70, "Quebec": 5},
                         "24505": {"Ontario": 4, "Quebec": 20}},
               "provinces": {"35": {"Ontario": 100}}}
        self.assertEqual(citizens.born_here(src, ["35"], names, ["35505", "24505"]), 90)
        self.assertEqual(citizens.born_here(src, ["35"], names), 100)

    def test_specialists_skip_noise_and_rank(self):
        nat = {"origin": citizen_rows.row("origin", flat("origin", 100, **{
            "1514": 80, "1515": 19, "1523": 1}))}
        city = {"origin": citizen_rows.row("origin", flat("origin", 100, **{
            "1514": 40, "1515": 59, "1523": 1}))}
        out = citizen_rows.specialists(city, nat)
        self.assertEqual([(s["key"], s["ratio"]) for s in out],
                         [("immigrant", 3.11), ("non_immigrant", 0.5)])


def part(name, n=100):
    r = citizen_rows.row(name, flat(name, n, **{GROUPS[name][0]["_plus"][0]: n}))
    extra = {"age": "median", "education": "bachelors_plus", "origin": "immigrant",
             "birthplace": "born_in_province"}
    if name in extra:
        r[extra[name]] = 0.5
    return r


def dataset(**edit):
    row = {name: part(name) for name in GROUPS}
    row["specialists"] = []
    row.update(edit)
    doc = {"version": 1, "vintage": "2021 Census", "year": 2021, "sources": [], "figures": {},
           "rows": {}, "notes": {}, "missing": MISSING, "missing_csd": MISSING_CSD,
           "groups": {}, "rule": {}, "national": row,
           "cities": {"535": row, "6204003": None}}
    return {"citizens.json": doc,
            "cities.json": [{"id": "535", "metro": True}, {"id": "6204003", "metro": False}]}


def run_check(files):
    with tempfile.TemporaryDirectory() as d:
        for name, doc in files.items():
            Path(d, name).write_text(json.dumps(doc), encoding="utf-8")
        return citizen_check.check_citizens(d)


class CheckTest(unittest.TestCase):
    def test_missing_file_is_a_note(self):
        with tempfile.TemporaryDirectory() as d:
            self.assertEqual(citizen_check.check_citizens(d)[0][0], "NOTE")

    def test_valid_file_passes(self):
        self.assertEqual({lvl for lvl, _ in run_check(dataset())}, {"PASS", "NOTE"})

    def test_negative_difference_is_listed(self):
        neg = citizen_rows.row("workforce", flat("workforce", 100, **{"2": 5, "20": 10, "6": 95}))
        out = run_check(dataset(workforce=neg))
        self.assertNotIn("FAIL", {lvl for lvl, _ in out})
        self.assertTrue(any("535 workforce.engineer = -5" in m for _, m in out))

    def test_violations_fail(self):
        bad_fig = part("age")
        bad_fig["figures"]["child"] += 1
        for edit in ({"age": bad_fig}, {"workforce": {"total": 1}}):
            self.assertIn("FAIL", {lvl for lvl, _ in run_check(dataset(**edit))}, edit)
        files = dataset()
        files["cities.json"][0]["metro"] = False
        self.assertIn("FAIL", {lvl for lvl, _ in run_check(files)})
        files = dataset()
        files["citizens.json"]["cities"]["535"] = None
        self.assertIn("FAIL", {lvl for lvl, _ in run_check(files)})

    def test_fill_city_has_only_its_profile_rows(self):
        files = dataset()
        full = files["citizens.json"]["cities"]["535"]
        files["citizens.json"]["cities"]["6204003"] = full
        self.assertIn("FAIL", {lvl for lvl, _ in run_check(files)})
        only = {**{name: None for name in GROUPS}, "origin": full["origin"], "specialists": []}
        files["citizens.json"]["cities"]["6204003"] = only
        self.assertNotIn("FAIL", {lvl for lvl, _ in run_check(files)})
