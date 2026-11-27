"""mineral_production parser on real 16-10-0022 rows copied from the file (no network)."""

import csv
import io
import unittest

from pipeline.sources import mineral_production as mp

HEAD = ('"REF_DATE","GEO","DGUID","Products","Variables","UOM","UOM_ID","SCALAR_FACTOR",'
        '"SCALAR_ID","VECTOR","COORDINATE","VALUE","STATUS","SYMBOL","TERMINATED","DECIMALS"')
GOLD_KG = '"Gold, recoverable (kilograms)","Quantity produced","Kilograms","192","units","0",'
GOLD_SHIP = '"Gold, recoverable (kilograms)","Quantity shipped","Kilograms","192","units","0",'
GOLD_CAD = ('"Gold, recoverable (thousands of dollars)","Value of shipments",'
            '"Thousands of dollars","284","units","0",')
ROWS = [
    '"2024","Ontario","2021A000235",' + GOLD_KG + '"v1277421319","8.13.1","69687","","","","0"',
    '"2025","Canada","2021A000011124",' + GOLD_KG
    + '"v1277417385","1.13.1","186923","","p","","0"',
    '"2025","Atlantic region","2021A00011",' + GOLD_KG
    + '"v1277419633","2.13.1","","..","p","","0"',
    '"2025","Ontario","2021A000235",' + GOLD_KG + '"v1277421319","8.13.1","74883","","p","","0"',
    '"2025","Ontario","2021A000235",' + GOLD_SHIP
    + '"v1277421320","8.13.2","73805","","p","","0"',
    '"2025","Ontario","2021A000235",' + GOLD_CAD
    + '"v1277421345","8.14.4","8788899","","p","","0"',
    '"2025","Yukon","2021A000260",' + GOLD_KG + '"v1277418790","14.13.1","","x","p","","0"',
    '"2025","Quebec","2021A000224","Soapstone, pyrophyllite and talc  (thousands of dollars)",'
    '"Value of shipments","Thousands of dollars","284","units","0","v1277421047","7.133.4",'
    '"0","","p","","0"',
    '"2025","Quebec","2021A000224","Soapstone, pyrophyllite and talc (metric tonnes)",'
    '"Quantity produced","Tonnes","287","units","0","v1277421044","7.132.1","0","","p","","0"',
]


def parse(rows=ROWS):
    return mp.minerals(csv.DictReader(io.StringIO(HEAD + "\n" + "\n".join(rows) + "\n")))


class MineralProductionTest(unittest.TestCase):
    def setUp(self):
        self.out = parse()

    def test_latest_year_and_levels(self):
        self.assertEqual(self.out["year"], "2025")
        self.assertEqual(sorted(self.out["provinces"]), ["24", "35", "60"])
        self.assertEqual(self.out["nation"]["gold_recoverable"]["produced"]["value"], 186923)

    def test_quantity_and_value_joined(self):
        gold = self.out["provinces"]["35"]["gold_recoverable"]
        self.assertEqual(gold["produced"], {"value": 74883, "status": "", "symbol": "p"})
        self.assertEqual(gold["shipped"]["value"], 73805)
        self.assertEqual(gold["value"]["value"], 8788899)
        self.assertEqual(self.out["commodities"][0],
                         {"id": "gold_recoverable", "name": "Gold, recoverable",
                          "unit": "Kilograms", "parent": None})

    def test_parents_from_the_metadata(self):
        meta = [["2", "Metals, recoverable (thousands of dollars)", "", "2", "1", ""],
                ["2", "Total metals (thousands of dollars)", "", "1", "", ""],
                ["2", "Gold, recoverable (kilograms)", "", "13", "2", ""],
                ["2", "Gold, recoverable (thousands of dollars)", "", "14", "2", ""],
                ["1", "Canada", "[11124]", "1", "", ""]]
        nest = mp.parents(meta)
        self.assertEqual(nest["Gold, recoverable"], "metals_recoverable")
        self.assertIsNone(nest["Total metals"])
        rows = csv.DictReader(io.StringIO(HEAD + chr(10) + chr(10).join(ROWS) + chr(10)))
        out = mp.minerals(rows, nest)
        self.assertEqual(out["commodities"][0]["parent"], "metals_recoverable")

    def test_suppressed_is_null_and_zero_stays_zero(self):
        yukon = self.out["provinces"]["60"]["gold_recoverable"]
        self.assertEqual(yukon["produced"], {"value": None, "status": "x", "symbol": "p"})
        self.assertIsNone(yukon["value"])  # no row in the fixture
        talc = self.out["provinces"]["24"]["soapstone_pyrophyllite_and_talc"]
        self.assertEqual((talc["produced"]["value"], talc["value"]["value"]), (0, 0))

    def test_commodity_name(self):
        self.assertEqual(mp.commodity("Potash, muriate of potash (MOP) (metric tonnes)"),
                         "Potash, muriate of potash (MOP)")


if __name__ == "__main__":
    unittest.main()
