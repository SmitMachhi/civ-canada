"""cma_estimates parser and the city pop_series on tiny synthetic rows (no network)."""

import unittest

from pipeline.build.cities import pop_series
from pipeline.sources import cma_estimates


def row(dguid, year, value, status="", gender="Total - gender", age="All ages"):
    return {"REF_DATE": year, "DGUID": dguid, "Gender": gender, "Age group": age,
            "UOM": "Persons", "SCALAR_FACTOR": "units", "VALUE": value, "STATUS": status}


class CmaEstimatesTest(unittest.TestCase):
    def test_keeps_whole_area_totals(self):
        rows = [
            row("2021A00001124", "2021", "100"),        # Canada: kept apart
            row("2021A00001124", "2021", "3", age="0 years"),
            row("2021S0503535", "2021", "70"),
            row("2021S0503535", "2022", "", ".."),       # null symbol
            row("2021S0503535", "2022", "40", gender="Men+"),
            row("2021S0503535", "2022", "9", age="0 years"),
            row("2021S0504995", "2021", "21"),
            row("2021S0505505", "2021", "5"),           # a provincial part: left out
            row("", "2021", "8"),                       # aggregate: left out
        ]
        self.assertEqual(cma_estimates.series(rows),
                         ({"535": {"2021": 70, "2022": None}, "995": {"2021": 21}},
                          {"2021": 100}))

    def test_no_areas_fails(self):
        with self.assertRaises(ValueError):
            cma_estimates.series([row("2021A00001124", "2021", "100")])

    def test_pop_series_from_census_year(self):
        s = {"2020": 1, "2022": None, "2021": 2}
        self.assertEqual(pop_series(s, 2021), {"2021": 2, "2022": None})
        self.assertIsNone(pop_series(None, 2021))


if __name__ == "__main__":
    unittest.main()
