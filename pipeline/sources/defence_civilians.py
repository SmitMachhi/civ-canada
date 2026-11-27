"""Population of the federal public service by department and province or territory of work
(Treasury Board of Canada Secretariat), National Defence rows only: civilian employees of DND,
not members of the Canadian Armed Forces. The count is as of March of each year.

The file files the National Capital Region on its own and Ontario and Quebec "minus the NCR", so
Ontario and Quebec here exclude Ottawa - Gatineau; the NCR cannot be split between them. A
province with no row for the year (Yukon and Nunavut in 2026) is null: the file does not say
whether there were none or they were withheld. The Communications Security Establishment is a
separate department and is not counted.

Interim (latest year in the file):
    {"year": 2026, "department": "National Defence",
     "provinces": {pruid: int|null},   # all 13; ON and QC without the NCR
     "ncr": int|null, "outside_canada": int|null, "unknown": int|null, "total": int}
"""

import csv
import io

from ..core.source import Source, SourceInfo

URL = ("https://open.canada.ca/data/dataset/f0d12b41-54dc-4784-ad2b-83dffed2ab84/resource/"
       "33a658fe-3d05-4344-af2b-f462d5c1e6b7/download/"
       "pop-of-the-federal-public-service-by-department-and-province-or-territory-of-work-"
       "march-2026.csv")
FILE = "pop-federal-public-service-march-2026.csv"
DEPARTMENT = "National Defence"
PRUID = {"Newfoundland and Labrador": "10", "Prince Edward Island": "11", "Nova Scotia": "12",
         "New Brunswick": "13", "Quebec (minus the NCR)": "24", "Ontario (minus the NCR)": "35",
         "Manitoba": "46", "Saskatchewan": "47", "Alberta": "48", "British Columbia": "59",
         "Yukon": "60", "Northwest Territories": "61", "Nunavut": "62"}
OTHER = {"National Capital Region (NCR)": "ncr", "Outside of Canada": "outside_canada",
         "Unknown": "unknown"}


def civilians(text: str) -> dict:
    """{year, department, provinces, ncr, outside_canada, unknown, total} for the latest year."""
    rows = list(csv.DictReader(io.StringIO(text)))
    year = max(int(r["Year"]) for r in rows)
    out: dict = {"year": year, "department": DEPARTMENT,
                 "provinces": dict.fromkeys(PRUID.values()), **dict.fromkeys(OTHER.values())}
    total = 0
    for r in rows:
        if int(r["Year"]) != year or r["Department or agency"] != DEPARTMENT:
            continue
        where, n = r["Province or territory of work"], int(r["Number of employees"])
        if where in PRUID:
            out["provinces"][PRUID[where]] = n
        else:
            out[OTHER[where]] = n
        total += n
    if not total:
        raise ValueError(f"no {DEPARTMENT} rows in {year}")
    out["total"] = total
    return out


class DefenceCivilians(Source):
    info = SourceInfo(
        id="defence_civilians",
        title="Population of the federal public service by department and province or "
        "territory of work: National Defence",
        publisher="Treasury Board of Canada Secretariat",
        homepage="https://open.canada.ca/data/dataset/f0d12b41-54dc-4784-ad2b-83dffed2ab84",
        license="Open Government Licence – Canada",
        license_url="https://open.canada.ca/en/open-government-licence-canada",
        attribution="Contains information licensed under the Open Government Licence – Canada. "
        "Population of the federal public service by department and province or territory of "
        "work, Treasury Board of Canada Secretariat.",
        description="Civilian employees of the Department of National Defence by province or "
        "territory of work, March of the latest year. The National Capital Region is counted "
        "on its own, so Ontario and Quebec exclude it.",
        used_for=["Defence civilians by province"],
    )

    def fetch(self, force=False):
        self.download(URL, FILE, force=force)

    def process(self):
        text = (self.raw_dir / FILE).read_text(encoding="utf-8-sig")
        out = civilians(text)
        return {"vintage": f"Federal public service, March {out['year']}", "_files": [FILE], **out}
