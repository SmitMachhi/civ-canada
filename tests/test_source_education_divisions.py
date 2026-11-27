import unittest

from pipeline.sources import education_divisions as ed

AGE = "Age (15A)"
CERT = "Highest certificate, diploma or degree (16)"
TOTAL = ed.TOTAL
BACH = "Bachelor’s degree or higher"  # the publisher's curly apostrophe


def row(dguid, age, cert, value):
    return {"DGUID": dguid, AGE: age, CERT: cert, "value": value}


ROWS = [row("2021A00033520", "25 to 64 years", TOTAL, 100),
        row("2021A00033520", "25 to 64 years", BACH, 49),
        row("2021A00033520", "65 years and over", TOTAL, 30),
        row("2021A00036208", "25 to 64 years", TOTAL, 10),
        row("2021A00036208", "25 to 64 years", BACH, None),
        row("2021A00036208", "65 years and over", TOTAL, 2),
        row("2021A00051001101", "25 to 64 years", TOTAL, 5)]  # a subdivision: ignored


class EducationDivisionsTest(unittest.TestCase):
    def test_by_area(self):
        labels, out = ed.by_area(ROWS, ed.LEVELS)
        self.assertEqual(labels, [TOTAL, "Bachelor's degree or higher"])
        self.assertEqual(out["divisions"]["3520"], {
            "25 to 64 years": {TOTAL: 100, "Bachelor's degree or higher": 49},
            "65 years and over": {TOTAL: 30, "Bachelor's degree or higher": 0}})  # absent: 0
        self.assertIsNone(out["divisions"]["6208"]["25 to 64 years"][
            "Bachelor's degree or higher"])
        self.assertEqual(sorted(out["divisions"]), ["3520", "6208"])

    def test_age_without_total_fails(self):
        with self.assertRaises(AssertionError):
            ed.by_area(ROWS[:2] + ROWS[3:6], ed.LEVELS)


if __name__ == "__main__":
    unittest.main()
