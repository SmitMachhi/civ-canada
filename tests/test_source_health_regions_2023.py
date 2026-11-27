"""health_regions_2023 aggregation on a tiny synthetic block file (no network)."""

import csv
import io
import unittest

from pipeline.sources import health_regions_2023 as hr

TEXT = """DBUID2021,CSDUID2021,HRUID2023,ENGNAME,FRENAME,DBPOP2021,,,,
10010165001,1001519,1020,Eastern Urban Zone,Eastern Urban Zone,160,,,,
10010165002,1001519,1020,Eastern Urban Zone,Eastern Urban Zone,21,,,,
10010165003,1001520,1020,Eastern Urban Zone,Eastern Urban Zone,,,,,
10010165004,1002001,1021,Eastern Rural Zone,Eastern Rural Zone,0,,,,
10010165005,1002002,1021,Eastern Rural Zone,Eastern Rural Zone,5,,,,
"""


class HealthRegionsTest(unittest.TestCase):
    def setUp(self):
        self.out = hr.correspondence(csv.DictReader(io.StringIO(TEXT)))

    def test_regions(self):
        self.assertEqual(self.out["regions"], {"1020": {"name": "Eastern Urban Zone",
                                                        "pruid": "10"},
                                               "1021": {"name": "Eastern Rural Zone",
                                                        "pruid": "10"}})

    def test_pairs_sum_blocks_blank_is_null(self):
        self.assertEqual(self.out["csds"], [["1020", "1001519", 181], ["1020", "1001520", None],
                                            ["1021", "1002001", 0], ["1021", "1002002", 5]])
        self.assertEqual(self.out["divisions"], [["1020", "1001", 181], ["1021", "1002", 5]])


if __name__ == "__main__":
    unittest.main()
