"""wind_turbines on a tiny synthetic workbook laid out like the turbine database (no network)."""

import tempfile
import unittest
from pathlib import Path

from pipeline.sources import wind_turbines
from test_source_nacei_plants import write_xlsx

HEADER = ["Province_Territory", "Project Name", "Total Project Capacity (MW)",
          "Turbine Identifier", "Turbine Number", "Number of Turbines in Project",
          "Turbine Rated Capacity (kW)", "Rotor Diameter (m)", "Hub Height (m)", "Manufacturer",
          "Model", "Commissioning", "Latitude", "Longitude", "Notes"]


def turbine(prov, name, mw, ident, stated, kw, year, lat, lon):
    return [prov, name, mw, ident, 1, stated, kw, 90, 80, "Vestas", "V90", year, lat, lon, ""]


class WindTurbinesTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path = Path(tmp.name) / "wind.xlsx"
        write_xlsx(self.path, [
            HEADER,
            turbine("Alberta", "Big Farm", 6, "CYP1", 3, 3000, "2014/2015", 50.0, -112.0),
            turbine("Alberta", "Big Farm", 6, "CYP2", 3, 3000, "2014", 50.2, -112.2),
            turbine("Saskatchewan", "Cypress", 1.5, "CYP1", 1, "", "2002", 49.9, -108.6),
        ])

    def test_capacity_once_per_project(self):
        out = wind_turbines.projects(wind_turbines.xlsx_records(self.path, "Province_Territory"))
        big, small = out["projects"]
        self.assertEqual(big["mw"], 6.0)
        self.assertEqual((big["turbines"], big["turbines_stated"]), (2, 3))
        self.assertEqual(big["rated_kw"], 6000.0)
        self.assertEqual(big["years"], [2014, 2015])
        self.assertEqual((big["lat"], big["lon"]), (50.1, -112.1))
        self.assertIsNone(small["rated_kw"])
        self.assertEqual(out["turbines"][2], [49.9, -108.6, None, 1])

    def test_same_identifier_in_two_provinces_is_two_turbines(self):
        out = wind_turbines.projects(wind_turbines.xlsx_records(self.path, "Province_Territory"))
        self.assertEqual(len(out["turbines"]), 3)


if __name__ == "__main__":
    unittest.main()
