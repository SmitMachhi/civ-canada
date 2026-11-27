"""cihr_awards totals on tiny synthetic sheet records (no network)."""

import unittest

from pipeline.sources import cihr_awards as ci


def grant(code, amount, year="202526"):
    return {"FiscalYear_AnneeFinanciere": year, "InstitutionPaidCode_CodeEtablissementPaye": code,
            "AmountPaidFY_MontantPayeAF": amount}


def place(code, en, fr, province, country):
    return {"InstitutionCode_CodeEtablissement": code, "InstitutionNameEN_NomEtablissementAN": en,
            "InstitutionNameFR_NomEtablissementFR": fr,
            "InstitutionTypeEN_TypeEtablissementAN": "University",
            "InstitutionCity_VilleEtablissement": "c",
            "InstitutionProvinceAbbrev_ProvinceEtablissementAbrev": province,
            "InstitutionCountryCode_CodePaysEtablissement": country}


PLACES = [place("CECA", "University of Ottawa", "Université d'Ottawa", "ON", "CA"),
          place("AAAG", "", "Hôpital Edouard Herriot (Lyon, France)", "", "FR")]


class CihrAwardsTest(unittest.TestCase):
    def test_sums_by_institution_paid(self):
        out = ci.by_institution([grant("CECA", "427201"), grant("CECA", "100.5"),
                                 grant("AAAG", "10")], PLACES)
        self.assertEqual((out["fiscal_year"], out["awards"], out["total_cad"]),
                         ("2025-26", 3, 427311.5))
        top, abroad = out["institutions"]
        self.assertEqual((top["id"], top["pruid"], top["amount_cad"], top["awards"]),
                         ("CECA", "35", 427301.5, 2))
        self.assertEqual((abroad["name"], abroad["pruid"]),
                         ("Hôpital Edouard Herriot (Lyon, France)", None))

    def test_records_pad_short_rows(self):
        rows = iter([["a", "b", "c"], ["1"], ["", "", ""]])
        self.assertEqual(ci.records(rows), [{"a": "1", "b": "", "c": ""}])

    def test_two_years_fail(self):
        with self.assertRaises(AssertionError):
            ci.by_institution([grant("CECA", "1"), grant("CECA", "1", "202425")], PLACES)


if __name__ == "__main__":
    unittest.main()
