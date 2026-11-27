import unittest

from pipeline.sources import commute_divisions as cd

MODE = "Main mode of commuting (11A)"
DUR = "Commuting duration (7)"
TOTAL = "Total - Main mode of commuting"


def row(dguid, mode, dur, value):
    return {"DGUID": dguid, MODE: mode, DUR: dur, "value": value}


ROWS = [
    row("2021A000011124", TOTAL, "Total - Commuting duration", 100),
    row("2021A000011124", TOTAL, cd.AVERAGE, 23.7),
    row("2021A000011124", "Public transit", "Total - Commuting duration", 20),
    row("2021A000011124", "Public transit", cd.AVERAGE, 40.1),
    row("2021A00036208", TOTAL, "Total - Commuting duration", 1830),
    row("2021A00036208", TOTAL, cd.AVERAGE, 6.9),
    row("2021A00051001101", TOTAL, "Total - Commuting duration", 5),  # a subdivision: ignored
]


class CommuteDivisionsTest(unittest.TestCase):
    def test_by_area(self):
        modes, out = cd.by_area(ROWS)
        self.assertEqual(modes, [TOTAL, "Public transit"])
        self.assertEqual(out["divisions"], {"6208": {
            "commuters": {TOTAL: 1830, "Public transit": 0},  # absent count: 0
            "average_minutes": {TOTAL: 6.9, "Public transit": None}}})  # absent average: null
        self.assertEqual(out["nation"]["11124"]["average_minutes"]["Public transit"], 40.1)

    def test_area_without_total_fails(self):
        with self.assertRaises(AssertionError):
            cd.by_area(ROWS[:4] + [row("2021A00036208", TOTAL, cd.AVERAGE, 6.9)])


if __name__ == "__main__":
    unittest.main()
