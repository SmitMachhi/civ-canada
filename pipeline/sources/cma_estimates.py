"""Table 17-10-0148-01: population estimates on July 1, by census metropolitan area (CMA) and
census agglomeration (CA), 2021 boundaries, every year of the vintage.

The CSV unzips to about 280 MB, so it is streamed. Only the total rows (all genders, all ages) of
whole CMAs (DGUID `2021S0503` + CMAUID) and CAs (`2021S0504` + CMAUID) are kept, and Canada's
apart (`canada`, the denominator of Canada's GDP per person); provincial parts and aggregates are
left out. An empty value or a null symbol is null.
"""

import csv
import io
import zipfile

from ..core.source import Source, SourceInfo

URL = "https://www150.statcan.gc.ca/n1/tbl/csv/17100148-eng.zip"
FILE = "17100148-eng.zip"
MEMBER = "17100148.csv"
NULL = {"..", "...", "x", "F"}
AREAS = ("2021S0503", "2021S0504")  # DGUID prefix of a whole CMA / CA
CANADA = "2021A00001124"
TOTAL = {"Gender": "Total - gender", "Age group": "All ages"}


def series(rows) -> tuple[dict, dict]:
    """({CMAUID: {year: int|None}}, Canada's {year: int|None}) from the table's rows (dicts),
    total rows of whole areas and of Canada."""
    out: dict = {}
    canada: dict = {}
    for r in rows:
        whole = r["DGUID"][:9] in AREAS
        if not (whole or r["DGUID"] == CANADA) or any(r[k] != v for k, v in TOTAL.items()):
            continue
        assert r["UOM"] == "Persons" and r["SCALAR_FACTOR"] == "units", r["UOM"]
        v = None if r["VALUE"] == "" or r["STATUS"] in NULL else int(float(r["VALUE"]))
        year = r["REF_DATE"][:4]
        (out.setdefault(r["DGUID"][9:], {}) if whole else canada)[year] = v
    if not out:
        raise ValueError("no CMA or CA total rows in Table 17-10-0148")
    return out, canada


class CmaEstimates(Source):
    info = SourceInfo(
        id="cma_estimates",
        title="Population estimates, July 1, by census metropolitan area and census "
        "agglomeration, 2021 boundaries (Table 17-10-0148-01)",
        publisher="Statistics Canada",
        homepage="https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=1710014801",
        license="Statistics Canada Open Licence",
        license_url="https://www.statcan.gc.ca/en/terms-conditions/open-licence",
        attribution="Adapted from Statistics Canada, Table 17-10-0148-01 Population estimates, "
        "July 1, by census metropolitan area and census agglomeration, 2021 boundaries. This "
        "does not constitute an endorsement by Statistics Canada of this product.",
        description="Yearly population estimates (July 1) of every CMA and CA on its 2021 "
        "boundaries. They are estimates, so the 2021 value differs from the census count.",
        used_for=["City population by year"],
    )

    def fetch(self, force=False):
        self.download(URL, FILE, force=force)

    def process(self):
        with zipfile.ZipFile(self.raw_dir / FILE) as z, z.open(MEMBER) as f:
            text = io.TextIOWrapper(f, encoding="utf-8-sig", newline="")
            out, canada = series(csv.DictReader(text))
        last = max(y for s in out.values() for y in s)
        first = min(y for s in out.values() for y in s)
        return {"vintage": f"July 1 estimates, {first}-{last}", "_files": [FILE], "areas": out,
                "canada": canada}
