"""parks_attendance parser and name rule on a tiny synthetic copy of the file (no network)."""

import unittest

from pipeline.sources import parks_attendance as pa

TEXT = """Place,2025-26 FY Attendance
Gros Morne National Park,UR
Banff National Park,"4,558,171"
Trent\u2013Severn Waterway National Historic Site,"12"
Fortifications of Qu\u00e9bec National Historic Site,"2,224,062"
Mount Revelstoke & Glacier National Parks,"834,939"
Battle of the Ch\u00e2teauguay National Historic Site,TC
,
UR = UNABLE TO REPORT,
TC = TEMPORARILY CLOSED,
"""


class ParksAttendanceTest(unittest.TestCase):
    def test_rows_and_statuses(self):
        year, rows = pa.visits(TEXT)
        self.assertEqual(year, "2025-26")
        self.assertEqual(len(rows), 6)
        self.assertEqual(rows[1]["visits"], 4558171)
        self.assertEqual((rows[0]["visits"], rows[0]["status"]), (None, "UR"))
        self.assertEqual((rows[5]["visits"], rows[5]["status"]), (None, "TC"))

    def test_name_key(self):
        self.assertEqual(pa.name_key("Banff National Park of Canada "), "banff national park")
        self.assertEqual(pa.name_key("Trent-Severn Waterway National Historic Site of Canada"),
                         pa.name_key("Trent\u2013Severn Waterway National Historic Site"))
        self.assertEqual(pa.name_key("Fortifications of Qu\u00e9bec"), "fortifications of quebec")

    def test_match_lists_unmatched(self):
        _, rows = pa.visits(TEXT)
        outlines = {pa.name_key("Banff National Park of Canada"): 100092,
                    pa.name_key("Trent-Severn Waterway National Historic Site of Canada"): 100419,
                    pa.name_key("Mount Revelstoke National Park of Canada"): 100505}
        unmatched = pa.match(rows, outlines)
        self.assertEqual(rows[1]["baid"], 100092)
        self.assertEqual(rows[2]["baid"], 100419)
        self.assertIn("Mount Revelstoke & Glacier National Parks", unmatched)
        self.assertEqual(len(unmatched), 4)


if __name__ == "__main__":
    unittest.main()
