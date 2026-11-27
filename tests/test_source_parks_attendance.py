"""parks_attendance parser and name rule on a tiny synthetic copy of the file (no network)."""

import unittest

from pipeline.sources import parks_attendance as pa

TEXT = """Place,2025-26 FY Attendance
Gros Morne National Park,UR
Banff National Park,"4,558,171"
Trent\u2013Severn Waterway National Historic Site,"12"
Fortifications of Qu\u00e9bec National Historic Site,"2,224,062"
Mount Revelstoke & Glacier National Parks,"834,939"
Kejimkujik National Park and Historic Site,"75,659"
Battle of the Ch\u00e2teauguay National Historic Site,TC
,
UR = UNABLE TO REPORT,
TC = TEMPORARILY CLOSED,
"""


class ParksAttendanceTest(unittest.TestCase):
    def test_rows_and_statuses(self):
        year, rows = pa.visits(TEXT)
        self.assertEqual(year, "2025-26")
        self.assertEqual(len(rows), 7)
        self.assertEqual(rows[1]["visits"], 4558171)
        self.assertEqual((rows[0]["visits"], rows[0]["status"]), (None, "UR"))
        self.assertEqual((rows[6]["visits"], rows[6]["status"]), (None, "TC"))

    def test_name_key(self):
        self.assertEqual(pa.name_key("Banff National Park of Canada "), "banff national park")
        self.assertEqual(pa.name_key("Trent-Severn Waterway National Historic Site of Canada"),
                         pa.name_key("Trent\u2013Severn Waterway National Historic Site"))
        self.assertEqual(pa.name_key("Fortifications of Qu\u00e9bec"), "fortifications of quebec")

    def test_match_lists_unmatched(self):
        _, rows = pa.visits(TEXT)
        outlines = {pa.name_key("Banff National Park of Canada"): 100092,
                    pa.name_key("Trent-Severn Waterway National Historic Site of Canada"): 100419,
                    pa.name_key("Mount Revelstoke National Park of Canada"): 100505,
                    pa.name_key("Glacier National Park of Canada"): 100205,
                    pa.name_key("Kejimkujik National Park and National Historic Site of "
                                "Canada"): 100247}
        unmatched = pa.match(rows, outlines)
        self.assertEqual(rows[1]["baids"], [100092])
        self.assertEqual(rows[2]["baids"], [100419])
        self.assertEqual(rows[4]["parts"], ["mount revelstoke national park",
                                            "glacier national park"])
        self.assertEqual(rows[4]["baids"], [100505, 100205])
        self.assertEqual(rows[5]["baids"], [100247])
        self.assertEqual(len(unmatched), 3)

    def test_combined_row_needs_every_part(self):
        rows = [{"name": "A & B National Historic Sites"}]
        self.assertEqual(pa.match(rows, {"a national historic site": 1}),
                         ["A & B National Historic Sites"])
        self.assertEqual(rows[0]["baids"], [1, None])


if __name__ == "__main__":
    unittest.main()
