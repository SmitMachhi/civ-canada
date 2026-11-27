"""research_revenue parser on real 37-10-0026 rows copied from the file (no network)."""

import csv
import io
import unittest

from pipeline.sources import research_revenue as rr

HEAD = ('"REF_DATE","GEO","DGUID","Types of universities","Types of revenues","Types of funds",'
        '"UOM","UOM_ID","SCALAR_FACTOR","SCALAR_ID","VECTOR","COORDINATE","VALUE","STATUS",'
        '"SYMBOL","TERMINATED","DECIMALS"\n')
FUND = '"Total revenues","Sponsored research","Dollars","81","thousands","3",'
ROWS = [
    '"2024/2025","Canada","2021A000011124","Total universities",' + FUND
    + '"v80703511","1.1.1.4","11158535","","","","0"',
    '"2024/2025","Canada","2021A000011124","Members of the Canadian Association of University '
    'Business Officers (CAUBO)",' + FUND + '"v80703743","1.2.1.4","11158494","","","","0"',
    '"2024/2025","Newfoundland and Labrador","2021A000210","Total universities",' + FUND
    + '"v80704207","2.1.1.4","160494","","","","0"',
    '"2024/2025","Yukon","2021A000260","Total universities",' + FUND
    + '"v1391416782","12.1.1.4","11062","","","","0"',
    '"2023/2024","Canada","2021A000011124","Total universities",' + FUND
    + '"v80703511","1.1.1.4","10141227","","","","0"',
]


def parse(lines):
    return rr.revenue(csv.DictReader(io.StringIO(HEAD + "\n".join(lines) + "\n")))


class ResearchRevenueTest(unittest.TestCase):
    def test_latest_year_total_universities(self):
        out = parse(ROWS)
        self.assertEqual(out["year"], "2024/2025")
        self.assertEqual(out["scalar"], "thousands")
        self.assertEqual(out["nation"], {"value": 11158535, "status": ""})
        self.assertEqual(out["provinces"]["10"], {"value": 160494, "status": ""})
        self.assertEqual(out["provinces"]["60"], {"value": 11062, "status": ""})

    def test_territories_without_rows_are_null(self):
        provinces = parse(ROWS)["provinces"]
        self.assertEqual(sorted(provinces), rr.PRUIDS)
        self.assertIsNone(provinces["61"])
        self.assertIsNone(provinces["62"])

    def test_suppressed_is_null_with_status(self):
        row = ROWS[2].replace('"160494","",', '"","x",')
        self.assertEqual(parse([ROWS[0], row])["provinces"]["10"],
                         {"value": None, "status": "x"})


if __name__ == "__main__":
    unittest.main()
