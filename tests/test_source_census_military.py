"""census_military parser on a tiny synthetic copy of the 98-10-0141 layout (no network)."""

import unittest

from pipeline.sources import census_military

S = "Currently serving military service status (3):"
HEAD = ('REF_DATE,GEO,DGUID,Gender (3),Age (12),Coordinate,'
        f'"{S}Total - Currently serving military service status[1]",Symbol,'
        f'"{S}Currently serving member[2]",Symbol,"{S}Not currently serving member[3]",Symbol\n')
PROVINCES = ["10", "11", "12", "13", "24", "35", "46", "47", "48", "59", "60", "61", "62"]


def row(geo, dguid, total, serving, symbol="", gender="Total - Gender", age="Total - Age"):
    return f'2021,"{geo}",{dguid},{gender},{age},1.1.1,{total},,{serving},{symbol},0,\n'


def table(extra=""):
    text = HEAD + row("Canada", "2021A000011124", 29531855, 97625)
    text += row("Canada", "2021A000011124", 3376265, 16225, age="17 to 24 years")
    for p in PROVINCES:
        text += row("P", "2021A0002" + p, 100, 5)
    text += row("Halifax (CMA), N.S.", "2021S0503205", 400000, 6995)
    text += row("Petawawa (CA), Ont.", "2021S0504516", 17000, "", symbol="x")
    text += row("Petawawa (CA), Ont.", "2021S0504516", 9000, 2000, gender="Men+")
    return text + extra + "\n\n"


class CensusMilitaryTest(unittest.TestCase):
    def test_totals_by_level(self):
        out = census_military.serving(table())
        self.assertEqual(out["nation"], {"serving": 97625, "persons_17plus": 29531855})
        self.assertEqual(sorted(out["provinces"]), PROVINCES)
        self.assertEqual(out["cmas"]["205"], {"serving": 6995, "persons_17plus": 400000})

    def test_suppressed_is_null(self):
        out = census_military.serving(table())
        self.assertEqual(out["cmas"]["516"], {"serving": None, "persons_17plus": 17000})

    def test_unknown_level_fails(self):
        with self.assertRaises(ValueError):
            census_military.serving(table(row("Part", "2021S0505505", 1, 1)))


if __name__ == "__main__":
    unittest.main()
