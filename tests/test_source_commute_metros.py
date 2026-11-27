import unittest

from pipeline.sources import commute_metros as cm
from pipeline.sources.commute_divisions import AVERAGE, by_area

MODE = "Main mode of commuting (21)"
DUR = "Commuting duration (7)"
TOTAL = "Total - Main mode of commuting"


def row(dguid, mode, dur, value):
    return {"DGUID": dguid, MODE: mode, DUR: dur, "value": value}


class CommuteMetrosTest(unittest.TestCase):
    def test_cities_and_parts(self):
        rows = [row("2021S0503535", TOTAL, "Total - Commuting duration", 100),
                row("2021S0503535", TOTAL, AVERAGE, 29.8),
                row("2021S0503535", "Walked", "Total - Commuting duration", 5),
                row("2021S0504990", TOTAL, "Total - Commuting duration", 50),
                row("2021S050524505", TOTAL, "Total - Commuting duration", 7)]
        modes, out = by_area(rows, cm.LEVELS)
        self.assertEqual(modes, [TOTAL, "Walked"])
        self.assertEqual(out["cities"]["990"], {"commuters": {TOTAL: 50, "Walked": 0},
                                                "average_minutes": {TOTAL: None, "Walked": None}})
        self.assertEqual(out["cities"]["535"]["average_minutes"][TOTAL], 29.8)
        self.assertEqual(list(out["parts"]), ["24505"])


if __name__ == "__main__":
    unittest.main()
