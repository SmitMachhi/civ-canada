"""income_metros parser on real Census Profile SDMX rows copied from the API (no network)."""

import unittest

from pipeline.sources import income_metros as im

HEAD = ("DATAFLOW,FREQ,TIME_PERIOD,REF_AREA,GENDER,CHARACTERISTIC,STATISTIC,OBS_VALUE,DECIMALS,"
        "FLAG,TOPIC,NOTE,RELEASE_DATE,GEO_LEVEL,ALT_GEO_CODE,GEO_DESC,PROV_TERR,"
        "DATA_QUALITY_FLAG,TNR_LF,TNR_SF,CI_LOW,CI_HIGH\n")
CMACA = HEAD + (
    "STC_CP:DF_CMACA(1.3),A5,2021,2021S0503310,1,128,1,50360,0,,7,"
    ",2022-07-13,6,310,2021S0503310,13,00000,4.9,4.0,49729,50991\n"
    "STC_CP:DF_CMACA(1.3),A5,2021,2021S0503535,1,127,1,4929140,0,,7,"
    ",2022-07-13,6,535,2021S0503535,35,00000,3.6,2.7,4927450,4930831\n"
    "STC_CP:DF_CMACA(1.3),A5,2021,2021S0503310,1,127,1,103925,0,,7,"
    ",2022-07-13,6,310,2021S0503310,13,00000,4.9,4.0,103701,104149\n"
    "STC_CP:DF_CMACA(1.3),A5,2021,2021S0503535,1,128,1,59250,0,,7,"
    ",2022-07-13,6,535,2021S0503535,35,00000,3.6,2.7,59038,59462\n"
    "STC_CP:DF_CMACA(1.3),A5,2021,2021S050647840,1,127,1,12095,0,,7,"
    ",2022-07-13,9,47840,2021S050647840,47_48,00000,6.0,3.8,12024,12167\n"
    "STC_CP:DF_CMACA(1.3),A5,2021,2021S050647840,1,128,1,53400,0,,7,"
    ",2022-07-13,9,47840,2021S050647840,47_48,00000,6.0,3.8,52479,54321\n"
)
CSD = HEAD + (
    "STC_CP:DF_CSD(1.3),A5,2021,2021A00056204003,1,128,1,87500,0,,7,"
    ",2022-07-13,4,6204003,2021A00056204003,62,01010,18.3,17.7,86003,88997\n"
    "STC_CP:DF_CSD(1.3),A5,2021,2021A00056204003,1,127,1,5505,0,,7,"
    ",2022-07-13,4,6204003,2021A00056204003,62,01010,18.3,17.7,5354,5660\n"
)


class IncomeMetrosTest(unittest.TestCase):
    def test_cities_parts_and_iqaluit(self):
        cmaca, csd = im.areas(CMACA), im.areas(CSD)
        self.assertEqual(sorted(cmaca["cities"]), ["310", "535"])
        toronto = cmaca["cities"]["535"]
        self.assertEqual(toronto["recipients"], {"value": 4929140, "flag": "",
                                                 "ci_low": 4927450, "ci_high": 4930831})
        self.assertEqual(toronto["average_income"]["value"], 59250)
        self.assertEqual(cmaca["parts"]["47840"]["average_income"]["value"], 53400)
        self.assertEqual(csd["csds"]["6204003"]["average_income"]["value"], 87500)
        self.assertEqual(csd["csds"]["6204003"]["recipients"]["value"], 5505)

    def test_suppressed_flag_is_null(self):
        row = CMACA.splitlines()[1].replace(",50360,0,,", ",,0,6,")
        cell = im.areas(HEAD + row + "\n")["cities"]["310"]["average_income"]
        self.assertEqual((cell["value"], cell["flag"]), (None, "6"))
        row = CMACA.splitlines()[1].replace(",50360,0,,", ",50360,0,3,")
        self.assertEqual(im.areas(HEAD + row + "\n")["cities"]["310"]["average_income"]["value"],
                         50360)

    def test_income_requires_all_152(self):
        with self.assertRaises(ValueError):
            im.income(CMACA, CSD)


if __name__ == "__main__":
    unittest.main()
