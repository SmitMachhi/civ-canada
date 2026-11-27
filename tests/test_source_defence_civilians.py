"""defence_civilians parser on a tiny synthetic copy of the TBS file (no network)."""

import unittest

from pipeline.sources import defence_civilians

TEXT = """Year,Department or agency,Province or territory of work,Number of employees
2025,National Defence,Yukon,1
2025,National Defence,Nova Scotia,3000
2026,Agriculture and Agri-Food Canada,Nova Scotia,50
2026,National Defence,Nova Scotia,3430
2026,National Defence,National Capital Region (NCR),14149
2026,National Defence,Ontario (minus the NCR),4272
2026,National Defence,Outside of Canada,11
2026,National Defence,Unknown,58
"""


class DefenceCiviliansTest(unittest.TestCase):
    def test_latest_year_by_province(self):
        out = defence_civilians.civilians(TEXT)
        self.assertEqual(out["year"], 2026)
        self.assertEqual(out["provinces"]["12"], 3430)
        self.assertEqual(out["provinces"]["35"], 4272)
        self.assertEqual((out["ncr"], out["outside_canada"], out["unknown"]), (14149, 11, 58))
        self.assertEqual(out["total"], 3430 + 14149 + 4272 + 11 + 58)

    def test_absent_province_is_null(self):
        out = defence_civilians.civilians(TEXT)
        self.assertEqual(len(out["provinces"]), 13)
        self.assertIsNone(out["provinces"]["60"])
        self.assertIsNone(out["provinces"]["24"])

    def test_unknown_place_fails(self):
        with self.assertRaises(KeyError):
            defence_civilians.civilians(TEXT + "2026,National Defence,Atlantis,3\n")


if __name__ == "__main__":
    unittest.main()
