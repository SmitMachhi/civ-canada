"""census_veterans parser on a tiny synthetic copy of the 98-10-0142 long layout (no network)."""

import unittest

from pipeline.sources import census_veterans
from pipeline.sources.industry_divisions import cube_rows

HEAD = ('"REF_DATE","GEO","DGUID","Statistics (3)","Military service status (4A)","VALUE",'
        '"STATUS"\n')
PROVINCES = ["10", "11", "12", "13", "24", "35", "46", "47", "48", "59", "60", "61", "62"]
STATUSES = {"Total - Military service status": 100, "Currently serving member": 2,
            "Veteran": 5, "No military service": 93}


def area(geo, dguid, values=STATUSES, status=""):
    return "".join(f'"2021","{geo}","{dguid}","Count","{k}","{v}","{status}"\n'
                   for k, v in values.items())


def table(cmas=152, extra=""):
    text = HEAD + area("Canada", "2021A000011124", {**STATUSES, "Veteran": 444520,
                                                     "Total - Military service status": 29527350})
    for p in PROVINCES:
        text += area("P", "2021A0002" + p)
    for i in range(cmas):
        text += area("C", f"2021S0503{i:03d}")
    text += area("Ottawa - Gatineau (Ont. part)", "2021S0505505")
    return cube_rows(text + extra)


class CensusVeteransTest(unittest.TestCase):
    def test_totals_by_level(self):
        out = census_veterans.veterans(table())
        self.assertEqual(out["nation"], {"veterans": 444520, "persons_17plus": 29527350})
        self.assertEqual(sorted(out["provinces"]), PROVINCES)
        self.assertEqual(out["cmas"]["000"], {"veterans": 5, "persons_17plus": 100})
        self.assertNotIn("505", out["cmas"])

    def test_suppressed_is_null(self):
        rows = table(151, area("Small", "2021S0504999", {"Total - Military service status": 40,
                                                         "Veteran": ""}, status="x"))
        out = census_veterans.veterans(rows)
        self.assertEqual(out["cmas"]["999"], {"veterans": None, "persons_17plus": None})

    def test_missing_city_fails(self):
        with self.assertRaises(ValueError):
            census_veterans.veterans(table(151))


if __name__ == "__main__":
    unittest.main()
