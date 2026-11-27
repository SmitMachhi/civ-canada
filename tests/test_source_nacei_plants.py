"""nacei_plants on tiny synthetic workbooks laid out like the NACEI files (no network)."""

import tempfile
import unittest
import zipfile
from pathlib import Path
from xml.sax.saxutils import escape

from pipeline.sources import nacei_plants

HEADER = ["Country", "Facility Name", "Owner Name (Company)", "Operator Name", "Latitude",
          "Longitude", "City (Site Name)", "County", "State / Province / Territory",
          "Zip Code / Postal Code", "Address", "Total Capacity (MW)",
          "Total Renewable Capacity (MW)", "Primary Energy Source",
          "Primary Renewable Energy Source", "Coal (MW)", "Natural Gas (MW)", "Petroleum (MW)",
          "Other Energy Source (MW)", "Hydroelectric (MW)", "Pumped-Storage Hydroelectric (MW)",
          "Nuclear (MW)", "Solar (MW)", "Wind (MW)", "Geothermal (MW)", "Biomass (MW)",
          "Tidal (MW)", "Source Agency", "Reference Period"]


def write_xlsx(path, rows):
    """A minimal workbook: strings shared, numbers inline, as Excel writes them."""
    shared, cells = [], []
    for i, row in enumerate(rows, 1):
        out = []
        for j, v in enumerate(row):
            ref = (chr(65 + j) if j < 26 else "A" + chr(65 + j - 26)) + str(i)
            if v == "":
                continue
            if isinstance(v, (int, float)):
                out.append(f'<c r="{ref}"><v>{v}</v></c>')
            else:
                shared.append(v)
                out.append(f'<c r="{ref}" t="s"><v>{len(shared) - 1}</v></c>')
        cells.append(f'<row r="{i}">{"".join(out)}</row>')
    ns = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"'
    sst = "".join(f"<si><t>{escape(s)}</t></si>" for s in shared)
    with zipfile.ZipFile(path, "w") as z:
        z.writestr("xl/sharedStrings.xml", f"<sst {ns}>{sst}</sst>")
        z.writestr("xl/worksheets/sheet1.xml",
                   f"<worksheet {ns}><sheetData>{''.join(cells)}</sheetData></worksheet>")


def row(country, name, prov, total, primary, fuels, period):
    r = dict.fromkeys(HEADER, 0)
    r.update({"Country": country, "Facility Name": name, "Owner Name (Company)": "Owner",
              "Operator Name": "", "Latitude": 50.5, "Longitude": -70.25,
              "City (Site Name)": "Town", "County": "", "State / Province / Territory": prov,
              "Zip Code / Postal Code": "",
              "Address": "", "Total Capacity (MW)": total, "Total Renewable Capacity (MW)": 0,
              "Primary Energy Source": primary, "Primary Renewable Energy Source": "",
              "Source Agency": "Agency", "Reference Period": period, **fuels})
    return [r[h] for h in HEADER]


class NaceiPlantsTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.a, self.b = Path(tmp.name) / "a.xlsx", Path(tmp.name) / "b.xlsx"
        write_xlsx(self.a, [["Power plants"], HEADER,
                            row("Canada", "Big Dam", "Québec", 5616, "Hydroelectric",
                                {"Hydroelectric (MW)": 5616}, "201708"),
                            row("Mexico", "Elsewhere", "Sonora", 300, "Natural Gas",
                                {"Natural Gas (MW)": 300}, "201708")])
        write_xlsx(self.b, [HEADER,
                            row("Canada", "Big Dam", "Québec", 5616, "Hydroelectric",
                                {"Hydroelectric (MW)": 5616}, "201708"),
                            row("Canada", "Small Wind", "Yukon", 0.8, "Wind",
                                {"Wind (MW)": 0.8, "Solar (MW)": ""}, "2000")])

    def test_overlap_rule_and_nulls(self):
        rows = {"A": list(nacei_plants.xlsx_records(self.a, "Country")),
                "B": list(nacei_plants.xlsx_records(self.b, "Country"))}
        out = nacei_plants.plants(rows)
        self.assertEqual([(p["name"], p["file"]) for p in out],
                         [("Big Dam", "A"), ("Small Wind", "B")])
        big, small = out
        self.assertEqual(big["fuels"], {"hydroelectric": 5616.0})
        self.assertEqual(big["province"], "Québec")
        self.assertIsNone(big["operator"])
        self.assertEqual(small["fuels"], {"solar": None, "wind": 0.8})
        self.assertEqual(small["period"], "2000")
        self.assertEqual(big["period"], "2017-08")

    def test_header_found_below_title_row(self):
        first = next(nacei_plants.xlsx_records(self.a, "Country"))
        self.assertEqual(first["Facility Name"], "Big Dam")

    def test_fuel_key(self):
        self.assertEqual(nacei_plants.fuel_key("Pumped-Storage Hydroelectric (MW)"),
                         "pumped_storage_hydroelectric")


if __name__ == "__main__":
    unittest.main()
