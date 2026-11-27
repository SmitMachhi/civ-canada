import unittest

from pipeline.sources import occupation_metros as om
from pipeline.sources.industry_divisions import count_areas

COL = "Occupation - Unit group - National Occupational Classification (NOC) 2021 (821A)"


def row(dguid, name, value):
    return {"DGUID": dguid, COL: name, "value": value}


class OccupationMetrosTest(unittest.TestCase):
    def test_keys_and_areas(self):
        rows = [row("2021A000011124", "All occupations", 100),
                row("2021A000011124", "2 Natural and applied sciences and related occupations", 9),
                row("2021A000011124", "21 Professional occupations in natural and applied "
                    "sciences", 6),
                row("2021S0504990", "All occupations", 20),
                row("2021S0504990", "2 Natural and applied sciences and related occupations",
                    None)]
        titles, out = count_areas(rows, om.LEVELS, om.occupation_key, "all")
        self.assertEqual(list(titles), ["all", "2", "21"])
        self.assertEqual(out["cities"]["990"], {"all": 20, "2": None, "21": 0})

    def test_unit_group_is_rejected(self):
        with self.assertRaises(AssertionError):
            om.occupation_key(row("x", "21232 Software developers and programmers", 1))

    def test_members_are_unique(self):
        self.assertEqual(len(set(om.MEMBERS)), 56)


if __name__ == "__main__":
    unittest.main()
