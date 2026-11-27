"""census_religion parser on a tiny synthetic copy of the 98-10-0354 layout (no network)."""

import csv
import io
import unittest

from pipeline.sources import census_religion as cr

HEAD = ["REF_DATE", "GEO", "DGUID", "Age (15C)", "Gender (3)", "Statistics (2)", "Coordinate",
        "Religion (25):Total - Religion[1]", "Symbol", "Religion (25):Buddhist[2]", "Symbol",
        "Religion (25):Jehovah's Witness[10]", "Symbol",
        "Religion (25):No religion and secular perspectives[25]", "Symbol"]
PROVINCES = ["10", "11", "12", "13", "24", "35", "46", "47", "48", "59", "60", "61", "62"]


def row(dguid, values, stat="2021 Counts", age="Total - Age", gender="Total - Gender"):
    cells = []
    for v in values:
        cells += [v, "x" if v == "" else ""]
    return ["2021", "g", dguid, age, gender, stat, "1.1.1"] + cells


def text():
    rows = [HEAD, row("2021A000011124", ["100", "2", "3", "40"])]
    rows += [row("2021A0002" + p, ["10", "1", "1", "4"]) for p in PROVINCES]
    rows += [row("2021A00031001", ["50", "", "0", "20"]),
             row("2021A00031001", ["9", "9", "9", "9"], stat="% distribution (2021)"),
             row("2021A00031001", ["7", "7", "7", "7"], age="0 to 14 years"),
             row("2021A00051001101", ["5", "5", "5", "5"]), []]
    buf = io.StringIO()
    csv.writer(buf).writerows(rows)
    return buf.getvalue()


class CensusReligionTest(unittest.TestCase):
    def setUp(self):
        self.out = cr.religion(csv.reader(io.StringIO(text())))

    def test_groups(self):
        self.assertEqual([g["id"] for g in self.out["groups"]],
                         ["total", "buddhist", "jehovah_s_witness",
                          "no_religion_and_secular_perspectives"])

    def test_levels_counts_only(self):
        self.assertEqual(self.out["nation"]["no_religion_and_secular_perspectives"], 40)
        self.assertEqual(sorted(self.out["provinces"]), PROVINCES)
        self.assertEqual(list(self.out["divisions"]), ["1001"])
        self.assertEqual(self.out["divisions"]["1001"]["total"], 50)

    def test_suppressed_is_null_zero_stays(self):
        d = self.out["divisions"]["1001"]
        self.assertEqual((d["buddhist"], d["jehovah_s_witness"]), (None, 0))


if __name__ == "__main__":
    unittest.main()
