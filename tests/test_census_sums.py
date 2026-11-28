"""Parts against totals for the 98-10 census tables (sources/census_sums.py)."""

import unittest

from pipeline.sources.census_sums import check_sums, code_groups, sum_errors
from pipeline.sources.commute_divisions import GROUPS as COMMUTE, check_modes
from pipeline.sources.education_divisions import BELOW, DEGREE, POST, TOTAL, check_levels


class CodeGroupsTest(unittest.TestCase):
    def test_naics_ranges_and_levels(self):
        codes = ["total", "all", "11", "111-112", "1110", "1125", "31-33", "311", "3111", "91",
                 "911", "9111", "9112-9119"]
        g = code_groups(codes)
        self.assertEqual(g["all"], ["11", "31-33", "91"])
        self.assertEqual(g["11"], ["111-112"])
        self.assertEqual(g["111-112"], ["1110", "1125"])
        self.assertEqual(g["31-33"], ["311"])
        self.assertEqual(g["911"], ["9111", "9112-9119"])
        self.assertNotIn("total", [c for kids in g.values() for c in kids])

    def test_noc_digits(self):
        g = code_groups(["all", "0", "00", "1", "10", "11"])
        self.assertEqual(g, {"all": ["0", "1"], "0": ["00"], "1": ["10", "11"]})


class SumErrorsTest(unittest.TestCase):
    GROUPS = {"all": ["a", "b", "c"]}

    def test_rounding_passes_and_a_missing_part_fails(self):
        self.assertEqual(sum_errors({"x": {"all": 1000, "a": 500, "b": 300, "c": 215}},
                                    self.GROUPS), [])
        errs = sum_errors({"x": {"all": 1000, "a": 500, "b": 300}}, self.GROUPS)  # c absent: 0
        self.assertEqual(len(errs), 1)
        self.assertIn("area x", errs[0])

    def test_small_cells_get_the_floor_and_nulls_skip(self):
        self.assertEqual(sum_errors({"x": {"all": 20}}, self.GROUPS), [])
        self.assertEqual(len(sum_errors({"x": {"all": 25}}, self.GROUPS)), 1)
        self.assertEqual(sum_errors({"x": {"all": 900, "a": None}}, self.GROUPS), [])
        self.assertEqual(sum_errors({"x": {"all": None, "a": 5}}, self.GROUPS), [])

    def test_check_sums_raises_with_the_table(self):
        with self.assertRaisesRegex(ValueError, "98-10-0000"):
            check_sums("98-10-0000", {"divisions": {"1001": {"all": 500}}}, self.GROUPS)


class TableHierarchiesTest(unittest.TestCase):
    def test_education_needs_its_degree_rows(self):
        labels = [TOTAL, POST, BELOW, DEGREE]
        area = {TOTAL: 100, "No certificate, diploma or degree": 20,
                "High (secondary) school diploma or equivalency certificate": 30, POST: 50,
                BELOW: 30, DEGREE: 20, "Bachelor's degree": 20,
                "Apprenticeship or trades certificate or diploma": 0,
                "College, CEGEP or other non-university certificate or diploma": 30}
        check_levels("t", labels, {"divisions": {"1001": {"25 to 64 years": area}}})
        cut = {**area, POST: 500, BELOW: 480}
        with self.assertRaises(ValueError):
            check_levels("t", labels, {"divisions": {"1001": {"25 to 64 years": cut}}})

    def test_commute_total_against_its_modes(self):
        total = "Total - Main mode of commuting"
        ok = {total: 100, "Car, truck or van": 70, "Sustainable transportation": 25,
              "Other method": 5, "Driver (only worker in vehicle)": 70,
              "Public transit": 20, "Active transportation": 5}
        check_modes("t", {"cities": {"1": {"commuters": ok}}}, COMMUTE)
        with self.assertRaises(ValueError):
            check_modes("t", {"cities": {"1": {"commuters": {**ok, total: 1000}}}}, COMMUTE)


if __name__ == "__main__":
    unittest.main()
