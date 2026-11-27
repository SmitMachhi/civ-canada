"""odef_postsecondary filter on tiny synthetic ODEF rows (no network)."""

import unittest

from pipeline.sources import odef_postsecondary as od


def row(index, isced, lat="45.5", cma="462", ftype="University"):
    return {"Index": index, "Facility_Name": f"F{index}", "Facility_Type": ftype,
            "ISCED4Plus": isced, "City": "Montréal", "PRUID": "24", "CSDUID": "2466023",
            "CMAUID": cma, "Latitude": lat, "Longitude": "-73.6" if lat != ".." else "..",
            "Geo_Source": "Source", "Provider": "Province of Québec"}


class OdefTest(unittest.TestCase):
    def test_keeps_postsecondary_only(self):
        out = od.facilities([row("a", "1"), row("b", "0"), row("c", ".."), row("d", "...")])
        self.assertEqual([f["id"] for f in out], ["a"])
        self.assertEqual((out[0]["lat"], out[0]["lon"], out[0]["cma"]), (45.5, -73.6, "462"))

    def test_not_available_is_null(self):
        (f,) = od.facilities([row("a", "1", lat="..", cma="...", ftype="..")])
        self.assertEqual((f["lat"], f["lon"], f["cma"], f["type"]), (None, None, None, None))

    def test_none_fails(self):
        with self.assertRaises(ValueError):
            od.facilities([row("b", "0")])


if __name__ == "__main__":
    unittest.main()
