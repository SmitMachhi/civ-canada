import unittest

from pipeline.sources import profile_divisions as pd

HEAD = ("DATAFLOW,FREQ,TIME_PERIOD,REF_AREA,GENDER,CHARACTERISTIC,STATISTIC,OBS_VALUE,DECIMALS,"
        "FLAG,TOPIC,NOTE\n")


def row(dguid, code, value, flag=""):
    return f"STC_CP:DF_CD(1.0),A5,2021,{dguid},1,{code},1,{value},0,{flag},x,\n"


def answer(n=pd.DIVISIONS):
    """An SDMX CSV with n census divisions: code 229 everywhere, 331 flagged or empty in two."""
    rows = [row(f"2021A0003{1000 + k}", "229", 50000 + k) for k in range(n)]
    rows.append(row("2021A00031000", "331", "12.5"))
    rows.append(row("2021A00031001", "331", "", "1"))  # .. not available
    rows.append(row("2021A00031002", "331", "7.0", "4"))  # F too unreliable
    rows.append(row("2021A000011124", "229", 84000))  # Canada: not a division
    return HEAD + "".join(rows)


class ProfileDivisionsTest(unittest.TestCase):
    def test_values_nulls_and_absent_rows(self):
        out = pd.divisions(pd.values(answer()), ["229", "331"])
        self.assertEqual(len(out), pd.DIVISIONS)
        self.assertEqual(out["1000"], {"229": 50000, "331": 12.5})
        self.assertIsNone(out["1001"]["331"])
        self.assertIsNone(out["1002"]["331"])
        self.assertIsNone(out["1003"]["331"])  # absent from the answer: null, never 0
        self.assertNotIn("11124", out)

    def test_missing_division_fails(self):
        with self.assertRaises(ValueError):
            pd.divisions(pd.values(answer(pd.DIVISIONS - 1)), ["229"])

    def test_empty_answer_fails(self):
        with self.assertRaises(ValueError):
            pd.values(HEAD)

    def test_url_lists_every_code(self):
        u = pd.url("DF_CD", pd.CHARACTERISTICS)
        self.assertIn("STC_CP,DF_CD/A5..1.1+2+3+", u)
        self.assertTrue(u.endswith(".1?format=csvfile"))
        for code in ("+379+383+", "+705+707+708+", "+1388+1389+"):
            self.assertIn(code, u)


if __name__ == "__main__":
    unittest.main()
