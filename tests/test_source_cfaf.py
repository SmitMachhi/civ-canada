"""cfaf on a tiny synthetic table 23-10-0142-01 and its metadata (no network)."""

import csv
import io
import unittest

from pipeline.sources import cfaf

META = '''"Cube Title","Product Id"
"Origin and destination of transported commodities",23100142

"Dimension ID","Member Name","Classification Code","Member ID","Parent Member ID"
1,"Geography, origin of shipments",,
1,"Halifax, Nova Scotia, origin of shipments",[205],3,,
1,"Rest of Nova Scotia, origin of shipments",,4,,
1,"Yukon, origin of shipments",[60],23,,
1,"United States and Mexico, origin of shipments",,26,,
2,"Halifax, Nova Scotia, destination of shipments",,3,,
'''

HEAD = ["REF_DATE", "GEO", "DGUID", "Geography, destination of shipments",
        "Mode of transportation", "Commodity group", "Characteristics", "UOM", "UOM_ID",
        "SCALAR_FACTOR", "SCALAR_ID", "VECTOR", "COORDINATE", "VALUE", "STATUS", "SYMBOL",
        "TERMINATED", "DECIMALS"]


def cell(year, o, d, mode, char, uom, value, status=""):
    return [year, o + ", origin of shipments", "", d + ", destination of shipments", mode,
            "Food [05, 06, 07, 08, 09]", char, uom, "", "units", "0", "v1", "1", value, status,
            "", "", "0"]


ROWS = [HEAD,
        cell("2017", "Halifax, Nova Scotia", "Yukon", "Air", "Value", "Dollars", "", "x"),
        cell("2017", "Halifax, Nova Scotia", "Yukon", "Air", "Weight", "Kilograms", "12"),
        cell("2017", "Rest of Nova Scotia", "Halifax, Nova Scotia", "Truck (for-hire)",
             "Value", "Dollars", "0"),
        cell("2016", "United States and Mexico", "Yukon", "Rail", "Value", "Dollars", "5"),
        []]


class CfafTest(unittest.TestCase):
    def setUp(self):
        self.zones = cfaf.zones(META)
        ids = {z["name"]: z["id"] for z in self.zones}
        text = io.StringIO()
        csv.writer(text).writerows(ROWS)
        text.seek(0)
        self.out = cfaf.flows(csv.reader(text), ids)

    def test_zones_from_metadata(self):
        kinds = [(z["id"], z["kind"], z["province"], z["code"]) for z in self.zones]
        self.assertEqual(kinds, [(3, "cma", "Nova Scotia", "205"),
                                 (4, "rest_of_province", "Nova Scotia", None),
                                 (23, "province", "Yukon", "60"),
                                 (26, "foreign", None, None)])

    def test_cells_suppressed_null_zero_kept(self):
        self.assertEqual(self.out["characteristics"], ["Value", "Weight"])
        self.assertEqual(self.out["units"], {"Value": "Dollars", "Weight": "Kilograms"})
        flows = {tuple(f[:5]): f[5:] for f in self.out["flows"]}
        self.assertEqual(flows[(2017, 3, 23, 0, 0)], [None, 12.0])
        self.assertEqual(flows[(2017, 4, 3, 1, 0)], [0.0, None])
        self.assertEqual(flows[(2016, 26, 23, 2, 0)], [5.0, None])

    def test_commodity_groups(self):
        self.assertEqual(self.out["commodities"],
                         [{"name": "Food", "groups": ["05", "06", "07", "08", "09"]}])
        self.assertEqual(self.out["modes"], ["Air", "Truck (for-hire)", "Rail"])


if __name__ == "__main__":
    unittest.main()
