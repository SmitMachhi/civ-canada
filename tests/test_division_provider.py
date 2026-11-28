"""division_provider: name agreement, the population tests, the edition of each province and the
conversion."""

import unittest

from pipeline.build import division_provider as dp


def region(hruid, name, pct, persons):
    return {"hruid": hruid, "name": name, "pruid": hruid[:2], "terminated": False, "pct": pct,
            "persons": persons}


CORR = {"regions": {"1201": {"name": "Zone 1 - Western"}, "1202": {"name": "Zone 2—Northern"},
                    "1203": {"name": "Zone 3 - Eastern"}, "1020": {"name": "Urban Zone"}},
        "divisions": [["1201", "1201", 1000], ["1202", "1202", 1000], ["1203", "1203", 1000],
                      ["1201", "1204", 300], ["1203", "1204", 700], ["1020", "1001", 3000]]}
# 2015 edition of province 10: two regions; division 1002 straddles them
OLD = {"regions": {"1011": {"name": "Eastern Integrated Health Authority", "pruid": "10"},
                   "1012": {"name": "Central Health Authority", "pruid": "10"}},
       "divisions": [["1011", "1001", 900], ["1011", "1002", 100], ["1012", "1002", 400]]}
HP = {"period": "2021/2022", "nation": {"pct": 80.0, "persons": 5440.0},
      "provinces": {"10": {"pct": 75.0, "persons": 1050.0}},
      "regions": {"a": region("1201", "Zone 1 - Western", 80.0, 1040.0),
                  "b": region("1202", "Zone 2 - Northern", 50.0, 250.0),   # population test fails
                  "c": region("1203", "Zone 3 - Eastern", 90.0, 1170.0),
                  "d": region("1299", "Old Zone", 70.0, 100.0),
                  "2015A00071011": region("1011", "Eastern Health Authority", 80.0, 800.0),
                  "2015A00071012": region("1012", "Central Health Authority", 60.0, 240.0)}}


class ProviderTest(unittest.TestCase):
    def test_names_agree_without_generic_words_and_dashes(self):
        self.assertTrue(dp.same_name("Winnipeg Regional Health Authority",
                                     "Winnipeg-Churchill Health Region"))
        self.assertTrue(dp.same_name("Peterborough County-City Health Unit",
                                     "Peterborough County—City Health Unit"))
        self.assertFalse(dp.same_name("Central Zone", "North Zone"))

    def test_verify_sorts_regions(self):
        values, rep = dp.verify(HP, CORR, OLD)
        self.assertEqual(values, {"1201": 0.8, "1203": 0.9, "1011": 0.8, "1012": 0.6})
        self.assertEqual(rep["failed"], ["Zone 2 - Northern"])
        self.assertEqual(rep["no_code"], ["Old Zone"])

    def test_old_edition_region_judged_against_its_province(self):
        hp = {**HP, "regions": {**HP["regions"], "2015A00071012": region(
            "1012", "Central Health Authority", 60.0, 120.0)}}   # 200 people for 400: fails
        _, rep = dp.verify(hp, CORR, OLD)
        self.assertEqual(rep["failed"], ["Zone 2 - Northern", "Central Health Authority"])

    def test_old_edition_province_must_publish_old_codes(self):
        hp = {**HP, "regions": {**HP["regions"], "2018A00071013": region(
            "1013", "New Zone", 60.0, 300.0)}}
        with self.assertRaises(AssertionError):
            dp.verify(hp, CORR, OLD)

    def test_divisions_take_their_province_edition(self):
        out = dp.figures(HP, CORR, OLD, ["1001", "1002", "1201", "1202", "1203", "1204"])
        self.assertEqual(out["1001"], 0.8)    # 2015 region 1011, not 2023's 1020
        self.assertEqual(out["1002"], 0.64)   # 0.2 × 0.8 + 0.8 × 0.6
        self.assertEqual(out["1201"], 0.8)
        self.assertIsNone(out["1202"])
        self.assertEqual(out["1204"], 0.87)   # 0.3 × 0.8 + 0.7 × 0.9

    def test_method_names_the_editions(self):
        m = dp.method(HP, CORR, OLD, {"10": "N.L.", "12": "N.S."})
        self.assertIn("In N.L., none of whose codes", m["method"])
        self.assertIn("health_regions_2015", m["inputs"])


if __name__ == "__main__":
    unittest.main()
