"""cdd .xlsx reader and event parser on a tiny synthetic workbook (no network)."""

import io
import unittest
import zipfile

from pipeline.sources import cdd

HEADER = ["EVENT_ID", "EVENT_CATEGORY_NAME", "EVENT_GROUP_NAME", "EVENT_SUBGROUP_NAME",
          "EVENT_TYPE", "EVENT_TYPE_DESCRIPTION", "MAGNITUDE", "EVENT_START_DATE",
          "EVENT_END_DATE", "INJURED", "DEAD", "EVACUATED", "PLACE", "COMMENT", *cdd.COSTS,
          "UTILITY_PEOPLE_AFFECTED", "GEOG_OBJ", "PROVINCES_AFFECTED / PROVINCES AFFECTÉES"]
ROWS = [
    ["1", "Incident", "Technology", "Fire", "FI", "Non-Residential", "0", "117", "117", "0",
     "7", "15000", "Ottawa ON and Hull QC", "c", "NULL", "NULL", "NULL", "NULL", "NULL", "NULL",
     "NULL", "NULL", "0", "POINT (-75.58429 45.33339)", "ON QC"],
    ["2", "Disaster", "Natural", "Meteorological", "FL", "Flood", "NULL", "44917", "44920",
     "NULL", "0", "250", "Fundy", "c", "2893389", "0", "NULL", "1.5", "NULL", "NULL", "NULL",
     "NULL", "0", "POLYGON ((-65.2 43.7, -65.1 43.7, -65.1 43.8, -65.2 43.7))", "NS IN"],
]


def cell(ref, value, strings):
    if value.replace(".", "").lstrip("-").isdigit():
        return f'<c r="{ref}"><v>{value}</v></c>'
    strings.append(value)
    return f'<c r="{ref}" t="s"><v>{len(strings) - 1}</v></c>'


def col(i):
    return chr(65 + i) if i < 26 else "A" + chr(65 + i - 26)


def workbook() -> zipfile.ZipFile:
    ns = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"'
    strings, xml_rows = [], []
    for n, row in enumerate([HEADER, ROWS[0], ["", ""], ROWS[1]], start=1):
        cells = "".join(cell(f"{col(i)}{n}", v, strings) for i, v in enumerate(row) if v)
        xml_rows.append(f'<row r="{n}">{cells}</row>')
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        z.writestr("xl/workbook.xml", f'<workbook {ns} xmlns:r="http://schemas.openxmlformats.'
                   'org/officeDocument/2006/relationships"><sheets><sheet name="CDD EXTRACT" '
                   'sheetId="4" r:id="rId1"/></sheets></workbook>')
        z.writestr("xl/_rels/workbook.xml.rels", '<Relationships xmlns="http://schemas.'
                   'openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" '
                   'Target="worksheets/sheet1.xml"/></Relationships>')
        z.writestr("xl/sharedStrings.xml", f"<sst {ns}>" + "".join(
            f"<si><t>{s}</t></si>" for s in strings) + "</sst>")
        z.writestr("xl/worksheets/sheet1.xml",
                   f"<worksheet {ns}><sheetData>{''.join(xml_rows)}</sheetData></worksheet>")
    return zipfile.ZipFile(buf)


class CddTest(unittest.TestCase):
    def setUp(self):
        self.events = cdd.events(cdd.sheet_rows(workbook(), "CDD EXTRACT"))

    def test_rows_dates_and_places(self):
        self.assertEqual(len(self.events), 2)
        fire, flood = self.events
        self.assertEqual((fire["start"], flood["start"], flood["end"]),
                         ("1900-04-26", "2022-12-22", "2022-12-25"))
        self.assertEqual((fire["provinces"], fire["international"]), (["35", "24"], False))
        self.assertEqual((flood["provinces"], flood["international"]), (["12"], True))
        self.assertEqual(fire["point"], [-75.58429, 45.33339])
        self.assertEqual(flood["rings"][0][1], [-65.1, 43.7])

    def test_null_and_zero_as_published(self):
        fire, flood = self.events
        self.assertIsNone(fire["costs"]["total_cost"])
        self.assertEqual((flood["costs"]["total_cost"], flood["costs"]["ogd_costs"]),
                         (2893389.0, 0.0))
        self.assertEqual((flood["injured"], flood["dead"]), (None, 0))

    def test_excel_leap_bug(self):
        self.assertEqual(cdd.excel_date("59"), "1900-02-28")
        self.assertEqual(cdd.excel_date("61"), "1900-03-01")


if __name__ == "__main__":
    unittest.main()
