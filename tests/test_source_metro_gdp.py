"""metro_gdp: CMAs, provincial parts and the non-CMA rows matched to provinces by name."""

import unittest

from pipeline.sources import metro_gdp

HEAD = "REF_DATE,GEO,DGUID,UOM,SCALAR_FACTOR,VALUE,STATUS\n"
ROWS = ("2022,Canada,2016A000011124,Dollars,millions,2674953,\n"
        "2022,Nova Scotia,2016A000212,Dollars,millions,50953,\n"
        "2022,\"Halifax, Nova Scotia\",2011S0503205,Dollars,millions,30305,\n"
        "2022,\"Non-census metropolitan areas, Nova Scotia\",,Dollars,millions,20648,\n"
        "2022,Canadian territorial enclaves abroad,,Dollars,millions,771,\n"
        "2021,Nova Scotia,2016A000212,Dollars,millions,1,\n")


class MetroGdpTest(unittest.TestCase):
    def test_non_cma_rows_take_the_province_by_name(self):
        out = metro_gdp.gdp(HEAD + ROWS)
        self.assertEqual(out["year"], 2022)
        self.assertEqual(out["non_cma"], {"12": 20648e6})
        self.assertEqual(out["cmas"], {"205": 30305e6})
        self.assertEqual(out["provinces"], {"12": 50953e6})


if __name__ == "__main__":
    unittest.main()
