"""nserc_awards totals on tiny synthetic NSERC rows (no network)."""

import unittest

from pipeline.sources import nserc_awards as ns


def row(org, name, province, amount, country="CANADA", year="2025"):
    return {"OrganizationID": org, "Institution-Établissement": name, "ProvinceEN": province,
            "CountryEN": country, "FiscalYear-Exercice financier": year, "AwardAmount": amount}


ROWS = [row("29", "Queen's University", "Ontario", "24000.0"),
        row("29", "Queen's University", "Ontario", "1000.5"),
        row("9", "University of Alberta", "Alberta", "30000.0"),
        row("700", "MIT", "Massachusetts", "500.0", country="UNITED STATES")]


class NsercAwardsTest(unittest.TestCase):
    def test_sums_per_institution(self):
        out = ns.by_institution(ROWS)
        self.assertEqual((out["fiscal_year"], out["awards"], out["total_cad"]),
                         (2025, 4, 55500.5))
        top = out["institutions"][0]
        self.assertEqual((top["id"], top["pruid"], top["amount_cad"], top["awards"]),
                         ("9", "48", 30000.0, 1))
        self.assertEqual(out["institutions"][1]["amount_cad"], 25000.5)

    def test_abroad_has_no_province(self):
        self.assertIsNone(ns.by_institution(ROWS)["institutions"][-1]["pruid"])

    def test_two_years_fail(self):
        with self.assertRaises(AssertionError):
            ns.by_institution(ROWS + [row("9", "U", "Alberta", "1", year="2024")])


if __name__ == "__main__":
    unittest.main()
