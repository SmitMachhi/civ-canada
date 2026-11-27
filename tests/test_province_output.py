"""Province figures: one consistent mineral level, non-overlapping oil types, research nulls."""

import unittest

from pipeline.build import province_output as po


def fig(v, status="", symbol="p"):
    return {"produced": None, "shipped": None,
            "value": {"value": v, "status": status, "symbol": symbol}}


MINERALS = {
    "year": "2025",
    "commodities": [{"id": "total", "name": "Total", "parent": None},
                    {"id": "metals", "name": "Metals", "parent": "total"},
                    {"id": "gold", "name": "Gold", "parent": "metals"},
                    {"id": "pgm", "name": "Platinum group", "parent": "metals"},
                    {"id": "platinum", "name": "Platinum", "parent": "pgm"},
                    {"id": "nickel", "name": "Nickel", "parent": "metals"}],
    "provinces": {"35": {"total": fig(10), "metals": fig(10), "gold": fig(6), "pgm": fig(3),
                         "platinum": fig(2), "nickel": fig(None, "x")},
                  "62": {}},
}


class ProvinceOutputTest(unittest.TestCase):
    def test_one_level_and_withheld_not_zero(self):
        m = po.minerals(MINERALS, "35")
        self.assertEqual(m["total_cad"], 10000)
        self.assertEqual([t["id"] for t in m["top"]], ["gold", "pgm"])  # no part beside pgm
        self.assertEqual(m["withheld"], 1)
        self.assertTrue(m["preliminary"])
        self.assertIsNone(po.minerals(MINERALS, "62"))

    def test_oil_leaves_out_raw_bitumen(self):
        data = {"year": 2024, "nation": {"Total": {"bpd": 30.0}}, "provinces": {"48": {
            "Light": {"bpd": 10.0}, "Upgraded": {"bpd": 12.0}, "Non-upgraded": {"bpd": 8.0},
            "Mined bitumen": {"bpd": 9.0}, "In situ bitumen": {"bpd": 11.0}}}}
        o = po.crude(data, "48")
        self.assertEqual(o["total_bpd"], 30.0)
        self.assertIn("Upgraded bitumen (synthetic crude and distillates)", o["by_type"])
        self.assertIn("Non-upgraded bitumen", o["by_type"])
        self.assertNotIn("Mined bitumen", o["by_type"])
        self.assertNotIn("In situ bitumen", o["by_type"])
        self.assertIsNone(po.crude(data, "24"))
        self.assertTrue(po.national_oil_ok({"crude_oil_production": data}))

    def test_research_in_dollars_and_null_without_a_row(self):
        data = {"year": "2024/2025", "provinces": {"60": {"value": 11062, "status": ""},
                                                   "61": None}}
        self.assertEqual(po.research(data, "60")["value_cad"], 11062000)
        self.assertIsNone(po.research(data, "61"))

    def test_row_errors(self):
        good = {"minerals": po.minerals(MINERALS, "35"), "crude_oil": None, "research": None}
        self.assertEqual(po.row_errors(good), [])
        bad = {**good, "crude_oil": {"by_type": {"Mined bitumen": 1.0}, "total_bpd": 1.0}}
        self.assertTrue(po.row_errors(bad))


if __name__ == "__main__":
    unittest.main()
