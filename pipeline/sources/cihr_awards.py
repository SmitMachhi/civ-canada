"""CIHR Grants and Awards (Canadian Institutes of Health Research): the amount paid in one
fiscal year on every grant and award, summed per institution paid.

The workbook's sheet "G&A_S&B" has one row per funding and the amount paid in the fiscal year
(`AmountPaidFY`); the sheet "Institutions_Etablissements" gives each institution code its name,
type, city, province and country. Payments are summed by the institution paid (not the research
institution, which can differ, e.g. a hospital research institute paid through a university).
These are federal research awards from one council, not total research spending.
The .xlsx is read with cdd.sheet_rows.

Interim:
    {"fiscal_year": "2025-26", "total_cad": float, "awards": int,
     "institutions": [{"id": code, "name": str, "type": str, "city": str, "pruid": str|null,
                       "country": str, "amount_cad": float, "awards": int}]}   # largest first
"""

import zipfile

from ..core.source import Source, SourceInfo
from .cdd import sheet_rows

URL = ("https://open.canada.ca/data/dataset/49edb1d7-5cb4-4fa7-897c-515d1aad5da3/resource/"
       "c7b21862-428e-4107-aa32-0b4a41d368cf/download/cihr_investments_investissements_irsc_202526"
       ".xlsx")
FILE = "cihr_investments_investissements_irsc_202526.xlsx"
GRANTS, PLACES = "G&A_S&B", "Institutions_Etablissements"
PRUID = {"NL": "10", "PE": "11", "NS": "12", "NB": "13", "QC": "24", "ON": "35", "MB": "46",
         "SK": "47", "AB": "48", "BC": "59", "YT": "60", "NT": "61", "NU": "62"}


def records(rows) -> list[dict]:
    header = next(rows)
    return [dict(zip(header, r + [""] * (len(header) - len(r)))) for r in rows if any(r)]


def institution(row: dict) -> dict:
    """One row of the institutions sheet, in interim words."""
    return {"id": row["InstitutionCode_CodeEtablissement"],
            "name": row["InstitutionNameEN_NomEtablissementAN"]
            or row["InstitutionNameFR_NomEtablissementFR"],
            "type": row["InstitutionTypeEN_TypeEtablissementAN"],
            "city": row["InstitutionCity_VilleEtablissement"],
            "pruid": PRUID.get(row["InstitutionProvinceAbbrev_ProvinceEtablissementAbrev"]),
            "country": row["InstitutionCountryCode_CodePaysEtablissement"],
            "amount_cad": 0.0, "awards": 0}


def by_institution(grants: list[dict], places: list[dict]) -> dict:
    """{fiscal_year, total_cad, awards, institutions} from the two sheets' records."""
    known = {p["InstitutionCode_CodeEtablissement"]: p for p in places}
    years = {g["FiscalYear_AnneeFinanciere"] for g in grants}
    assert len(years) == 1, f"expected one fiscal year, got {sorted(years)}"
    inst: dict = {}
    for g in grants:
        code = g["InstitutionPaidCode_CodeEtablissementPaye"]
        if code not in inst:
            inst[code] = institution(known[code])
        inst[code]["amount_cad"] += float(g["AmountPaidFY_MontantPayeAF"])
        inst[code]["awards"] += 1
    out = sorted(inst.values(), key=lambda i: -i["amount_cad"])
    for i in out:
        i["amount_cad"] = round(i["amount_cad"], 2)
    year = years.pop()
    return {"fiscal_year": f"{year[:4]}-{year[4:]}",
            "total_cad": round(sum(i["amount_cad"] for i in out), 2),
            "awards": len(grants), "institutions": out}


class CihrAwards(Source):
    info = SourceInfo(
        id="cihr_awards",
        title="CIHR Grants and Awards",
        publisher="Canadian Institutes of Health Research",
        homepage="https://open.canada.ca/data/dataset/49edb1d7-5cb4-4fa7-897c-515d1aad5da3",
        license="Open Government Licence – Canada",
        license_url="https://open.canada.ca/en/open-government-licence-canada",
        attribution="Contains information licensed under the Open Government Licence – Canada. "
        "CIHR Grants and Awards, Canadian Institutes of Health Research.",
        description="Amounts paid by CIHR on its grants and awards in the latest fiscal year, "
        "summed for each institution paid. Federal research awards from one council only, not "
        "total research spending. The wonders ranking adds it to the other two councils' "
        "latest years, which are different fiscal years.",
        used_for=["Wonders: research awards per university"],
    )

    def fetch(self, force=False):
        self.download(URL, FILE, force=force)

    def process(self):
        with zipfile.ZipFile(self.raw_dir / FILE) as z:
            out = by_institution(records(sheet_rows(z, GRANTS)), records(sheet_rows(z, PLACES)))
        return {"vintage": f"CIHR grants and awards, fiscal year {out['fiscal_year']}",
                "_files": [FILE], **out}
