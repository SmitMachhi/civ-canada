"""gdp_industries.fields: gdp_industry_share is each value ÷ the table's own total, rounded to
five decimals, and null stays null."""

import unittest

from pipeline.build import gdp_industries


class FieldsTest(unittest.TestCase):
    def test_shares_and_null_values(self):
        payload = {"year": 2023}
        geo = {"total": 100.0, "by_code": {"A": 30.0, "B": 70.0, "C": None}}
        got = gdp_industries.fields(payload, geo)
        self.assertEqual(got["gdp_by_industry"], geo["by_code"])
        self.assertEqual(got["gdp_industry_total"], 100.0)
        self.assertEqual(got["gdp_industry_year"], 2023)
        self.assertEqual(got["gdp_industry_share"], {"A": 0.3, "B": 0.7, "C": None})

    def test_shares_are_rounded_to_five_decimals(self):
        got = gdp_industries.fields({"year": 2023}, {"total": 3.0, "by_code": {"A": 1.0}})
        self.assertEqual(got["gdp_industry_share"], {"A": 0.33333})


if __name__ == "__main__":
    unittest.main()
