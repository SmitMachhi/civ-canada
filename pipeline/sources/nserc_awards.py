"""NSERC awards data (Natural Sciences and Engineering Research Council of Canada): every grant
and scholarship paid in one fiscal year, summed per institution.

One file per fiscal year; FY2025 is the latest published (FY2026 answers 404). The file's
`FiscalYear` is kept as published. An amount is the award's payment in that year, in dollars.
These are federal research awards from one council, not an institution's total research
spending. The wonders rule adds this to SSHRC's and CIHR's latest years, which are not one
common year with it, and its rule text says so.

Interim:
    {"fiscal_year": 2025, "total_cad": float, "awards": int,
     "institutions": [{"id": OrganizationID, "name": str, "pruid": str|null, "country": str,
                       "amount_cad": float, "awards": int}]}   # largest amount first
`pruid` is null outside Canada.
"""

import csv

from ..core.source import Source, SourceInfo

URL = "https://www.nserc-crsng.gc.ca/opendata/NSERC_FY2025_Expenditures.csv"
FILE = "NSERC_FY2025_Expenditures.csv"
PRUID = {"Newfoundland and Labrador": "10", "Prince Edward Island": "11", "Nova Scotia": "12",
         "New Brunswick": "13", "Quebec": "24", "Ontario": "35", "Manitoba": "46",
         "Saskatchewan": "47", "Alberta": "48", "British Columbia": "59", "Yukon": "60",
         "Northwest Territories": "61", "Nunavut": "62"}


def by_institution(rows) -> dict:
    """{fiscal_year, total_cad, awards, institutions} from NSERC rows (dicts)."""
    inst: dict = {}
    years = set()
    for r in rows:
        years.add(int(r["FiscalYear-Exercice financier"]))
        key, canada = r["OrganizationID"], r["CountryEN"] == "CANADA"
        name = " ".join(r["Institution-Établissement"].split())
        i = inst.setdefault(key, {"id": key, "name": name,
                                  "pruid": PRUID[r["ProvinceEN"]] if canada else None,
                                  "country": r["CountryEN"], "amount_cad": 0.0, "awards": 0})
        i["amount_cad"] += float(r["AwardAmount"])
        i["awards"] += 1
    assert len(years) == 1, f"expected one fiscal year, got {sorted(years)}"
    out = sorted(inst.values(), key=lambda i: -i["amount_cad"])
    for i in out:
        i["amount_cad"] = round(i["amount_cad"], 2)
    return {"fiscal_year": years.pop(), "total_cad": round(sum(i["amount_cad"] for i in out), 2),
            "awards": sum(i["awards"] for i in out), "institutions": out}


class NsercAwards(Source):
    info = SourceInfo(
        id="nserc_awards",
        title="NSERC's Awards Data",
        publisher="Natural Sciences and Engineering Research Council of Canada",
        homepage="https://open.canada.ca/data/en/dataset/c1b0f627-8c29-427c-ab73-33968ad9176e",
        license="Open Government Licence – Canada",
        license_url="https://open.canada.ca/en/open-government-licence-canada",
        attribution="Contains information licensed under the Open Government Licence – Canada. "
        "NSERC Awards Data, Natural Sciences and Engineering Research Council of Canada.",
        description="Grants and scholarships paid by NSERC in the latest fiscal year, summed "
        "for each institution. Federal research awards from one council only, not total "
        "research spending. The wonders ranking adds it to the other two councils' latest "
        "years, which are not one common year.",
        used_for=["Wonders: research awards per university"],
    )

    def fetch(self, force=False):
        self.download(URL, FILE, force=force)

    def process(self):
        with open(self.raw_dir / FILE, encoding="utf-8-sig", newline="") as f:
            out = by_institution(csv.DictReader(f))
        return {"vintage": f"NSERC awards, fiscal year {out['fiscal_year']}", "_files": [FILE],
                **out}
