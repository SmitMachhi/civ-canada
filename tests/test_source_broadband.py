"""broadband: speeds flags joined to PHH points, on real rows from the ISED files (no network)."""

import io
import unittest
import zipfile

from pipeline.sources import broadband as bb
from pipeline.sources import broadband_tally as bt

FLAGS = ("Combined_lt5_1_Combine,Wired_lt5_1_Filaire,Wireless_lt5_Sans_fil,Combined_5_1_Combine,"
         "Wired_5_1_Filaire,Wireless_5_1_Sans_fil,Combined_10_2_Combine,Wired_10_2_Filaire,"
         "Wireless_10_2_Sans_fil,Combined_25_5_Combine,Wired_25_5_Filaire,Wireless_25_5_Sans_fil,"
         "Combined_50_10_Combine,Wired_50_10_Filaire,Wireless_50_10_Sans_fil,"
         "Avail_LTE_Mobile_Dispo,Combined_Max_Threshold-Combine_Seuil_Max,"
         "Wired_Max_Threshold-Filaire_Seuil_Max,Wireless_Max_Threshold-Sans_fil_Seuil_Max,"
         "Satellite_Max_Threshold-Satellite_Seuil_Max")
SPEEDS = ("﻿" + ",".join(f'"{c}"' for c in ["PHH_ID", *FLAGS.split(",")]) + "\r\n"
          '360853,1,1,0,1,1,0,0,0,0,0,0,0,0,0,0,1,"5_1","5_1",,"5_1"\r\n'
          '360919,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,"50_10","50_10","50_10","5_1"\r\n'
          '360979,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,"50_10","50_10","50_10","5_1"\r\n'
          '16592824,1,0,1,1,0,1,1,0,1,1,0,1,0,0,0,1,"25_5",,"25_5","25_5"\r\n'
          '16592825,1,0,1,1,0,1,1,0,1,1,0,1,0,0,0,1,"25_5",,"25_5","25_5"\r\n')
PHH_HEAD = ("﻿PHH_ID,Type,Pop2021,TDwell2021_TLog2021,URDwell2021_RH2021,DBUID_Ididu,"
            "HEXUID_IdUHEX,Pruid_Pridu,Latitude,Longitude\r\n")
PE = (PHH_HEAD
      + "360853,3,0.76271186440678,1.271186440678,0.35593220338983,11010193010,PE46450623,"
      "11,46.462265,-62.293149\r\n"
      "360919,3,2,0.8125,0.6875,11020225009,PE46210635,11,46.214131,-63.495393\r\n"
      "360979,3,7.9148936170213,3.2765957446809,3.2340425531915,11020189003,PE46230632,11,"
      "46.23917,-63.212837\r\n")
NU = (PHH_HEAD
      + "16592824,2,4.6330275229358,1.1559633027523,1.045871559633,62040043001,NU56520792,"
      "62,56.54216,-79.228317\r\n"
      "16592825,3,13.899082568807,3.4678899082569,3.1376146788991,62040043001,NU56520792,"
      "62,56.541981,-79.228695\r\n")


def zipped(members: dict) -> zipfile.ZipFile:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        for name, text in members.items():
            z.writestr(name, text.encode("utf-8"))
    return zipfile.ZipFile(buf)


def run() -> dict:
    with bb.member_lines(zipped({bb.CURRENT: SPEEDS}), bb.CURRENT, "utf-8-sig") as lines:
        flag = bt.flags(lines)
    out = {"nation": bt.empty(), "provinces": {}, "divisions": {}}
    z = zipped({"PHH-PE.csv": PE, "PHH-NU.csv": NU})
    for name in z.namelist():
        with bb.member_lines(z, name, "utf-8-sig") as lines:
            bt.tally(lines, flag, out)
    return out


class BroadbandTest(unittest.TestCase):
    def test_flags_read_through_bom(self):
        with bb.member_lines(zipped({bb.CURRENT: SPEEDS}), bb.CURRENT, "utf-8-sig") as lines:
            flag = bt.flags(lines)
        self.assertEqual(flag[360853], bt.NO)
        self.assertEqual(flag[360919], bt.YES)
        self.assertEqual(flag[360854], bt.ABSENT)

    def test_divisions_from_block_prefix(self):
        div = run()["divisions"]
        self.assertEqual(sorted(div), ["1101", "1102", "6204"])
        self.assertEqual(div["1102"]["points"], 2)
        self.assertAlmostEqual(div["1102"]["dwellings"], 0.8125 + 3.2765957446809)
        self.assertAlmostEqual(div["1102"]["with_50_10"], div["1102"]["dwellings"])
        self.assertAlmostEqual(div["1102"]["households_with_50_10"], 0.6875 + 3.2340425531915)

    def test_no_service_is_zero_not_missing(self):
        nu = run()["divisions"]["6204"]
        self.assertGreater(nu["dwellings"], 0)
        self.assertEqual(nu["with_50_10"], 0)

    def test_totals_add_up(self):
        out = run()
        for key in bt.COUNTS:
            parts = sum(a[key] for a in out["divisions"].values())
            self.assertAlmostEqual(out["nation"][key], parts)
            self.assertAlmostEqual(out["provinces"]["11"][key] + out["provinces"]["62"][key],
                                   parts)

    def test_point_without_speeds_row_fails(self):
        speeds = SPEEDS.replace('360853,1,1,0,1,1,0,0,0,0,0,0,0,0,0,0,1,"5_1","5_1",,"5_1"\r\n',
                                "")
        flag = bt.flags(io.StringIO(speeds.lstrip("﻿")))
        out = {"nation": bt.empty(), "provinces": {}, "divisions": {}}
        with self.assertRaises(AssertionError):
            bt.tally(io.StringIO(PE.lstrip("﻿")), flag, out)

    def test_rounded(self):
        self.assertEqual(bt.rounded({"points": 3, "dwellings": 1.23456})["dwellings"], 1.23)


if __name__ == "__main__":
    unittest.main()
