"""health_regions_2015: the 2015 edition's columns summed like the 2023 file (no network)."""

import csv
import io
import unittest

from pipeline.sources import health_regions_2015 as hr

TEXT = """DBUID2011,CSDUID2011,HRUID2015,HRNAME_ENGLISH,HRNAME_FRENCH,DBPOP2011
1001016501,1001519,1011,Eastern Regional Integrated Health Authority,Est,176
1001016502,1001519,1011,Eastern Regional Integrated Health Authority,Est,26
4718001001,4718090,4711,Mamawetan Churchill River Regional Health Authority,M,40
4718001002,4718090,4713,Athabasca Health Authority,A,
"""


class HealthRegions2015Test(unittest.TestCase):
    def test_pairs_by_2011_division(self):
        out = hr.correspondence(csv.DictReader(io.StringIO(TEXT)), hr.COLUMNS)
        self.assertEqual(sorted(out["regions"]), ["1011", "4711", "4713"])
        self.assertEqual(out["regions"]["1011"]["pruid"], "10")
        self.assertEqual(out["divisions"], [["1011", "1001", 202], ["4711", "4718", 40],
                                            ["4713", "4718", None]])


if __name__ == "__main__":
    unittest.main()
