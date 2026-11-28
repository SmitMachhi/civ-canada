"""Mineral shipments: withheld and not-available commodities are never hidden behind a list of
the largest published ones."""

import unittest

from pipeline.build import province_minerals as pm


def fig(v, status=""):
    return {"produced": None, "shipped": None,
            "value": {"value": v, "status": status, "symbol": "p"}}


def com(cid, parent):
    return {"id": cid, "name": cid.title(), "parent": parent}


DATA = {
    "year": "2025",
    "commodities": [com("total", None), com("metals", "total"), com("iron", "metals"),
                    com("nickel", "metals"), com("zinc", "metals"), com("pgm", "metals"),
                    com("stone", "total"), com("granite", "stone"), com("slate", "stone"),
                    com("salt", "total"), com("rock", "salt"),
                    com("clay", "total"), com("brick", "clay"), com("tile", "clay")],
    "provinces": {"10": {"total": fig(None, "x"), "metals": fig(100), "iron": fig(None, "x"),
                         "nickel": fig(30), "zinc": fig(0), "pgm": fig(None, ".."),
                         "stone": fig(None, "x"), "granite": fig(5), "slate": fig(None, "x"),
                         "salt": fig(7), "rock": fig(7),
                         "clay": fig(4), "brick": fig(4), "tile": fig(None, "..")},
                  "12": {"total": fig(9), "metals": fig(9), "iron": fig(9), "nickel": fig(0),
                         "zinc": fig(0), "pgm": fig(0)}},
}


class MineralsTest(unittest.TestCase):
    def setUp(self):
        self.m = pm.minerals(DATA, "10")

    def test_remainder_only_under_a_published_group(self):
        self.assertEqual(self.m["unpublished"], [{
            "group": "metals", "name": "Metals", "value_cad": 70000,
            "label": "withheld or unavailable commodities, together"}])  # stone is "x"
        metals = self.m["groups"][0]
        self.assertEqual((metals["parts_cad"], metals["parts_null"]), (30000, 2))

    def test_zero_remainder_and_full_groups_have_no_line(self):
        groups = {g["id"]: g for g in self.m["groups"]}
        self.assertEqual((groups["clay"]["parts_null"], groups["clay"]["parts_cad"]), (1, 4000))
        self.assertEqual(groups["salt"]["parts_null"], 0)
        self.assertNotIn("clay", [u["group"] for u in self.m["unpublished"]])

    def test_counts_caption_and_published_top(self):
        self.assertEqual((self.m["withheld"], self.m["not_available"]), (2, 2))
        # a remainder line is listed with the commodities, so the caption names both
        self.assertEqual(self.m["top_caption"], pm.REST_CAPTION)
        self.assertEqual([t["id"] for t in self.m["top"]], ["nickel", "rock", "granite",
                                                            "brick"])  # no zero, no null
        full = pm.minerals(DATA, "12")
        self.assertEqual(full["top_caption"], "Largest commodities")
        self.assertEqual(full["unpublished"], [])

    def test_labels_follow_statuses(self):
        self.assertEqual(pm.remainder_label({"x"}), "withheld commodities, together")
        self.assertEqual(pm.remainder_label({".."}), "commodities not available, together")

    def test_errors(self):
        self.assertEqual(pm.mineral_errors(self.m), [])
        bad = [{**self.m, "top_caption": "Largest commodities"},
               {**self.m, "not_available": None},
               {**self.m, "unpublished": [{**self.m["unpublished"][0], "value_cad": 1}]},
               {**self.m, "groups": [{**self.m["groups"][0], "parts_null": 0}]}]
        for m in bad:
            self.assertTrue(pm.mineral_errors(m), m)


if __name__ == "__main__":
    unittest.main()
