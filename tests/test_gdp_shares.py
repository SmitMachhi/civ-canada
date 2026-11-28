"""gdp_shares: the non-CMA GDP shared by employed residents, the border split, the back-test, and
the row-level estimate check, on a tiny synthetic province pair."""

import json
import tempfile
import unittest
from pathlib import Path

from pipeline.build import estimates, gdp_shares

E = gdp_shares.EMPLOYED
GEOS = {"2021A000210": {E: 1000}, "2021A000211": {E: 100},
        "2021S0503001": {E: 400}, "2021S0504002": {E: 150},
        "2021S050610003": {E: 30}, "2021S050611003": {E: 20}}
GDP = {"provinces": {"10": 2000.0, "11": 300.0}, "cmas": {"001": 900.0},
       "non_cma": {"10": 1100.0}}
CITIES = [{"id": "001", "metro": True, "provinces": ["10"], "name": "A"},
          {"id": "002", "metro": False, "provinces": ["10"], "name": "B"},
          {"id": "003", "metro": False, "provinces": ["11", "10"], "name": "C"}]


class SharesTest(unittest.TestCase):
    def test_non_cma_total_is_shared_by_employed_and_adds_up(self):
        est, totals = gdp_shares.shares(CITIES, GEOS, GDP)
        # province 10: 1100 over the 600 employed outside the CMA; 11 has no CMA: its total
        self.assertEqual(est["002"], round(1100 * 150 / 600))
        self.assertEqual(est["003"], round(1100 * 30 / 600 + 300 * 20 / 100))
        self.assertEqual(totals["10"], {"published": 1100, "cities": 330, "rest": 770})
        self.assertNotIn("001", est)

    def test_back_test_shares_the_whole_province(self):
        test = gdp_shares.back_test(CITIES, GEOS, GDP)
        self.assertEqual(test["n"], 1)
        self.assertAlmostEqual(test["median_abs_error"], round(1 - 2000 * 0.4 / 900, 3))


def check(cities, totals):
    method = {"label": "l", "method": "m", "inputs": ["metro_gdp"], "vintage": "v",
              "test": {}, "totals": totals}
    with tempfile.TemporaryDirectory() as tmp:
        wd = Path(tmp)
        docs = {"sources.json": [{"id": "metro_gdp"}], "cities.json": cities,
                "estimates.json": {"version": 1, "methods": {gdp_shares.METHOD: method},
                                   "ranks": {"unranked": estimates.UNRANKED,
                                             "rule": estimates.ESTIMATE_RULE}}}
        for name, doc in docs.items():
            (wd / name).write_text(json.dumps(doc), encoding="utf-8")
        return [m for lvl, m in estimates.check(wd) if lvl == "FAIL"]


class RowCheckTest(unittest.TestCase):
    FLAG = {"gdp": [gdp_shares.METHOD]}
    TOTALS = {"10": {"published": 10, "cities": 4, "rest": 6}}

    def test_flagged_estimates_pass(self):
        rows = [{"id": "1", "metro": True, "gdp": 5}, {"id": "2", "metro": False, "gdp": 4,
                                                       "estimates": self.FLAG}]
        self.assertEqual(check(rows, self.TOTALS), [])

    def test_unflagged_estimate_and_flagged_cma_fail(self):
        self.assertTrue(check([{"id": "2", "metro": False, "gdp": 4}], self.TOTALS))
        self.assertTrue(check([{"id": "1", "metro": True, "gdp": 5, "estimates": self.FLAG}],
                              self.TOTALS))

    def test_totals_that_do_not_add_up_fail(self):
        rows = [{"id": "2", "metro": False, "gdp": 4, "estimates": self.FLAG}]
        self.assertTrue(check(rows, {"10": {"published": 10, "cities": 4, "rest": 3}}))


if __name__ == "__main__":
    unittest.main()
