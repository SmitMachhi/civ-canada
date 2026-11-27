"""health_provider parser on real 13-10-0113 rows copied from the file (no network)."""

import unittest

from pipeline.sources import health_provider as hp

PARTS = ["Percent", "Low 95% confidence interval, percent",
         "High 95% confidence interval, percent"]


def rows(geo, dguid, values, status="", terminated="", period="2021/2022",
         indicator="Has a regular healthcare provider"):
    """The Percent, Low and High rows of one geography (other columns as in the file)."""
    return [{"REF_DATE": period, "GEO": geo, "DGUID": dguid,
             "Age group": "Total, 12 years and over", "Sex": "Both sexes",
             "Indicators": indicator, "Characteristics": part, "VALUE": v, "STATUS": status,
             "TERMINATED": terminated} for part, v in zip(PARTS, values)]


REAL = (rows("Canada", "2016A000011124", ["85.7", "85.3", "86.1"])
        + rows("Prince Edward Island", "2016A000211", ["78.2", "74.9", "81.2"])
        + rows("Région du Bas-Saint-Laurent, Quebec", "2015A00072401",
               ["86.4", "83.0", "89.2"])
        + rows("Elgin-St. Thomas Health Unit, Ontario", "2015A00073531", ["", "", ""], "..",
               "t")
        + rows("Mamawetan/Keewatin/Athabasca, Saskatchewan", "2015A00074714",
               ["59.3", "46.8", "70.7"], "E"))
OTHER = (rows("Canada", "2016A000011124", ["1", "1", "1"], period="2019/2020")
         + rows("Canada", "2016A000011124", ["2", "2", "2"], indicator="Diabetes"))


class HealthProviderTest(unittest.TestCase):
    def setUp(self):
        self.out = hp.provider(REAL + OTHER)

    def test_levels_and_period(self):
        self.assertEqual(self.out["period"], "2021/2022")
        self.assertEqual(self.out["nation"],
                         {"pct": 85.7, "low": 85.3, "high": 86.1, "status": ""})
        self.assertEqual(self.out["provinces"]["11"]["pct"], 78.2)

    def test_regions_keep_dguid_name_and_flags(self):
        bsl = self.out["regions"]["2015A00072401"]
        self.assertEqual((bsl["hruid"], bsl["pruid"], bsl["name"]),
                         ("2401", "24", "Région du Bas-Saint-Laurent"))
        mka = self.out["regions"]["2015A00074714"]
        self.assertEqual((mka["pct"], mka["low"], mka["status"]), (59.3, 46.8, "E"))

    def test_number_of_persons_is_kept(self):
        row = rows("Yukon", "2015A00076001", ["77.6"])[:1]
        row[0]["Characteristics"] = "Number of persons"
        row[0]["VALUE"] = "27100"
        out = hp.provider(REAL + row)
        self.assertEqual(out["regions"]["2015A00076001"]["persons"], 27100.0)

    def test_terminated_region_is_null(self):
        elgin = self.out["regions"]["2015A00073531"]
        self.assertTrue(elgin["terminated"])
        self.assertEqual((elgin["pct"], elgin["high"], elgin["status"]), (None, None, ".."))


if __name__ == "__main__":
    unittest.main()
