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
                          {"2021": 100}, set()))

    def test_preliminary_years_from_the_note(self):
        meta = ('"Cube Title"\n"x"\n\n"Note ID",Note\n1,"Based on SGC 2021."\n'
                '5,"Population estimates as of July 1 are final intercensal up to 2020, final '
                'postcensal for 2021, updated postcensal for 2022 to 2024, and preliminary '
                'postcensal for 2025."\n\n"Correction ID","Correction Date"\n')
        notes = cma_estimates.notes(meta)
        self.assertEqual(sorted(notes), ["1", "5"])
        years, note = cma_estimates.status(notes, set(), "2025")
        self.assertEqual(years, {"2025": "preliminary"})
        self.assertIn("preliminary postcensal for 2025", note)
        with self.assertRaises(ValueError):  # a newer year than the note names
            cma_estimates.status(notes, set(), "2026")
        with self.assertRaises(ValueError):  # no note names them
            cma_estimates.status({"1": "Based on SGC 2021."}, set(), "2025")
        rows = [row("2021S0503535", "2025", "70", "p")]
        self.assertEqual(cma_estimates.series(rows)[2], {"2025"})

    def test_no_areas_fails(self):
        with self.assertRaises(ValueError):
            cma_estimates.series([row("2021A00001124", "2021", "100")])

    def test_pop_series_from_census_year(self):
        s = {"2020": 1, "2022": None, "2021": 2}
        self.assertEqual(pop_series(s, 2021), {"2021": 2, "2022": None})
        self.assertIsNone(pop_series(None, 2021))


if __name__ == "__main__":
    unittest.main()
