"""heritage_designations filter on a tiny synthetic copy of the directory CSV (no network)."""

import csv
import io
import unittest

from pipeline.sources import heritage_designations as hd

HEAD = ["Directory of Federal Heritage Designations Identifier", "Designation name",
        "Other names", "Designation type", "Designation date", "Designation description",
        "Local area", "Province or territory", "Country", "DFRP Property Number"]
ROWS = [["1", "Banff Park Museum", "", hd.NHS, "1985-06-17", "Line one\n\nline two",
         "Banff National Park of Canada", "Alberta", "Canada", ""],
        ["2", "Halifax Citadel", "Fort George", hd.NHS, "1935-05-29", "", "Halifax",
         "Nova Scotia", "Canada", "00123"],
        ["3", "Vimy Memorial", "", hd.NHS, "1996-01-01", "", "Vimy", "Hauts-de-France",
         "France", ""],
        ["4", "Some Person", "", "National Historic Person", "1950-01-01", "", "", "Ontario",
         "Canada", ""]]


def text():
    buf = io.StringIO()
    csv.writer(buf).writerows([HEAD] + ROWS)
    return buf.getvalue()


class HeritageDesignationsTest(unittest.TestCase):
    def setUp(self):
        self.out = hd.sites(csv.DictReader(io.StringIO(text(), newline="")))

    def test_sites_only(self):
        self.assertEqual([s["id"] for s in self.out], [1, 2, 3])

    def test_fields_and_key(self):
        banff, citadel, vimy = self.out
        self.assertEqual((banff["pruid"], banff["other_names"], banff["dfrp_property"]),
                         ("48", None, None))
        self.assertEqual(banff["key"], "banff park museum national historic site")
        self.assertEqual((citadel["other_names"], citadel["dfrp_property"]),
                         ("Fort George", "00123"))
        self.assertEqual((vimy["pruid"], vimy["province"]), (None, "Hauts-de-France"))


if __name__ == "__main__":
    unittest.main()
