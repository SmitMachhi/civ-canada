"""Table 37-10-0026-01: revenue of universities by type of revenue and fund, latest fiscal
year. Kept: all universities ("Total universities"), total revenues of the sponsored research
fund, for Canada and each province and territory.

Values are thousands of current dollars, as published (SCALAR_FACTOR "thousands"); nothing is
multiplied. The table has no rows for the Northwest Territories or Nunavut: they are null, not
0. Yukon has rows. An empty value or a "x", "..", "..." or "F" status is null; the status is
kept beside the value.

Interim:
    {"year": "2024/2025", "scalar": "thousands", "unit": "Dollars",
     "nation": cell, "provinces": {pruid: cell | null}}   # all 13 pruids
where cell = {"value": int|null, "status": str}.
"""

import csv
import io
import zipfile

from ..core.source import Source, SourceInfo

URL = "https://www150.statcan.gc.ca/n1/tbl/csv/37100026-eng.zip"
FILE = "37100026-eng.zip"
MEMBER = "37100026.csv"
PRUIDS = ["10", "11", "12", "13", "24", "35", "46", "47", "48", "59", "60", "61", "62"]
NULL = {"x", "..", "...", "F"}
KEEP = {"Types of universities": "Total universities", "Types of revenues": "Total revenues",
        "Types of funds": "Sponsored research"}


def revenue(rows) -> dict:
    """{year, scalar, unit, nation, provinces} from 37-10-0026 rows (dicts), latest year."""
    by_year: dict = {}
    for r in rows:
        if any(r[k] != v for k, v in KEEP.items()):
            continue
        assert r["SCALAR_FACTOR"] == "thousands" and r["UOM"] == "Dollars", r
        null = r["VALUE"] == "" or r["STATUS"] in NULL
        cell = {"value": None if null else int(r["VALUE"]), "status": r["STATUS"]}
        by_year.setdefault(r["REF_DATE"], {})[r["DGUID"]] = cell
    year = max(by_year)
    geos = by_year[year]
    nation = geos.pop("2021A000011124")
    assert all(len(d) == 11 for d in geos), sorted(geos)
    provinces = {p: geos.get("2021A0002" + p) for p in PRUIDS}
    assert len(geos) <= 13 and all(d[-2:] in PRUIDS for d in geos), sorted(geos)
    return {"year": year, "scalar": "thousands", "unit": "Dollars", "nation": nation,
            "provinces": provinces}


class ResearchRevenue(Source):
    info = SourceInfo(
        id="research_revenue",
        title="Revenue of universities by type of revenues and funds (Table 37-10-0026-01)",
        publisher="Statistics Canada",
        homepage="https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=3710002601",
        license="Statistics Canada Open Licence",
        license_url="https://www.statcan.gc.ca/en/terms-conditions/open-licence",
        attribution="Adapted from Statistics Canada, Table 37-10-0026-01 Revenue of "
        "universities by type of revenues and funds (in current Canadian dollars). This does "
        "not constitute an endorsement by Statistics Canada of this product.",
        description="Total revenues of the sponsored research fund of all universities in "
        "each province and territory, latest fiscal year, in thousands of current dollars. "
        "The Northwest Territories and Nunavut have no university rows in the table.",
        used_for=["University research revenue by province"],
    )

    def fetch(self, force=False):
        self.download(URL, FILE, force=force, expect_binary=True)

    def process(self):
        with zipfile.ZipFile(self.raw_dir / FILE) as z, z.open(MEMBER) as f:
            out = revenue(csv.DictReader(io.TextIOWrapper(f, encoding="utf-8-sig", newline="")))
        return {"vintage": f"University revenues {out['year']}", "_files": [FILE], **out}
