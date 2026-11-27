"""gdp_industry parser on a tiny synthetic 36-10-0487 table (no network)."""

import csv
import io
import unittest

from pipeline.sources import gdp_industry

PROVINCES = ["10", "11", "12", "13", "24", "35", "46", "47", "48", "59", "60", "61", "62"]
META = [
    ["Cube Title", "Product Id"], [],
    ["Dimension ID", "Member Name", "Classification Code", "Member ID", "Parent Member ID",
     "Terminated", "Member Notes"],
    ["1", "Canada", "[11124]", "1", "", "", ""],
    ["2", "Total industries", "", "1", "", "", ""],
    ["2", "Mining", "[BS210]", "2", "1", "", ""],
    ["2", "Oil and gas extraction", "[BS211]", "3", "2", "", ""],   # a child: not kept
    ["2", "Government health services", "[GS620]", "4", "1", "", ""],
    ["2", "Transportation margins", "[FC300]", "5", "1", "t", ""],  # terminated: not kept
]
FIELDS = ["REF_DATE", "GEO", "DGUID", "Industry", "UOM", "SCALAR_FACTOR", "VALUE", "STATUS"]


def table(parts=("3.0", "7.0"), total="10.0"):
    rows = []
    geos = [("Canada", "2021A000011124")] + [(p, "2021A0002" + p) for p in PROVINCES]
    for year in ("2022", "2023"):
        for name, dguid in geos:
            for ind, v in [("Total industries", total), ("Mining [BS210]", parts[0]),
                           ("Oil and gas extraction [BS211]", "2.0"),
                           ("Government health services [GS620]", parts[1])]:
                status = ".." if v == ".." else ""
                rows.append([year, name, dguid, ind, "Dollars", "millions",
                             "" if status else v, status])
        rows.append([year, "Canadian territorial enclaves abroad", "", "Total industries",
                     "Dollars", "millions", "1.0", ""])
    out = io.StringIO()
    w = csv.writer(out)
    w.writerow(FIELDS)
    w.writerows(rows)
    meta = io.StringIO()
    csv.writer(meta).writerows(META)
    return out.getvalue(), meta.getvalue()


class GdpIndustryTest(unittest.TestCase):
    def test_first_level_latest_year_in_dollars(self):
        out = gdp_industry.gdp_by_industry(*table())
        self.assertEqual(out["year"], 2023)
        self.assertEqual([i["code"] for i in out["industries"]], ["BS210", "GS620"])
        self.assertEqual(out["nation"], {"total": 10_000_000,
                                         "by_code": {"BS210": 3_000_000, "GS620": 7_000_000}})
        self.assertEqual(sorted(out["provinces"]), PROVINCES)

    def test_parts_must_add_up_to_the_total(self):
        with self.assertRaises(AssertionError):
            gdp_industry.gdp_by_industry(*table(parts=("3.0", "9.0")))

    def test_suppressed_is_null(self):
        out = gdp_industry.gdp_by_industry(*table(parts=("..", "7.0")))
        self.assertIsNone(out["nation"]["by_code"]["BS210"])


if __name__ == "__main__":
    unittest.main()
