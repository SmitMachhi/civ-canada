import unittest

from pipeline.sources import profile_citizens as pc


def geos(cities=152):
    g = {"2021A000011124": {"2594": 10}}
    g.update({f"2021A0002{p}": {"2594": 1} for p in range(10, 23)})
    g.update({f"2021S0503{500 + k}": {"2594": k, "1515": None} for k in range(cities)})
    g["2021S050524505"] = {"2594": 3}
    g["2021A00056204003"] = {"1515": 745}
    return g


class ProfileCitizensTest(unittest.TestCase):
    def test_by_level(self):
        out = pc.by_level(geos())
        self.assertEqual(len(out["cities"]), 152)
        self.assertEqual(out["cities"]["501"]["2594"], 1)
        self.assertIsNone(out["cities"]["501"]["1515"])
        self.assertIsNone(out["cities"]["501"]["2593"])  # absent: null, never 0
        self.assertEqual(list(out["parts"]), ["24505"])
        self.assertEqual(out["nation"]["11124"]["2594"], 10)
        self.assertEqual(out["csds"]["6204003"]["1515"], 745)

    def test_missing_city_fails(self):
        with self.assertRaises(ValueError):
            pc.by_level(geos(151))


if __name__ == "__main__":
    unittest.main()
