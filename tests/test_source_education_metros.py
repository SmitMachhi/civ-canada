import unittest

from pipeline.sources import education_metros as em
from pipeline.sources.education_divisions import TOTAL, by_area

AGE = "Age (15A)"
CERT = "Highest certificate, diploma or degree (15)"


def row(dguid, age, cert, value):
    return {"DGUID": dguid, AGE: age, CERT: cert, "value": value}


class EducationMetrosTest(unittest.TestCase):
    def test_cities(self):
        rows = [row("2021S0503535", "25 to 64 years", TOTAL, 100),
                row("2021S0503535", "25 to 64 years", "Earned doctorate", 2),
                row("2021S0503535", "65 years and over", TOTAL, 40),
                row("2021A0002" + "62", "25 to 64 years", TOTAL, 9),
                row("2021A0002" + "62", "65 years and over", TOTAL, 1)]
        labels, out = by_area(rows, em.LEVELS)
        self.assertEqual(out["cities"]["535"]["65 years and over"], {TOTAL: 40,
                                                                     "Earned doctorate": 0})
        self.assertEqual(out["provinces"]["62"]["25 to 64 years"][TOTAL], 9)


if __name__ == "__main__":
    unittest.main()
