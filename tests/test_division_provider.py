"""division_provider: name agreement, the population test, codes not in 2023 and the conversion."""

import unittest

from pipeline.build import division_provider as dp


def region(hruid, name, pct, persons):
    return {"hruid": hruid, "name": name, "pruid": hruid[:2], "terminated": False, "pct": pct,
            "persons": persons}


CORR = {"regions": {"1201": {"name": "Zone 1 - Western"}, "1202": {"name": "Zone 2—Northern"},
                    "1203": {"name": "Zone 3 - Eastern"}},
        "divisions": [["1201", "1201", 1000], ["1202", "1202", 1000], ["1203", "1203", 1000],
                      ["1201", "1204", 300], ["1203", "1204", 700]]}
HP = {"period": "2021/2022", "nation": {"pct": 80.0, "persons": 3040.0},
      "regions": {"a": region("1201", "Zone 1 - Western", 80.0, 1040.0),
                  "b": region("1202", "Zone 2 - Northern", 50.0, 250.0),   # population test fails
                  "c": region("1203", "Zone 3 - Eastern", 90.0, 1170.0),
                  "d": region("1299", "Old Zone", 70.0, 100.0)}}


class ProviderTest(unittest.TestCase):
    def test_names_agree_without_generic_words_and_dashes(self):
        self.assertTrue(dp.same_name("Winnipeg Regional Health Authority",
                                     "Winnipeg-Churchill Health Region"))
        self.assertTrue(dp.same_name("Peterborough County-City Health Unit",
                                     "Peterborough County—City Health Unit"))
        self.assertFalse(dp.same_name("Central Zone", "North Zone"))

    def test_verify_sorts_regions(self):
        values, rep = dp.verify(HP, CORR)
        self.assertEqual(values, {"1201": 0.8, "1203": 0.9})
        self.assertEqual(rep["failed"], ["Zone 2 - Northern"])
        self.assertEqual(rep["no_code"], ["Old Zone"])

    def test_divisions_of_failed_regions_are_null(self):
        out = dp.figures(HP, CORR, ["1201", "1202", "1203", "1204"])
        self.assertEqual(out["1201"], 0.8)
        self.assertIsNone(out["1202"])
        self.assertEqual(out["1204"], 0.87)   # 0.3 × 0.8 + 0.7 × 0.9


if __name__ == "__main__":
    unittest.main()
