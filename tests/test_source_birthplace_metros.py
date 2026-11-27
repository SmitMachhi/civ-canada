import unittest

from pipeline.sources import birthplace_metros as bm
from pipeline.sources.industry_divisions import count_areas

COL = "Place of birth (290)"


def row(dguid, place, value):
    return {"DGUID": dguid, COL: place, "value": value}


class BirthplaceMetrosTest(unittest.TestCase):
    def test_places(self):
        rows = [row("2021S0503535", "Total – Place of birth", 100),  # en dash, as published
                row("2021S0503535", "Ontario", 44),
                row("2021S0503535", "Outside Canada", None),
                row("2021S050524505", "Total - Place of birth", 10)]
        places, out = count_areas(rows, bm.LEVELS, bm.place_key, "Total - Place of birth")
        self.assertEqual(list(places), ["Total - Place of birth", "Ontario", "Outside Canada"])
        self.assertEqual(out["cities"]["535"]["Outside Canada"], None)
        self.assertEqual(out["parts"]["24505"]["Ontario"], 0)


if __name__ == "__main__":
    unittest.main()
