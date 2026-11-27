"""defence_gdp parser on tiny synthetic 36-10-0711 rows (no network)."""

import unittest

from pipeline.sources import defence_gdp

PROVINCES = ["10", "11", "12", "13", "24", "35", "46", "47", "48", "59", "60", "61", "62"]
NAICS = defence_gdp.NAICS


def row(year, pruid, value, status="", industry="Defence services [9111]",
        prices="Current dollars"):
    return {"REF_DATE": year, "DGUID": "2021A0002" + pruid, "Prices": prices, NAICS: industry,
            "UOM": "Dollars", "SCALAR_FACTOR": "millions", "VALUE": value, "STATUS": status}


def rows():
    out = []
    for p in PROVINCES:
        out.append(row("2023", p, "1.5"))
        out.append(row("2023", p, "100", industry="All industries [T001]"))
        out.append(row("2024", p, "", ".."))                 # latest year: not yet published
        out.append(row("2024", p, "9", prices="Chained (2017) dollars"))
        out.append(row("2023", p, "7", industry="Federal government public administration [911]"))
    out[0] = row("2023", "10", "", "x")                      # suppressed: null, not 0
    return out


class DefenceGdpTest(unittest.TestCase):
    def test_latest_year_with_values(self):
        out = defence_gdp.value_added(rows())
        self.assertEqual(out["year"], 2023)
        self.assertEqual(out["defence_value_added_cad"]["35"], 1.5e6)
        self.assertEqual(out["all_industries_cad"]["62"], 100e6)
        self.assertEqual(sorted(out["defence_value_added_cad"]), PROVINCES)

    def test_suppressed_is_null(self):
        self.assertIsNone(defence_gdp.value_added(rows())["defence_value_added_cad"]["10"])

    def test_no_values_fails(self):
        with self.assertRaises(ValueError):
            defence_gdp.value_added([row("2024", "10", "", "..")])


if __name__ == "__main__":
    unittest.main()
