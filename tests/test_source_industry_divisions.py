import unittest
from pathlib import Path

from pipeline.sources import industry_divisions as ind

FIXTURE = Path(__file__).parent / "fixtures" / "statcan_cube.csv"


def fixture_rows():
    return ind.cube_rows(FIXTURE.read_text(encoding="utf-8"))


class CubeHelpersTest(unittest.TestCase):
    def test_rows_strip_symbols_and_skip_blank_dguid(self):
        rows = fixture_rows()
        self.assertEqual(len(rows), 8)  # the aggregate row without DGUID and blank lines dropped
        self.assertEqual(rows[0]["Statistics (3)"], "Count")  # '"Count" ,' quirk stripped
        self.assertEqual(rows[0]["value"], 1000)
        self.assertIsNone(rows[4]["value"])  # x
        self.assertIsNone(rows[6]["value"])  # ..

    def test_url(self):
        u = ind.cube_url("98100592", [range(1, 4), [2]])
        self.assertIn("pid=9810059201", u)
        self.assertIn("selectedMembers=%5B%5B1%2C2%2C3%5D%2C%5B2%5D%5D", u)

    def test_industry_code(self):
        self.assertEqual(ind.industry_code("31-33 Manufacturing"), ("31-33", "Manufacturing"))
        self.assertEqual(ind.industry_code("All industries")[0], "all")


class IndustryDivisionsTest(unittest.TestCase):
    def test_by_area(self):
        titles, out = ind.by_area(fixture_rows(), ind.LEVELS)
        self.assertEqual(list(titles), ["all", "11", "5417"])
        self.assertEqual(out["nation"]["11124"], {"all": 1000, "11": 100, "5417": 50})
        self.assertEqual(out["provinces"]["10"], {"all": 400, "11": None, "5417": 0})  # x, absent
        self.assertEqual(out["divisions"], {"1001": {"all": 300, "11": 0, "5417": None}})

    def test_area_without_total_fails(self):
        rows = [r for r in fixture_rows() if not (r["DGUID"].endswith("1001")
                and r["value"] == 300)]
        with self.assertRaises(AssertionError):
            ind.by_area(rows, ind.LEVELS)


if __name__ == "__main__":
    unittest.main()
