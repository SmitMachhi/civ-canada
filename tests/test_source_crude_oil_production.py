"""crude_oil_production parser on real CER rows copied from the file (no network)."""

import unittest

from pipeline.sources import crude_oil_production as co

# 2024 barrels-per-day rows of three series, verbatim (labels "heavy" and "Non-upgraded "
# as published), plus one cubic-metre row that must be dropped.
TEXT = """Date,Unit,Region,Type,Value
1/1/2024,Barrels per day,SK,heavy,298143.6011
1/1/2024,Barrels per day,AB,Non-upgraded ,1955160.794
1/1/2024,Barrels per day,NS,Condensate,0
2/1/2024,Barrels per day,SK,heavy,303189.5067
2/1/2024,Barrels per day,AB,Non-upgraded ,2049211.418
2/1/2024,Barrels per day,NS,Condensate,0
3/1/2024,Barrels per day,SK,heavy,302649.4718
3/1/2024,Barrels per day,AB,Non-upgraded ,2122813.993
3/1/2024,Barrels per day,NS,Condensate,0
4/1/2024,Barrels per day,SK,heavy,304223.2853
4/1/2024,Barrels per day,AB,Non-upgraded ,2078564.837
4/1/2024,Barrels per day,NS,Condensate,0
5/1/2024,Barrels per day,SK,heavy,303340.2947
5/1/2024,Barrels per day,AB,Non-upgraded ,2044837.11
5/1/2024,Barrels per day,NS,Condensate,0
6/1/2024,Barrels per day,SK,heavy,295718.6161
6/1/2024,Barrels per day,AB,Non-upgraded ,2091282.184
6/1/2024,Barrels per day,NS,Condensate,0
7/1/2024,Barrels per day,SK,heavy,293599.2409
7/1/2024,Barrels per day,AB,Non-upgraded ,2071021.345
7/1/2024,Barrels per day,NS,Condensate,0
8/1/2024,Barrels per day,SK,heavy,297334.2256
8/1/2024,Barrels per day,AB,Non-upgraded ,2038981.712
8/1/2024,Barrels per day,NS,Condensate,0
9/1/2024,Barrels per day,SK,heavy,284305.3966
9/1/2024,Barrels per day,AB,Non-upgraded ,1993834.522
9/1/2024,Barrels per day,NS,Condensate,0
10/1/2024,Barrels per day,SK,heavy,295482.5287
10/1/2024,Barrels per day,AB,Non-upgraded ,2247013.804
10/1/2024,Barrels per day,NS,Condensate,0
11/1/2024,Barrels per day,SK,heavy,294732.4383
11/1/2024,Barrels per day,AB,Non-upgraded ,2168783.212
11/1/2024,Barrels per day,NS,Condensate,0
12/1/2024,Barrels per day,SK,heavy,296177.1053
12/1/2024,Barrels per day,AB,Non-upgraded ,2183405.665
12/1/2024,Barrels per day,NS,Condensate,0
12/1/2024,Cubic meres per day,SK,Heavy,47088.47742
"""
SK_HEAVY = [298143.6011, 303189.5067, 302649.4718, 304223.2853, 303340.2947, 295718.6161,
            293599.2409, 297334.2256, 284305.3966, 295482.5287, 294732.4383, 296177.1053]


class CrudeOilProductionTest(unittest.TestCase):
    def setUp(self):
        self.out = co.production(TEXT)

    def test_year_mean_of_twelve_months(self):
        self.assertEqual(self.out["year"], 2024)
        sk = self.out["provinces"]["47"]
        self.assertEqual(list(sk), ["Heavy"])
        self.assertEqual(sk["Heavy"], {"bpd": round(sum(SK_HEAVY) / 12, 1), "months": 12})
        rows = [line for line in TEXT.splitlines() if ",Barrels per day,SK,heavy," in line]
        self.assertEqual(len(rows), 12)

    def test_labels_zeros_and_absent_provinces(self):
        self.assertEqual(sorted(self.out["provinces"]), ["12", "47", "48"])
        self.assertIn("Non-upgraded", self.out["provinces"]["48"])
        self.assertEqual(self.out["provinces"]["12"]["Condensate"], {"bpd": 0.0, "months": 12})
        self.assertNotIn("62", self.out["provinces"])

    def test_partial_later_year_is_skipped(self):
        text = TEXT + "1/1/2025,Barrels per day,SK,heavy,1\n"
        self.assertEqual(co.production(text)["year"], 2024)

    def test_definitions_quote_the_workbook_or_fail(self):
        # texts as the workbook's shared strings hold them (2026 file)
        strings = ["Raw Mined Bitumen", "Raw In Situ Bitumen", "Canada Total",
                   "1 As per AER -ST3, includes in situ bitumen that is upgraded to SCO",
                   "2 As per AER -ST3,  excludes in situ produced bitumen that is upgraded "
                   "to SCO ", "1 Comprend la production de pétrole brut synthétique et de "
                   "distillats."]
        d = co.definitions(strings)
        self.assertEqual(d["non_upgraded"], "2 As per AER -ST3, excludes in situ produced "
                                            "bitumen that is upgraded to SCO")
        self.assertEqual(d["mined"], "Raw Mined Bitumen")
        with self.assertRaises(AssertionError):
            co.definitions(strings[1:])


if __name__ == "__main__":
    unittest.main()
