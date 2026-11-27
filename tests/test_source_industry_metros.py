import unittest

from pipeline.sources import industry_metros as im
from pipeline.sources.industry_divisions import by_area

COL = "Industry - Groups - North American Industry Classification System (NAICS) 2017 (428A)"


def row(dguid, industry, value):
    return {"DGUID": dguid, COL: industry, "value": value}


class IndustryMetrosTest(unittest.TestCase):
    def test_levels(self):
        rows = [row("2021A000011124", "All industries", 100),
                row("2021S0503535", "All industries", 50),
                row("2021S0503535", "5417 Scientific research and development services", None),
                row("2021S0504990", "All industries", 9),
                row("2021S050524505", "All industries", 7),
                row("2021S050647840", "All industries", 3)]
        titles, out = by_area(rows, im.LEVELS)
        self.assertEqual(out["cities"], {"535": {"all": 50, "5417": None},
                                         "990": {"all": 9, "5417": 0}})
        self.assertEqual(sorted(out["parts"]), ["24505", "47840"])
        self.assertEqual(out["nation"]["11124"]["all"], 100)


if __name__ == "__main__":
    unittest.main()
