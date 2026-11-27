import unittest

from pipeline.sources import age_metros as am

COL = "Age (in single years), average age and median age (128)"


def row(dguid, label, value):
    return {"DGUID": dguid, COL: label, "value": value}


class AgeMetrosTest(unittest.TestCase):
    def test_counts_and_medians(self):
        rows = [row("2021S0503535", "Total - Age", 100), row("2021S0503535", "17", 3),
                row("2021S0503535", "Median age", 39.6),
                row("2021S0504990", "Total - Age", 40), row("2021S0504990", "17", None)]
        ages, out = am.by_area(rows)
        self.assertEqual(ages, ["Total - Age", "17"])
        self.assertEqual(out["cities"]["535"], {"counts": {"Total - Age": 100, "17": 3},
                                                "average_age": None, "median_age": 39.6})
        self.assertEqual(out["cities"]["990"]["counts"]["17"], None)  # suppressed stays null
        self.assertIsNone(out["cities"]["990"]["median_age"])  # absent median: null, not 0


if __name__ == "__main__":
    unittest.main()
